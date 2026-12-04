# After the Search
## A PostgreSQL audit of employee self-service

[Open the interactive dashboard](https://dnstroupe.github.io/kb-journey-audit/dashboard/) · [Open the editable Figma design](https://www.figma.com/design/G8U6Lcc9NBEJp7df19JyPW/?node-id=5-110) · [Play the payroll comparison prototype](https://www.figma.com/proto/G8U6Lcc9NBEJp7df19JyPW/After-the-Search?node-id=5-110&starting-point-node-id=5%3A110)

[![Dashboard overview showing journey KPIs and the VPN and payroll diagnoses](assets/dashboard-preview.png)](https://dnstroupe.github.io/kb-journey-audit/dashboard/)

Start with **Two journeys, same phrase.**. Two employees searched for “change bank details” on January 7. One tried “direct deposit” six minutes later. The other filed a same-topic ticket after 30 minutes. Use the VPN diagnosis to inspect the matched touch behind each attributed ticket. To run the dashboard locally, serve the repository with `python3 -m http.server 8000` and open `http://localhost:8000/dashboard/`. Its JSON comes from [the PostgreSQL export](sql/dashboard_data.sql). CI reruns the queries and checks the published dataset against the export.

An employee searches for “change bank details.” The KB has a direct deposit article. Search returns nothing. Six minutes later the employee tries “direct deposit” and finds it. A page-view report sees a successful visit. This audit also sees the work it took to get there.

### 1. Four questions for the knowledge-base owner

| Question | Unit | Decision |
|---|---|---|
| How often does a viewed journey lead to a same-topic ticket within four hours? | One employee–topic journey, even after several searches or clicks | Identify where apparent self-service deserves a closer look. |
| Which exact phrases return nothing? Does the next search recover, or does the employee stop searching and file a ticket? | One zero-result search | Add a synonym, change a title, or investigate a genuine content gap. |
| Which articles and age groups concentrate post-view tickets within IT and HR? | One viewed journey assigned to its last viewed article | Choose articles for a content review. |
| When employees leave without opening an article, did search return nothing or did they pass over the results? Which departments then contacted support? | One no-view journey | Decide whether to investigate retrieval, result labels, or something outside the KB. |

**Metric contract.** The “false deflection rate” is a proxy: journeys with a same-topic ticket within four hours after a view divided by eligible viewed journeys. The dashboard calls it **Ticket after article view**. A click records a view. Time on page gives context, not proof of reading. No ticket means no observed ticket in that window. Employees may solve the problem, abandon it, call someone, or file later. To measure tickets actually avoided, collect task-success evidence and compare ticket rates with an appropriate control or phased rollout.

### 2. Schema and synthetic data

[01_data.sql](sql/01_data.sql) creates four tables and inserts **25 fictional rows**. Use an empty database. No account names, raw tickets, or employer data are needed.

| Table | Rows | Grain and purpose |
|---|---:|---|
| employees | 3 | One employee and their department. Department is a reporting dimension, independent of support category. |
| kb_articles | 3 | One article with a title, service category, topic, last update date, and word count. |
| search_and_view_logs | 14 | One search, result count, optional first clicked article, view timestamp, and observed time on page. Null dwell time means no measured view. |
| support_tickets | 5 | One ticket with employee, topic, category, creation time, and elapsed resolution time. A null duration represents an unresolved ticket. |

Employee ID and a **reviewed intent label** join activity across channels. In this fixture VPN and badge belong to IT; pay belongs to HR. Category alone is too broad to match a ticket. Production use would need reviewed topic mapping, article revision history, a full click stream and governed handling of sensitive search terms. The fixture uses one article revision per article throughout the audit.

Run from this directory, using a new database and one connection:
  
~~~sh
createdb kb_journey_audit
psql -X -v ON_ERROR_STOP=1 -d kb_journey_audit \
  -f sql/01_data.sql -f sql/02_journeys.sql -f sql/03_questions.sql
~~~

### 3. Sessionization, attribution, and results

[02_journeys.sql](sql/02_journeys.sql) builds the shared journey views. [03_questions.sql](sql/03_questions.sql) contains the four annotated queries in question order.

- A journey starts with a search. For each employee and topic, LAG finds the previous touch. A gap over 30 minutes or a ticket between searches starts a new journey. Exactly 30 minutes stays in the journey. LEAD identifies the next search for the reformulation self-join.
- The ticket clock is separate. Each ticket gets at most one eligible journey: the most recent same-topic search or view by that employee within four hours, including the boundary. A journey can count as escalated only once. No matching touch means the ticket stays unattributed.
- Finish attribution before filtering. Include a journey only after four hours of follow-up from its final touch. The observation cutoff is January 10, 2026 at 00:00 UTC. Use complete ingestion watermarks and lookback data when applying this design to a reporting period.
- Example checks: the second VPN reader filed exactly four hours after the view and counts. A different employee filed four hours and five minutes later and falls outside the window. An HR ticket filed 19 minutes after an IT badge view has a different topic and also stays unmatched.

| Query | Result | What I would do with it |
|---|---|---|
| 1 · Journey funnel | 10 searched → 9 had results → 8 viewed → 2 filed after viewing. **2/8 = 25%.** | Follow the two reader journeys. The last stage is an escalation. A smaller final bar can be good, provided employees can still reach support. |
| 2 · Dead-end terms | “change bank details” returned zero results twice. One employee recovered with “direct deposit.” The other filed an HR ticket. | Add the employee phrase to the deposit article’s search terms, then replay both queries. A relevant article already exists. |
| 3 · Content cohort | The older VPN article had 2 tickets across 4 viewed journeys. The newer direct deposit article had 0/3 and the newer badge article 0/1. | Start the editorial review with VPN. The sample has only one old article, so age, topic and article identity cannot be separated. It shows a cluster, not a trend or proof of causation. |
| 4 · No-view branch | Operations/pay had one zero-result journey followed by a ticket. People/badge had one journey with results, two searches, no click and no ticket. | Review payroll vocabulary first. Inspect the badge result titles and previews before deciding whether the badge article needs editing. |

Three of the five tickets matched KB journeys: two after article views and one after an empty search. For a live rollout, repeat the analysis with shorter and longer windows to see which priorities change.

### 4. What I’d change first

**Review and rewrite the VPN recovery steps first.** Check the current sign-in flow with IT, reproduce the timeout, and put the first recovery action near the top. Include a clear point where someone should contact support.

**Fix payroll search vocabulary.** Someone looking for “change bank details” should see “Change your direct deposit.” Keep the familiar phrase in the result preview. For badge replacement, test whether employees can recognize the right result before changing the article.

**Measure the release.** Log the content version and rollout date. Compare equivalent weeks by topic and department and report counts alongside rates. Watch zero-result searches for the payroll phrase, successful reformulations, and same-topic tickets per eligible VPN view. Pair those measures with a short task-success check and time to reach support. A lower ticket count means little if the fix made help harder to find.

### 5. Figma dashboard wireframe

**Frame:** Desktop / KB journey audit, 1440 × 1320, vertical Auto Layout. Use 64 px side margins, a 12-column grid with 20 px gutters, and 24 px between sections. Use Inter, 32 px page title, 22 px section headings, 16 px body and 14 px chart labels. Allow vertical growth for wrapped labels and drilldowns.

| Position | Component and default content | Behavior |
|---|---|---|
| Header · full width | “After the Search” and “Employee self-service audit.” Show “Synthetic data · Jan 6–9, 2026 · UTC.” | Info control opens the metric contract and four-hour follow-up rule. |
| Filter bar · full width | Journey start date, employee department, support category, article age, Reset. | Category maps the journey topic to IT or HR, including journeys without tickets. Age options: All, under 180 days, 180+ days, no article viewed. Calculate age at the last view. Filter whole journeys after attribution. |
| Executive summary · four equal cards | **Search journeys 10**; **Reached an article 80% (8/10)**; **Ticket after article view 25% (2/8)**; **No article viewed 20% (2/10)**. | Counts accompany every percentage. An empty denominator displays “No eligible journeys.” A real zero displays 0%. |
| Main left · 7 columns | Four aligned horizontal bars: searched 10, results 9, viewed 8, ticket after view 2. Use a common 0–10 count axis. | Keep the first three stages neutral. Label the fourth “Escalation after view” in text. Selecting it opens a filtered diagnostic table. |
| Main right · 5 columns | Horizontal dot plot of post-view ticket rate by age cohort, grouped by category. Label IT/180+ **2/4**, IT/under 180 **0/1**, HR/under 180 **0/3**. Use a shared 0–100% axis. | No estimated rate for an empty cohort. Reveal article title, age at view and counts on selection or focus. |
| Diagnostics · full width | Tabs: Search terms, Article review, No-view exits. Default table columns: phrase, zero-result searches, next search reached article, ended then ticketed. | Select a row to inspect a fictional timeline showing search → result count → view → ticket, with elapsed times. Keep unrelated tickets out of the matched timeline. |
| Footer · full width | “Four-hour follow-up · Same employee and topic · Last eligible touch.” | Link to definitions and the query files. |

Build reusable components for Filter, KPI card, Chart panel, Diagnostic row and Journey drawer. Add default, selected, keyboard-focus and empty variants. Use text or icons alongside color. Reserve a visible 2 px focus outline and at least 44 px for controls. In the prototype, wire the escalation bar to the two VPN journeys and the payroll term row to its recovered and escalated paths. Escape closes the drawer and returns focus to the triggering control.

**Review task:** Give a reviewer the dashboard and ask, “Which problem would you fix first, and what tells you it’s a search problem or a content problem?” Listen for the distinction before explaining the charts.
