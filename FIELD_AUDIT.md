# Field audit & audiences (18 Dec 2026)

Grilled our own model: what fields Helm holds, where they surface, for whom, and where we carry duplicates or gaps.

## Headline findings

1. **Five aliases for the same thing on an initiative.** group / area = domains[0]; segment = segments[0]; programs = tags; portfolios = union of domains + segments + programs; pm = pgm. Target model: keep only domains[], segments[], programs[]; derive the singulars in one place.
2. **Tasks are stored twice**: canonical projects[].tasks[] and a flattened milestones[] copy kept only so older helper code still works. Drop the copy after the production schema lands.
3. **Two fields are derivable, not real data**: result.lowerIsBetter (sign of target minus baseline) and project.percent (points done / points total). Progress should come from tasks; if a team reports %, keep it as reportedPercent and show both.
4. **Imported source fields that never reach a screen**: Milestone health (milestone), Strat funded, Demand # (ServiceNow), Interdependency parent/child (used only as a boolean flag), Start date (used in forecast, not shown on task rows), Project column (ignored in the default map even though we hold projects). Decide per field: surface, keep silently, or drop from the map.
5. **Missing fields we actually need**: task assignee, task last-updated (staleness), blocker opened-by / project id / category, decision rationale + options considered + follow-through date, result update history (trends, ETA drift), plan history, snapshot history of reported health, currency / fiscal calendar, audit log.

## Audience matrix

| Field group | Exec | PMO Operator | Chief of Staff / Finance | POC / Contributor | Notes |
|---|---|---|---|---|---|
| Headline, results vs target, pace, attainment, ETA | Yes | Yes | Yes | Own | Exec sees state, not mechanics |
| Why it's behind / why it's working, PMO narrative | Yes | Edit | Comment | Edit own | Plain one-liners, no jargon |
| Decision asks + answer + assignee + originating POC | Answer, follow | Raise/edit, chase | Read, nudge | Own | Ledger is the accountability record |
| Forecast date + variance, blocker impact days | Headline only | Full (points, velocity, blockers) | Yes | Own | Hide points/week from Exec by default |
| Blocker ageing list | Top few on request | Full list, edit | Full | Own | "Waiting on" is the actionable part |
| Benefit realization buckets | Yes | Yes | Yes (owns the $) | Read | Value view |
| Trust score | Summary in plain words | Full | Yes | Own | "How far to trust the green" |
| Task tables, points, statuses, mappings, sources | Never | Yes | On demand | Own tasks | |
| Brand studio | View | Admin | View | View | Per-company style |

Recommended roles: **Exec** (read + answer asks + follow), **PMO Operator** (edit everything, sources, brand), **Chief of Staff / Finance partner** (new — read all, annotate, export, no source admin), **Contributor / POC** (edit own narrative, plan and task status only). The prototype has Exec and PMO today; the other two are additive.

## Field-by-field verdicts

### Result
| Field | Verdict | Why |
|---|---|---|
| id, label, flavor, unit, target, baseline, current, periodStart/End | Keep | Core; periodStart = go-live |
| driver {project, task, liveOn, live} | Keep | Gates measurement and explains why a result is or is not judged |
| why (behind only) | Keep | Concise cause the owner owns; required for any result below range |
| lowerIsBetter | Derive | From target vs baseline; remove |
| pace, attainment, ETA | Derived, never stored | Recomputed from as-of on every render |
| Missing: update history, updatedBy, updatedAt, source | Add | Needed for trends, ETA drift and trust |

### Initiative / portfolio / project / task
| Field | Verdict | Why |
|---|---|---|
| domains[], segments[], programs[] | Keep | True many-to-many; Sales is a domain, Commercial Spaces a segment |
| group, area, segment, tags, portfolios, pm | Derive, then drop aliases | Redundant copies |
| owner, sponsor, poc, pgm, investment | Keep | Accountability and POC routing |
| funded, approval, status, reportedHealth | Keep | Reported data; surface Strat funded and ExCom approval as badges |
| narrative, why | Keep | Flag "achieved" is derived — drop stored flag |
| projects[].name and fullName | One canonical name | fullName duplicates the initiative prefix |
| project.percent | Derive from points | Show reported % separately if teams insist |
| project.lead, leadRole, status, narrative | Keep | Lead = mini-POC for the project |
| task.name, start, end, state, points | Keep | Show start on the task table too |
| Missing: task.assignee, task.updatedAt, task.projectId | Add | Assignee and staleness drive trust |
| milestones[] flattened copy | Drop after migration | Duplicate of project tasks |
| parent/child interdependency columns | Keep boolean flag; map columns only when a dependency view exists | Otherwise noise in the mapping UI |
| Project (source map) | Map it | Projects exist and need the link |

### Blocker and decision
| Field | Verdict | Why |
|---|---|---|
| blocker: id, title, openedOn, waitingOn, estimateImpactDays | Keep | Drives forecast and ageing |
| blocker: resolvedOn, decidedOn, decidedBy, movedEstimateDays | Keep | "How much did removing it move the estimate" record |
| Missing: openedBy, projectId (not only initiative), category | Add | Accountability for who raised it and where it sits |
| decision: choice, label, assignee, assigneeRole, decidedAt, ask | Keep | Ledger record |
| Missing: rationale/note, options considered, decidedBy (real user id), followThrough status/date | Add | Informal tone still needs the "why" captured |

### Sources mapping (21 canonical fields)
| Source field | Used where | Verdict |
|---|---|---|
| Initiative, Milestone, Group, Milestone status, End date, Owner, ExCom sponsor, Business POC, Reported health, Investment | Detail, exceptions, deck | Keep (core 10) |
| Start date | Forecast | Keep; also show on task rows |
| ExCom approval, Initiative status, PgM, Acting PM, Milestone health, Strat funded, Demand #, Mitigation plan | Some shown, some not | Surface Strat funded, Demand ref and Milestone health on detail, or drop from the map |
| Interdependency parent / child | Boolean only | Keep flag, hide columns until needed |
| Project | Ignored today | Map it |
| Missing in source map: result label/target/current, blocker columns, points | Add for the next importer version | Needed for results and estimates without in-app typing |

## Redundancy clean-up list (for the production schema)

1. Initiative: drop group/area/segment/tags/portfolios/pm aliases (derive); drop achievedShowcase.
2. Drop the flattened milestones[] array (use project tasks).
3. Drop lowerIsBetter and manual project.percent (derive).
4. Add task.assignee/updatedAt, blocker.openedBy/projectId/category, decision.rationale/options/followThroughDate, result history, audit log.
5. Sources map: map Project; stop offering fields we neither show nor compute.


## Addendum (v9)

- US English applied throughout (program, color, center, fulfillment, license, recognize, organization, realization…). Initiative "Contact Center Platform Refresh" and "Regional Fulfillment Network Redesign" renamed.
- New fields in the prototype: `init.why` (one line for every at-risk/behind initiative), `init.blockers[]` (open: waitingOn / estimateImpactDays; resolved: decidedOn / decidedBy / resolvedOn / movedEstimateDays), `init.pmoDecisions[]` (PMO-tracked decisions — what, by whom, when, note; never shown to Exec), `plan.decision` (choice, label, assignee, assigneeRole, decidedAt, ask; more_info keeps the ask open), `result.eta` derived from live trend, estimate pace trend (recent 8-week velocity vs earlier).
- Recommended additions to the production schema unchanged: task.assignee/lastUpdated, blocker.openedBy/projectId, decision.rationale/options/followThroughDate, result/forecast history, audit log.
