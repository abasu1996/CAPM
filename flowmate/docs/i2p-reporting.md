# I2P reporting - signed FDD implementation

Open **Reports & Dashboard** on the Flowmate home page. The catalogue contains the existing Overall SLA and Average Processing Days dashboards and these additional views:

| FDD | View | Grain |
| --- | --- | --- |
| 3.1 | Overall SLA / SLA Breached Tasks | Distinct requests; active breached tasks in the detailed list |
| 3.2 | Average Processing Days | Completed requests, selected by completion date |
| 3.3 | Category-wise View | Distinct requests per active activity category |
| 3.4 | Volume and Status | Requests per main flow, sub flow, current task and currency |
| 3.5 | VAT Exposure | Explicitly deferred in the signed FDD; VAT fields remain available in detailed reports |
| 3.6 | Transaction List | One row per request |
| 3.7 | Activity Details | Workflow tasks and chronological audit events for a selected request |
| 4.1 | I2P Master Report | One row per invoice, or the request header when no invoice rows exist |
| 4.2 | Invoice Status Report | Invoice-bearing requests / invoice rows |
| 4.3 | AP Aging Report | Invoice-bearing requests / invoice rows |
| 4.4 | Workflow and SLA Report | One row per task |
| 4.5 | User-wise Volume and Status | Distinct requests and task counts by assignee, entity, workflow status, task status and flows |
| 4.6 | Treasury Confirmation Report | One row per Treasury entry; task/header fallback if no entry exists |
| 4.7 | WHT Clearance Status Report | One row per WHT entry; task/header fallback if no entry exists |

## Filters and navigation

MTD is the default. Select a requested-date period, Main Flow, Sub Flow, Task Level Flow, workflow status, entity, currency, search text and (where relevant) aging bucket. Request-level task-flow filtering uses a subquery so parallel tasks never duplicate a request. Average Processing Days uses **completion date**, and calculates elapsed calendar days, as labelled in the UI. A reporting period can span up to 366 days; select a historical period to inspect older requests.

The report table provides 25/50/100/200-row server-side pages and a column selector. CSV/PDF exports use the same filters and selected columns, covering all matching rows rather than just the current table page. PDF lays wide reports out in column groups, repeating the reference column. CSV is limited to 50,000 rows; PDF to 5,000. Larger exports are rejected with a request to narrow filters, never silently truncated. Aggregate charts show the current page and say so on screen. Their PDF exports include the refreshed SVG chart as displayed, rendered on the backend, followed by all filtered table rows. Selecting an aggregate row/chart opens its matching transactions. Activity Details opens the step-wise workflow and audit history; the BTP reference opens the request.

## Calculation and data lineage

- `db/reporting.cds` contains read-only CDS views over the live transactional data. Joins to step configuration are pre-aggregated so duplicate configurations cannot inflate volumes. Invoice totals are aggregated before joining requests. There is no reporting seed data or ETL copy.
- Master/invoice/AP rows use child invoice amounts and VAT when invoice rows exist. A missing amount on an invoice row remains unknown rather than repeating a header total on every row. Request-level transaction value uses the sum of child invoice amounts, otherwise `totalInvoiceValue`, `totalValue`, then the captured `amount`. These are gross transaction values, not converted currencies. Confirm the fallback with the I2P business owner for specialised flows.
- Financial totals are never combined across currencies in Overall SLA. When multiple currencies are selected, monetary totals are blank and a message asks for a currency selection; volume metrics remain available. Invoice currency is the request currency. The detailed reports preserve currencies row by row.
- Aging is whole elapsed calendar days from request creation to the report's current time, with buckets 1-30 (including day zero), 31-60, 61-90, 91-120, 121-150, 151-180, 181-365 and >365. These are workflow submission ages, not SAP accounting open-item ages.
- Pending activities are open/sent-back tasks in the request's active step. With parallel activities, the master row shows a representative task/owner plus the remaining count, with all tasks available in Activity Details. Pending Since is the earliest pending assignment; Pending Days is whole calendar days since then.
- New task assignments capture `assignedAt`. New workflow/manual tasks also capture `slaStartedAt`, `slaDueAt` and `slaDaysSnapshot` using the existing working-calendar calculator. LoA tasks capture the configured step deadline and duration. Closed-task SLA compares its captured completion time against its stored deadline. The active request-step deadline is a legacy fallback only for matching active tasks. Missing historical deadlines are labelled `NOT_AVAILABLE` and are not reconstructed from today's configuration.
- Overall request SLA still measures against the request's workflow-managed deadline. It is not a newly invented end-to-end SLA duration. SLA duration/measurement sign-off remains the I2P team's responsibility.
- IV Posting, Payment Run and Payment Date derive from completed workflow tasks classified as IV, PR and Payment Completion. Historical records without a captured milestone remain blank. Received by I2P derives from the earliest task routed to a team whose snapshot name contains I2P, or a configured receipt step.
- Received counts requests created in the selected period; Completed/In Progress/Pending/Rejected represent their current workflow statuses. Escalated counts an explicit `ESCALATED` status, not an inferred SLA breach. SLA breach is a separate view.
- User volumes count **distinct requests within each user/status/flow group**, not history events. Group totals may overlap when a request has multiple users or activities.

## Admin classification

Admin > Process Step Configuration > Edit now offers **Reporting Category** and **This step marks receipt by the I2P team**. Set explicit categories for custom activity names, and use the receipt checkbox when the actual I2P team has a different name. Existing configurations remain valid: standard task-name classification and the LoA indicator provide a fallback. Demand tasks such as Treasury/WHT retain their specific categories. Unknown activity names appear under Other so data is visible instead of discarded.

## Access and notifications

Report reads, activity details, exports and task-flow lookup reuse backend request visibility. Admin can report across requests; other users see only requests they are already authorised to read, including applicable assignment/delegation visibility. Reports do not grant transactional edit permissions. Drafts remain private to their creator or Admin. Technical provisioning clients remain scoped to requests created by their principal.

SLA Breached Tasks offers **Notify Processor** for a task with an individual recipient. The server rechecks both request visibility and current SLA breach before using the existing notification integration. An unassigned team is not treated as an individual processor.

## APIs and verification

All actions are under `/odata/v4/flowmate/`, use existing authentication, and are included in the generated consolidated Swagger document:

- `getI2pReport(reportKey, filter, page, pageSize)`
- `getI2pReportActivities(requestId)`
- `getI2pTaskFlows(filter)`
- `exportI2pReport(reportKey, filter, format, columns)`
- `notifyI2pReportProcessor(taskId)`

Report keys: `master`, `invoice`, `aging`, `workflow`, `users`, `treasury`, `wht`, `transactions`, `category`, `volume`, `breached`.

Run `npm run test:reporting` with the project's Node 22 version. The tests create an isolated in-memory database with explicit fixtures and no production seed import; they never deploy to HANA. HANA SQL compilation and the UI5 build are additional checks. This implementation introduces additive columns on ProcessTasks and ProcessStepConfig and new views, so deploy the schema with the existing seed-disabled pipeline before deploying the service. No CSV import, backfill, or live database deployment is part of this code change.
