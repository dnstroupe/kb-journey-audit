# After the Search
## A PostgreSQL audit of employee self-service

[Read the case study](https://dnstroupe.github.io/data-design-portfolio/after-the-search.html) · [Open the interactive dashboard](https://dnstroupe.github.io/kb-journey-audit/dashboard/) · [Open the editable Figma design](https://www.figma.com/design/G8U6Lcc9NBEJp7df19JyPW/?node-id=5-110) · [Play the payroll comparison prototype](https://www.figma.com/proto/G8U6Lcc9NBEJp7df19JyPW/After-the-Search?node-id=5-110&starting-point-node-id=5%3A110)

[![Dashboard overview showing journey KPIs and the VPN and payroll diagnoses](assets/dashboard-preview.png)](https://dnstroupe.github.io/kb-journey-audit/dashboard/)

Start with **Two journeys, same phrase.** Two employees searched for “change bank details” on January 7. One tried “direct deposit” six minutes later. The other filed a same-topic ticket after 30 minutes. Use the VPN diagnosis to inspect the matched touch behind each attributed ticket. To run the dashboard locally, serve the repository with `python3 -m http.server 8000` and open `http://localhost:8000/dashboard/`. Its JSON comes from [the PostgreSQL export](sql/dashboard_data.sql). CI reruns the queries and checks the published dataset against the export.

An employee searches for “change bank details.” The KB has a direct deposit article. Search returns nothing. Six minutes later the employee tries “direct deposit” and finds it. A page-view report sees a successful visit. This audit also sees the work it took to get there.

### 1. Four questions for the knowledge-base owner

| Question | Unit | Decision |
|---|---|---|
| How often does a viewed journey lead to a same-topic ticket within four hours? | One employee–topic journey, even after several searches or clicks | Identify where apparent self-service deserves a closer look. |
| Which exact phrases return nothing? Does the next search recover, or does the employee stop searching and file a ticket? | One zero-result search | Add a synonym, change a title, or investigate a genuine content gap. |
| Which articles and age groups concentrate post-view tickets within IT and HR? | One viewed journey assigned to its last viewed article | Choose articles for a content review. |
| When employees leave without opening an article, did search return nothing or did they pass over the results? Which departments then contacted support? | One no-view journey | Decide whether to investigate retrieval, result labels, or something outside the KB. |

**Metric contract.** The “false deflection rate” is a proxy: journeys with a same-topic ticket within four hours after a view divided by eligible viewed journeys. The dashboard calls it **Ticket after view**. A click records a view. Time on page gives context, not proof of reading. No ticket means no observed ticket in that window. Employees may solve the problem, abandon it, call someone, or file later. To measure tickets actually avoided, collect task-success evidence and compare ticket rates with an appropriate control or phased rollout.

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
| 1 · Journey funnel | 10 searched → 9 had results → 8 viewed → 2 filed after viewing. **2/8 = 25%.** | Inspect the two ticketed journeys. The dashboard separates escalation from the three search stages. |
| 2 · Dead-end terms | “change bank details” returned zero results twice. One employee recovered with “direct deposit.” The other filed an HR ticket. | Add the employee phrase to the deposit article’s search terms, then replay both queries. A relevant article already exists. |
| 3 · Content cohort | The older VPN article had 2 tickets across 4 viewed journeys. The newer direct deposit article had 0/3 and the newer badge article 0/1. | Start the editorial review with VPN. The sample has only one old article, so age, topic and article identity cannot be separated. It shows a cluster, not a trend or proof of causation. |
| 4 · No-view branch | Operations/pay had one zero-result journey followed by a ticket. People/badge had one journey with results, two searches, no click and no ticket. | Review payroll vocabulary first. Inspect the badge result titles and previews before deciding whether the badge article needs editing. |

Three of the five tickets matched KB journeys: two after article views and one after an empty search. For a live rollout, repeat the analysis with shorter and longer windows to see which priorities change.

### 4. What I’d change first

**Review the VPN recovery steps.** Check the current sign-in flow with IT, reproduce the timeout, and put the first recovery action near the top. Include a clear point where someone should contact support.

**Fix payroll search vocabulary.** Someone looking for “change bank details” should see “Change your direct deposit.” Keep the familiar phrase in the result preview. For badge replacement, test whether employees can recognize the right result before changing the article.

**Measure the release.** Log the content version and rollout date. Compare equivalent weeks by topic and department and report counts alongside rates. Watch zero-result searches for the payroll phrase, successful reformulations, and same-topic tickets per eligible VPN view. Propose a payroll task-completion check: ask employees to find the instructions and complete a direct-deposit change in a test environment. The synthetic fixture measures search activity and ticket attribution. Task completion requires a separate observation. A lower ticket count means little if the fix made help harder to find.

### 5. Dashboard and Figma design

The [editable desktop overview](https://www.figma.com/design/G8U6Lcc9NBEJp7df19JyPW/?node-id=5-110) is 1440 × 1780. The [payroll comparison](https://www.figma.com/design/G8U6Lcc9NBEJp7df19JyPW/?node-id=7-110) shows two employees who searched an hour apart on January 7. It illustrates what happened next in each journey.

| Section | What to inspect |
|---|---|
| Overview | Four journey-based KPIs. Two tickets represent 25% of eight journeys with an article view, or 20% of all ten journeys. Select a card for its event histories. |
| VPN and payroll diagnoses | Review the VPN recovery steps. Add “change bank details” to payroll search. Filtering out payroll keeps its card in place and explains the empty selection. |
| Journey explorer | Ribbon widths represent counts. Each outcome shows its share of all selected journeys and opens the corresponding timelines. |
| Service funnels | Compare searches, results and article openings across IT and HR. Escalation appears separately and uses opened journeys as its denominator. |
| Article review | One table shows service, age at last view, viewed journeys, tickets after viewing and the suggested action. |
| Search vocabulary | Inspect zero-result searches, the next observed action and elapsed time. The January 9 “payslip” journey is separate supporting evidence: it returned four results before the employee tried “direct deposit.” |
| Journey details | Consecutive events show elapsed minutes. A marker identifies the search or view matched to each ticket. The two January 7 timelines sit side by side on desktop and stack on mobile. |

The browser checks cover KPI counts, drilldowns, keyboard focus return, combined filters and reset. At 390 pixels they also verify that “Filed a ticket” and “30 min” fit fully inside the viewport.

**Review task.** Which article would you investigate first? Which search phrase would you add, and what evidence supports each decision?
