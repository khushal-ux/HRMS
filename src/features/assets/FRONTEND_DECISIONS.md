# Asset management frontend decisions

## Asset list URL state

- The admin asset list reads `q`, `category`, `status`, `page`, `pageSize`, and `view` from the URL query string. Defaults are omitted (`page=1`, `pageSize=10`, all categories/statuses, and the All Assets view).
- Search edits replace the current history entry so typing does not create one browser-history entry per character. Filter, view, page-size, and pagination changes add history entries. Browser back/forward restores the previous list state.
- Changing search, category, status, view, or page size resets the page to 1. Invalid values fall back to the defaults.
- The current API returns the full asset collection; filtering and pagination are performed in the browser. These URL parameters do not yet request server-side filtering or pagination. Add that only when the backend query and response contract is defined.

## Asset management permissions

- `useAuth()` provides the signed-in user's role flags. The `/admin/assets` route blocks users who are neither HR nor Admin, and `AdminAssetsPage` applies the same rule before rendering management controls.
- `canManageAssets` in `permissions.ts` is the shared role check used by the asset hooks and mock store. Employee views remain scoped to the signed-in employee.
- Frontend guards are for presentation and interaction. A real API must independently enforce permissions on every asset read and write.

## CSV import preview

- The browser reads and parses the selected CSV before upload. `csvImport.ts` validates required columns, categories, dates, costs, conditions, and import statuses, and retains row numbers and validation messages for the preview.
- The modal shows up to five rows initially and blocks confirmation until a CSV is selected and parsed. The complete file is sent on confirmation; the server response supplies imported/skipped counts and row errors.
- The preview is an early validation aid. The server remains responsible for authoritative validation and persistence.

## Asset status transitions

- Normal asset statuses are `Available`, `Assigned`, `Under Repair`, `Retired`, and `Lost`. CSV/manual status input supports `Available`, `Under Repair`, and `Retired`; assignment and return flows manage `Assigned` and return states.
- Only an `Available` asset can be assigned, and only to an active employee. Returning an assigned asset clears its employee and assignment fields and sets the chosen return status.
- `Retired` and `Lost` are final statuses. An assigned asset cannot be retired until it has been returned; it may be marked Lost. The store enforces these rules as well as the UI.

## Asset assignment

- The assignment modal requires selecting an active employee before enabling submit. It sends the selected employee ID and assignment details to `POST /assets/{id}/assign` in API mode.
- Successful assignment refreshes the asset queries. The backend must verify the asset is available and the employee is eligible.
