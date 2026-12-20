# Frontend decisions

## Aadhaar masking

- Aadhaar is entered through a password-style input, so the entered digits are visually obscured. The browser autocomplete is disabled for this field.
- Any displayed Aadhaar value uses `maskAadhaar` and has the form `XXXX-XXXX-{last four digits}`. The identity preview and saved-identity summary must never show the full number.
- The unmasked value exists only in the form state long enough for validation and submission. Identity drafts are held in memory rather than local storage, and document numbers should not be written to logs or browser storage.
- PAN and passport previews show only the last four characters, prefixed by asterisks.

## Multi-step onboarding navigation

- On desktop, the sidebar is the step navigator. It marks the active step and shows completion status; selecting a step renders that section and scrolls to it. Contact details are grouped with Primary Info in the content flow.
- A shared progress bar at the top summarizes persisted section completion. Asset acknowledgement is one of the completion requirements, so all sections and assigned assets must be complete before progress reaches 100%.
- Navigation uses smooth scrolling when the user has not requested reduced motion.
- Current limitation: the desktop sidebar is hidden below the medium breakpoint, and the layout does not yet provide a mobile menu. A mobile navigation control is needed before all steps are reachable on small screens.

## Completion tracker cache

- The layout and completion screen share the React Query key `onboarding-completion`, so they use one cached completion result.
- After a successful form save, the onboarding page invalidates that key. Asset acknowledgement, document upload/deletion, and document review flows also invalidate it after their updates. React Query then refreshes the completion data, which updates the shared progress bar.
- Until backend endpoints are available, the API helpers read and update employee-scoped mock data in browser storage; the same query key remains the integration point when those helpers switch to real requests.

## Attendance calendar and status colours

- The attendance summary grid is a rolling 30-day view ending today. It uses local `YYYY-MM-DD` dates and maps each fetched log by `log_date`; the month calendar separately renders a Sunday-first full-week grid for the selected month, defaulting to the current month with previous/next navigation.
- Day details expose clock-in, clock-out, and total hours. A missing log is shown as no record rather than inferred as present.
- Attendance status colours use one mapping: Present is emerald, WFH is blue, Partial is amber, Absent is rose, Leave is orange, Holiday is purple, and Weekend is slate. WFH, Holiday, and Weekend also have distinct icons and labels.

## Attendance views and ownership

- Employees see their own attendance and may submit or cancel their own requests. HR and Admin can inspect organization-wide attendance; managers can inspect their own data and direct reports. `isSelf` gates all employee actions when another employee is selected.
- Attendance Logs follows the same scope: HR/Admin may select any employee; a manager may select only themselves or a direct report. URL-provided employee IDs are checked against the allowed list before use. The API/backend must enforce the same scope independently.
- Logs CSV export includes every row returned for the selected employee and date range, not only the current pagination page.
- The attendance dashboard and approval pages are routed separately. Manager, HR, and Admin roles may open approval pages; the regularization approval list is filtered by each request's RM/DLM step, with an RM handoff retained as “Awaiting DLM”.
- `OwnershipGuard` and `isApprover` are frontend visibility guards only. They prevent unavailable actions from being shown, while API/backend authorization remains authoritative for every mutation.

## Regularization quota and query errors

- The regularization form requests quota using both the employee ID and the selected request date's `YYYY-MM` month. Its query cache key contains both values, and submission stays disabled while the selected month's quota is loading or has been reached. The mock store and backend must enforce quota again when accepting a request.
- Attendance query errors render a visible message instead of an empty-data state or indefinite loading skeleton. Dashboard, request list, Logs, and approval query errors provide a retry action where applicable.

## Form autosave

- Onboarding forms use React Hook Form's `formState.isDirty` to detect edits. When a dirty form field blurs, a two-second debounce starts before its draft is saved.
- The header reports `Saving…`, `Saved`, or an error/unsaved state. Saving updates the form's clean baseline while retaining the displayed values.
- Drafts are stored per employee and form section. Identity drafts are kept in memory to avoid persisting unencrypted identity numbers in local storage.
- A `beforeunload` listener warns when a form is still dirty. On component unmount, the latest dirty values are flushed to the draft store so in-app step changes do not discard them.

## Multi-step claim approval UI detection approach

- Reporting Manager review uses `getPendingManagedClaims`, whose mock implementation selects claims whose overall `status` is `PENDING` and whose employee reports to the signed-in manager. The manager inbox presents approve and reject actions for those pending claims.
- Finance review uses `getFinanceApprovalClaims`. The current selector requires `rm_status`/`rmStatus` to be `APPROVED`, and includes claims with Finance status `PENDING` or `APPROVED`, plus claims whose overall `status` is `PAID`. This prevents a Finance action from appearing before RM approval.
- In the Finance table, `finance_status`/`financeStatus` controls approval actions. `PENDING` offers Approve and Reject; `APPROVED` offers Mark as Paid only while overall `status` is not `PAID`; `REJECTED` has no payment action. A recorded payment is represented by overall `PAID` plus payment date/reference fields where returned.
- Finance approval and payment recording are separate operations. Finance approval calls the Finance decision API; payment recording opens `PaymentModal`, which calls `PATCH /expenses/claims/:id/pay` with `{ paymentDate, paymentReference }`.
- Successful Finance approval invalidates `finance-claims` and `expense-claims`. Successful payment invalidates those same claim query groups so lists refresh from their APIs. Backend authorization and the configured approval workflow remain authoritative.

## Advance settlement UX

- An employee opens an advance from the Advances list. The detail view shows the returned reference/ID, purpose, requested amount, approved amount, settled amount, settlement deadline, and status when the API provides those fields.
- The claim selector requests the signed-in employee's claims and retains only records whose `employeeId`/`employee_id` matches that employee and whose RM and Finance status fields are both `APPROVED`. The selector shows a claim reference and amount when available.
- The progress percentage is `settled_amount_inr / approved_amount_inr * 100`. A zero or missing approved amount produces zero progress; the displayed bar is capped at 100% and invalid amounts are handled without an invalid CSS width.
- Status chips map `PENDING` to gray, `APPROVED` to blue, `PARTIALLY_SETTLED` to amber, and `SETTLED` to green, with case normalization.
- On successful settlement, the page invalidates the employee's advances and expense claim query group. On failure, the selected claim stays selected and progress remains based on the cached advance response.
- The frontend submits the selected claim ID to `POST /expenses/advances/:id/settle`. In mock mode, the API helper checks that the advance and claim belong to the signed-in employee, both approval stages are complete, and the approved amount is positive. The backend must independently enforce ownership, approval eligibility, duplicate prevention, and settlement limits; frontend checks are not a security boundary.

## Currency display and formatting

- The expense type supports INR, USD, EUR, and GBP. The shared `CurrencyDisplay` maps these to 🇮🇳, 🇺🇸, 🇪🇺, and 🇬🇧 indicators.
- The original amount is shown with its currency code. INR conversion uses the stored `exchangeRate` for foreign currency and the expense store's `amountInInr` calculation; INR values use the entered amount directly. Example: `🇺🇸 USD 100 → ₹8,350`.
- `currencyFormat.ts` provides shared Indian number formatting and INR currency formatting. Foreign-currency values expose the stored rate through a hover tooltip and keyboard focus. The UI does not fetch or invent a rate.
- Missing or invalid rate values display `—` for the converted amount, and invalid numeric values do not render as `NaN` or `undefined`. The numeric expense aggregation helper returns zero for missing/invalid rates, so callers should rely on validation/API data and should not interpret that fallback as an actual zero-cost conversion.

## Overdue advance alert trigger logic

- The dashboard reads advances from the existing advances API and requires matching `employeeId`/`employee_id` ownership before considering a record.
- An advance is overdue only when its valid `settlement_deadline` calendar date is earlier than today's local `YYYY-MM-DD` date and its normalized settlement/overall status is not `SETTLED`. Date-only values are compared as date strings to avoid UTC conversion shifting the day. Missing or malformed deadlines are ignored.
- The banner count includes every qualifying advance. It displays the earliest overdue deadline and its action switches the dashboard to the Advances tab.
- Settlement invalidates the employee-scoped advances query; the dashboard then recomputes the count and hides the banner when no overdue records remain. The backend remains responsible for employee access control.

## Date range working-days preview approach

- `LeaveApplyForm` observes `startDate`, `endDate`, and `halfDay` with React Hook Form `useWatch` and updates the preview as those values change.
- `countWeekdays` uses `date-fns` parsing and an inclusive day interval, excluding Saturday and Sunday. Invalid dates and reversed ranges return zero. `leaveStore.workingDays` is the shared calculation used by the preview and mock leave balance logic.
- A valid single-date half-day request previews `0.5`; other valid ranges show the weekday count. An incomplete or invalid range does not produce a negative count.
- The preview is informational. Backend validation and balance calculations remain authoritative, and the frontend preview does not modify the submitted request's balance.

## Sandwich policy frontend heuristic

- The form detects a range whose start date is Friday and whose end date is the following Monday (three calendar days later). It displays a responsive amber warning while that exact pattern is selected and hides it as soon as the dates no longer match.
- This is only a heuristic prompting the employee to check company policy. Saturday and Sunday remain excluded from the ordinary weekday preview; the warning does not change requested days, deduct balance, or block submission. The actual policy and backend calculation are authoritative.

## Dual-approval step detection from response fields

- Leave records expose `approvalStage`, current `status`, `currentApproverId`, and an optional `approvals` object with RM, HR, and MD decisions. The timeline renders recorded decisions and timestamps from `approvals.rm`, `approvals.hr`, and `approvals.md`; current pending status is used as a fallback when a decision was not recorded in the response.
- `PENDING_RM`, `PENDING_HR`, and `PENDING_MD` identify the current pending stage. `APPROVED` indicates completion, while `REJECTED` records the rejecting stage/reason when those fields are supplied. `NOT_REQUIRED` stages are omitted unless policy requires them; `NOT_RECORDED` is shown as such rather than treated as an approval.
- HR is not assumed to be required for every request. The timeline includes HR when the response indicates a required HR decision, or when the request matches the current Earned Leave policy condition (`LT003` and more than five working days). The HR Admin inbox applies its corresponding Earned Leave, greater-than-five-working-days, and pending-HR/mgmt-status conditions.
- Extended/Earned Leave stage presentation is derived from the leave type and response fields available to the frontend. No approval threshold beyond the implemented greater-than-five-working-days rule is inferred; backend response and configured policy remain authoritative.

## Probation UI restriction strategy

- The signed-in user's `employmentType`, normalized case-insensitively, determines whether the UI applies its probation restrictions.
- For probation users, the leave application form marks non-Sick Leave options disabled; the leave balance dashboard only displays Sick Leave cards. Sick Leave is recognized by the `SL` ID or a name containing “Sick”. The form displays a notice explaining the restriction and checks the selected type again before submission.
- These controls improve the employee-facing UI but do not replace backend authorization or validation. The server must reject unavailable leave types even if a client bypasses the disabled option or submits directly to the API.
