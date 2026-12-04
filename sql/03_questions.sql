-- Q1. One row per journey protects the denominator from repeat searches.
SELECT count(*) AS searched,count(*) FILTER (WHERE had_results) AS found_results,
  count(first_view) AS viewed,count(*) FILTER (WHERE ticket_after_view) AS ticket_after_view,
  round(100.0*count(*) FILTER (WHERE ticket_after_view)/nullif(count(first_view),0),1)
    AS false_deflection_pct FROM journeys;

-- Q2. Self-join to the immediate next search within the same journey.
-- A recovery is an immediate reformulation that reaches an article.
SELECT lower(trim(s.query_text)) AS term,count(*) AS zero_result_searches,
  count(n.clicked_article_id) AS next_search_reached_article,
  count(*) FILTER (WHERE n.log_id IS NULL AND j.ticketed) AS ended_then_ticketed
FROM search_steps s JOIN journeys j USING(employee_id,topic,journey_no)
LEFT JOIN search_steps n ON n.log_id=s.next_log_id AND n.journey_no=s.journey_no
WHERE s.result_count=0 GROUP BY 1 ORDER BY 2 DESC,1;

-- Q3. Attribute each viewed journey to its last article, one vote per journey.
SELECT a.category,a.title,CASE WHEN (j.last_view AT TIME ZONE 'UTC')::date-a.last_updated_date
  >=180 THEN '180+ days' ELSE 'Under 180 days' END AS age_at_view,
  count(*) AS viewed_journeys,count(*) FILTER (WHERE ticket_after_view) AS escalated,
  round(100.0*count(*) FILTER (WHERE ticket_after_view)/count(*),1) AS escalation_pct
FROM journeys j JOIN kb_articles a ON a.article_id=j.last_article_id
GROUP BY 1,2,3 ORDER BY escalated DESC,a.title;

-- Q4. Follow the no-view branch. Distinguish empty results from skipped results.
SELECT department,topic,CASE WHEN had_results THEN 'Results, no click'
  ELSE 'Zero results' END AS exit_path,count(*) AS journeys_without_view,
  count(*) FILTER (WHERE ticketed) AS followed_by_ticket
FROM journeys WHERE first_view IS NULL GROUP BY 1,2,3 ORDER BY 1,2;
