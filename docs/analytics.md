# Analytics definitions

All numbers come from database rows; empty data shows an empty state, never a sample figure.
Implementation: `src/lib/analytics.ts` (unit-tested in `src/lib/__tests__/analytics.test.ts`).

| Metric                           | Definition                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tasks completed** (per bucket) | Tasks whose _current_ `completed_at` is inside the bucket. `completed_at` is set by a trigger when status becomes `completed` and cleared when a task is reopened, so **reopened tasks drop out** until completed again.       |
| Buckets                          | Weekly = last 8 Monday-based weeks; Monthly = last 6 calendar months; Yearly = January→current month. Boundaries use the viewer’s profile timezone.                                                                            |
| % change pill                    | `(this − previous) / previous`, rounded. Hidden when the previous bucket is 0 (growth undefined).                                                                                                                              |
| **Best result**                  | Highest completed count in a single bucket of the selected range.                                                                                                                                                              |
| **Average time spent**           | Sum of _finished_ time entries in the last 30 days ÷ number of distinct (person, local day) pairs that have tracked time. I.e. “on a day someone tracks time, how long they track”. Running timers are excluded until stopped. |
| **Project status counts**        | Count of non-archived projects per `status`. Ring = that count ÷ all active projects.                                                                                                                                          |
| **Project progress**             | Completed tasks ÷ all non-cancelled, non-archived tasks in the project. “—” when there are none.                                                                                                                               |
| **Task progress**                | The persisted `progress` field (0–100), forced to 100 when completed.                                                                                                                                                          |

## CSV exports

| Where                       | File                                                  | Rows / columns                                                                                    |
| --------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Dashboard “Download report” | `flowspace-<slug>-completed-tasks-<from>-to-<to>.csv` | tasks completed in the range: task, project, assignee, priority, status, completed at, created at |
| My Task “Download Report”   | `flowspace-<slug>-my-tasks-<day or week>.csv`         | your tasks shown on the timeline                                                                  |
| Tasks page “Export CSV”     | `flowspace-<slug>-tasks-<date>.csv`                   | all tasks matching the current filters                                                            |
| Analytics → hours           | `flowspace-<slug>-time-entries-last-30-days.csv`      | finished time entries                                                                             |

CSV is RFC 4180 (quoted commas/quotes/newlines, CRLF), UTF-8 with BOM, formula-injection safe.
Times are formatted in the viewer’s timezone, which is named in the column header.
