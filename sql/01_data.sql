BEGIN;
CREATE TABLE employees (
  employee_id integer PRIMARY KEY,
  department text NOT NULL
);
CREATE TABLE kb_articles (
  article_id integer PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('IT','HR')),
  topic text NOT NULL,
  last_updated_date date NOT NULL,
  word_count integer NOT NULL CHECK (word_count > 0)
);
-- Each row is one search. A non-null clicked_article_id captures the
-- first click from that search; a view starts at viewed_at, not searched_at.
CREATE TABLE search_and_view_logs (
  log_id integer PRIMARY KEY,
  employee_id integer NOT NULL REFERENCES employees,
  searched_at timestamptz NOT NULL,
  query_text text NOT NULL CHECK (trim(query_text) <> ''),
  topic text NOT NULL,
  result_count integer NOT NULL CHECK (result_count >= 0),
  clicked_article_id integer REFERENCES kb_articles,
  viewed_at timestamptz,
  time_on_page_sec integer CHECK (time_on_page_sec >= 0),
  CHECK ((clicked_article_id IS NULL AND viewed_at IS NULL AND time_on_page_sec IS NULL)
      OR (clicked_article_id IS NOT NULL AND result_count > 0
          AND viewed_at IS NOT NULL AND viewed_at >= searched_at AND time_on_page_sec IS NOT NULL))
);
CREATE TABLE support_tickets (
  ticket_id integer PRIMARY KEY,
  employee_id integer NOT NULL REFERENCES employees,
  created_at timestamptz NOT NULL,
  category text NOT NULL CHECK (category IN ('IT','HR')),
  topic text NOT NULL,
  resolution_time interval CHECK (resolution_time >= interval '0')
);
INSERT INTO employees VALUES (1,'Finance'),(2,'Operations'),(3,'People');
INSERT INTO kb_articles VALUES
 (11,'Reconnect to the VPN','IT','vpn','2024-03-01',980),
 (12,'Change your direct deposit','HR','pay','2025-12-12',345),
 (13,'Replace a building badge','IT','badge','2025-11-19',270);
-- All dates and aliases are fictional. The two pay phrases map to the same intent.
INSERT INTO search_and_view_logs VALUES
 (1,1,'2026-01-06 09:00Z','VPN login loop','vpn',3,11,'2026-01-06 09:01Z',126),
 (2,1,'2026-01-06 09:10Z','reset remote connection','vpn',2,11,'2026-01-06 09:11Z',88),
 (3,1,'2026-01-07 09:00Z','change bank details','pay',0,NULL,NULL,NULL),
 (4,1,'2026-01-07 09:06Z','direct deposit','pay',2,12,'2026-01-07 09:07Z',52),
 (5,2,'2026-01-06 14:00Z','VPN timeout','vpn',2,11,'2026-01-06 14:01Z',144),
 (6,2,'2026-01-07 10:00Z','change bank details','pay',0,NULL,NULL,NULL),
 (7,2,'2026-01-08 08:00Z','direct deposit','pay',2,12,'2026-01-08 08:01Z',60),
 (8,3,'2026-01-06 11:00Z','remote access','vpn',3,11,'2026-01-06 11:01Z',75),
 (9,3,'2026-01-07 09:00Z','lost building badge','badge',1,13,'2026-01-07 09:01Z',34),
 (10,3,'2026-01-08 12:00Z','VPN login loop','vpn',3,11,'2026-01-08 12:01Z',112),
 (11,1,'2026-01-09 10:00Z','payslip','pay',4,NULL,NULL,NULL),
 (12,1,'2026-01-09 10:08Z','direct deposit','pay',2,12,'2026-01-09 10:09Z',48),
 (13,3,'2026-01-09 14:00Z','replace badge','badge',2,NULL,NULL,NULL),
 (14,3,'2026-01-09 14:09Z','badge office','badge',3,NULL,NULL,NULL);
INSERT INTO support_tickets VALUES
 (21,1,'2026-01-06 10:00Z','IT','vpn','01:15'),
 (22,2,'2026-01-06 18:01Z','IT','vpn','02:10'),
 (23,2,'2026-01-07 10:30Z','HR','pay','00:35'),
 (24,3,'2026-01-07 09:20Z','HR','pay','00:20'),
 (25,3,'2026-01-08 16:06Z','IT','vpn','01:40');
COMMIT;
