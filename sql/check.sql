DO $$
BEGIN
 IF (SELECT count(*) FROM journeys) <> 10
 OR (SELECT count(*) FROM journeys WHERE first_view IS NOT NULL) <> 8
 OR (SELECT count(*) FROM journeys WHERE ticket_after_view) <> 2
 OR (SELECT array_agg(ticket_id ORDER BY ticket_id) FROM ticket_matches) IS DISTINCT FROM ARRAY[21,22,23]
 THEN RAISE EXCEPTION 'Fixture totals or four-hour attribution changed'; END IF;
END $$;
