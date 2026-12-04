-- Export only synthetic reporting fields, one row per eligible journey.
SELECT json_agg(row_to_json(r) ORDER BY started_at) FROM (
 SELECT j.*, CASE WHEN j.topic='pay' THEN 'HR' ELSE 'IT' END AS service,
        a.title, (j.last_view AT TIME ZONE 'UTC')::date-a.last_updated_date AS age_days,
        (SELECT json_agg(row_to_json(s) ORDER BY s.searched_at,s.log_id)
         FROM search_steps s WHERE (s.employee_id,s.topic,s.journey_no)=
         (j.employee_id,j.topic,j.journey_no)) AS searches,
        (SELECT coalesce(json_agg(row_to_json(m) ORDER BY m.created_at),'[]'::json)
         FROM ticket_matches m WHERE (m.employee_id,m.topic,m.journey_no)=
         (j.employee_id,j.topic,j.journey_no)) AS tickets
 FROM journeys j LEFT JOIN kb_articles a ON a.article_id=j.last_article_id
) r;
