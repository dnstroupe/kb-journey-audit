-- Reproducible observation cutoff. In production use the minimum ingestion
-- watermark across both feeds, not the last timestamp returned by a filter.
CREATE VIEW audit_settings AS
SELECT timestamptz '2026-01-10 00:00Z' AS observed_through;
CREATE VIEW search_steps AS
WITH ordered AS (
  SELECT l.*,
    lag(greatest(searched_at,viewed_at)) OVER w AS prior_touch,
    lead(log_id) OVER w AS next_log_id
  FROM search_and_view_logs l CROSS JOIN audit_settings a
  WHERE greatest(searched_at,viewed_at) <= a.observed_through
  WINDOW w AS (PARTITION BY employee_id,topic ORDER BY searched_at,log_id)
), boundaries AS (
  SELECT o.*, CASE WHEN prior_touch IS NULL
      OR searched_at-prior_touch > interval '30 minutes'
      OR EXISTS (SELECT FROM support_tickets t WHERE t.employee_id=o.employee_id
           AND t.topic=o.topic AND t.created_at BETWEEN o.prior_touch AND o.searched_at)
    THEN 1 ELSE 0 END AS starts_journey
  FROM ordered o
)
SELECT b.*,sum(starts_journey) OVER (PARTITION BY employee_id,topic
  ORDER BY searched_at,log_id ROWS UNBOUNDED PRECEDING) AS journey_no
FROM boundaries b;

-- Give each ticket at most one preceding same-intent touch. Choose the newest
-- eligible touch first; a later search can supersede an earlier view.
CREATE VIEW ticket_matches AS
SELECT t.ticket_id,t.created_at,s.employee_id,s.topic,s.journey_no,s.log_id
FROM support_tickets t CROSS JOIN audit_settings a
CROSS JOIN LATERAL (
  SELECT x.*,v.touch_at FROM search_steps x
  CROSS JOIN LATERAL (VALUES (x.searched_at),(x.viewed_at)) v(touch_at)
  WHERE x.employee_id=t.employee_id AND x.topic=t.topic
    AND v.touch_at BETWEEN t.created_at-interval '4 hours' AND t.created_at
  ORDER BY v.touch_at DESC,x.log_id DESC LIMIT 1
) s WHERE t.created_at <= a.observed_through;

CREATE VIEW journeys AS
WITH grouped AS (
  SELECT employee_id,topic,journey_no,min(searched_at) AS started_at,
    max(greatest(searched_at,viewed_at)) AS last_touch,
    bool_or(result_count>0) AS had_results, min(viewed_at) AS first_view,
    (array_agg(clicked_article_id ORDER BY viewed_at DESC,log_id DESC)
      FILTER (WHERE viewed_at IS NOT NULL))[1] AS last_article_id,
    max(viewed_at) AS last_view
  FROM search_steps GROUP BY employee_id,topic,journey_no
)
SELECT g.*,e.department,
  EXISTS (SELECT FROM ticket_matches m WHERE (m.employee_id,m.topic,m.journey_no)=
    (g.employee_id,g.topic,g.journey_no)) AS ticketed,
  EXISTS (SELECT FROM ticket_matches m WHERE (m.employee_id,m.topic,m.journey_no)=
    (g.employee_id,g.topic,g.journey_no) AND EXISTS
    (SELECT FROM search_steps x WHERE (x.employee_id,x.topic,x.journey_no)=
     (g.employee_id,g.topic,g.journey_no) AND m.created_at BETWEEN x.viewed_at
       AND x.viewed_at+interval '4 hours')) AS ticket_after_view
FROM grouped g JOIN employees e USING(employee_id) CROSS JOIN audit_settings a
WHERE g.last_touch+interval '4 hours' <= a.observed_through;
