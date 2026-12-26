export const changeError =
  'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.'
export const committedError =
  'Called with the reason when `valueCommittedAction` fails. Without it, the error is reported with `reportError`.'
export const checkedChange =
  'An async function run after `onCheckedChange` with the new value and its details, which carry a `signal`. While its promise is pending, the checkbox shows the new value and its parts have `data-pending`; when it rejects, the checkbox shows the last confirmed value again.'
export const groupChange =
  'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the group shows the new value and has `data-pending`; when it rejects, the group shows the last confirmed value again.'
export const selectChange =
  'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the select shows the new value and its parts have `data-pending`; when it rejects, the select shows the last confirmed value again.'
export const tabChange =
  'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. It runs for a change the user makes, not for an automatic fallback. While its promise is pending, the tabs show the new value and their parts have `data-pending`; when it rejects, the tabs show the last confirmed value again.'
export const numberCommit =
  'An async function run after `onValueCommitted` with the committed value and its details, which carry a `signal`. While its promise is pending, the parts of the field have `data-pending`; when it rejects, the field shows the last confirmed value again.'
