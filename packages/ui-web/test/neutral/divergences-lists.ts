/**
 * The divergences of Listbox, Select, Combobox and Autocomplete (BN-557, the lists), by the
 * reasons of `divergences.ts`. A name is a fragment of the full test name.
 */

/** A part has no `render` prop (`noRender` in `divergences.ts`): the tests that render a part through one, and the Positioner conformance cases, which render the positioner through it. */
const noRender = [
  '<Autocomplete.Root /> > Field > Field.Label',
  '<Autocomplete.Root /> > Form > submits a default popup input value through native FormData before the popup opens',
  '<Autocomplete.Root /> > Form > submits the popup input value through native FormData when rendering a field-aware input',
  '<Combobox.ChipRemove /> > interaction behavior > ignores click and keyboard activation on a non-native button: { disabled: true }',
  '<Combobox.ChipRemove /> > interaction behavior > ignores click and keyboard activation on a non-native button: { readOnly: true }',
  '<Combobox.Empty /> > a11y > preserves a custom render prop on the visible element',
  '<Combobox.Input /> > interaction behavior > treats a null selectionStart as the beginning of a custom input',
  '<Combobox.Input /> > rendering as a different element > applies combobox aria attributes to a <textarea> only while the popup is open',
  '<Combobox.Input /> > rendering as a different element > applies combobox aria attributes to an inline <textarea> before it is interacted with',
  '<Combobox.Input /> > rendering as a different element > renders as a <textarea> without an invalid `type` attribute and stays editable',
  '<Combobox.Root /> > Field > Field.Label',
  '<Combobox.Root /> > Form > focuses trigger and surfaces errors when input is inside popup',
  '<Combobox.Root /> > Form > submits when input inside popup renders a field-aware input',
  '<Combobox.Root /> > Form > submits when input renders a field-aware input',
  '<Combobox.Root /> > aria attributes > points aria-controls at a popup id supplied through the render prop',
  '<Combobox.Status /> > a11y > preserves a custom render prop on the visible element',
  '<Combobox.Trigger /> > prop: disabled > ignores native keydown events on a disabled non-native trigger',
  '<Listbox /> > structure and ARIA > forwards the id prop and lets render replace the element',
  '<Select.Popup /> > keeps arrow keys inside the popup when the trigger lives in a toolbar',
  '<Select.Root /> > Field > Field.Label',
  '<Select.Root /> > trigger render cost > does not re-render the trigger while navigating the list',
  '<Select.Trigger /> > disabled state > is removed from the tab order when disabled and not rendered as a button',
]

/** A part outside its root waits for one to upgrade instead of throwing (`partWaitsForRoot` in `divergences.ts`). */
const partWaitsForRoot = [
  '<Combobox.ChipRemove /> > throws a descriptive error when rendered outside <Combobox.Chip>',
  '<Select.GroupLabel /> > throws a descriptive error when rendered outside <Select.Group>',
  '<Select.ItemText /> > throws a descriptive error when rendered outside <Select.Item>',
  '<Select.Popup /> > throws a descriptive error when rendered outside <Select.Positioner>',
  '<Select.Trigger /> > throws a descriptive error when rendered outside <Select.Root>',
  'Combobox.createItems > collection > rejects an items object that is not a collection',
]

/** The test exercises React itself: `createRoot`, `renderToString`, React's composite internals and context hooks, `captureOwnerStack`, a ReactNode label, or `Combobox.useFilteredItems`, a hook (`reactOnly`). */
const reactOnly = [
  '<Autocomplete.Root /> > Form > server-renders only the inline input name for native FormData',
  '<Autocomplete.Root /> > Form > server-renders only the outside-popup input name for native FormData',
  '<Autocomplete.Root /> > Form > server-renders the default popup input value without a form name before hydration',
  '<Combobox.Item /> > virtualized with explicit index > selects the highlighted filtered item with the keyboard after filtering',
  '<Combobox.Item /> > virtualized without explicit index > registers a rendered window at its filtered indexes',
  '<Combobox.Item /> > virtualized without explicit index > selects the clicked filtered item after filtering',
  '<Combobox.Item /> > virtualized without explicit index > selects the highlighted filtered item with the keyboard after filtering',
  '<Combobox.Positioner /> > should not lock body scroll when controlled value={[]} triggers a re-render',
  '<Combobox.Root /> > coverage edge cases > does not seed an initial highlight for an unmatched inline value',
  '<Combobox.Root /> > coverage edge cases > normalizes a controlled null value while closed in multiple mode',
  '<Combobox.Root /> > coverage edge cases > seeds the initial highlight for a matched inline value',
  '<Combobox.Root /> > does not navigate the list with arrow keys from portalled controls inside the popup',
  '<Combobox.Root /> > prop: defaultOpen > mounts the popup on the first render',
  '<Combobox.Root /> > prop: limit > keeps the selected index unset when the selected item is outside the rendered limit',
  '<Combobox.Root /> > prop: onOpenChange > ignores a request to open an open popup before anything is notified',
  '<Combobox.Root /> > selection behavior > multiple > anchors the highlight to the first selected item in rendered order regardless of value order',
  '<Combobox.Root /> > selection behavior > multiple > anchors to the first selected item when opened with the keyboard',
  '<Combobox.Root /> > selection behavior > multiple > clears a closing query and restores the first selected item on reopen',
  '<Combobox.Root /> > selection behavior > multiple > clears selectedIndex when all values are removed externally while closed (no items prop)',
  '<Combobox.Root /> > selection behavior > multiple > clears the highlight when filtering deselects the only selected item',
  '<Combobox.Root /> > selection behavior > multiple > continues arrow navigation from the anchor rather than the top of the list',
  '<Combobox.Root /> > selection behavior > multiple > keeps the popup open and highlights the newly selected item after clearing its query',
  '<Combobox.Root /> > selection behavior > multiple > keeps the toggled item highlighted when deselecting a selected item',
  '<Combobox.Root /> > selection behavior > multiple > keeps the toggled item highlighted when selecting with the keyboard while filtering',
  '<Combobox.Root /> > selection behavior > multiple > moves the anchor to the next selected item when the anchor item leaves the list',
  '<Combobox.Root /> > selection behavior > multiple > moves the anchor when the anchor item value changes',
  '<Combobox.Root /> > selection behavior > multiple > opens with an empty input and highlights the first selected item (input inside popup)',
  '<Combobox.Root /> > selection behavior > multiple > re-syncs selectedIndex after an external controlled update when closing',
  '<Combobox.Root /> > selection behavior > multiple > resets selectedIndex when clearing all selections while open',
  '<Combobox.Root /> > selection behavior > multiple > restores the anchor rather than the toggled item when deselecting while filtering',
  '<Combobox.Root /> > selection behavior > multiple > restores the highlight to the first selected item when clearing (input inside popup)',
  '<Combobox.Root /> > selection behavior > single > clears selectedIndex when the value is cleared externally while closed (no items prop)',
  '<Combobox.Root /> > selection behavior > single > clears selectedIndex when the value is set to an unmatched value while closed (no items prop)',
  '<Combobox.Root /> > selection behavior > single > consumes a query-clear restore when the selected item is absent',
  '<Combobox.Root /> > selection behavior > single > does not highlight the previous item after the value changes while open (no items prop)',
  '<Combobox.Root /> > selection behavior > single > does not navigate kept-mounted items while controlled closed',
  '<Combobox.Root /> > selection behavior > single > registers selectedIndex before opening with a keepMounted portal (no items prop)',
  '<Combobox.Root /> > within Composite > should navigate between combobox and composite items',
  '<Combobox.Trigger /> > does not select when closed typeahead matches a sparse label without a value',
  '<Combobox.Value /> > items array format > supports ReactNode labels in items array',
  '<Combobox.Value /> > multiple selection > supports ReactNode labels for multiple selections',
  '<Combobox.Value /> > prop: placeholder > supports ReactNode as placeholder',
  '<Combobox.Value /> > selected value with label property > renders ReactNode label from selected value object',
  '<Select.Root /> > closing > does not notify the interactions of a close that onOpenChange cancels',
  '<Select.Value /> > prop: items (array format) > supports ReactNode labels in items array',
  '<Select.Value /> > prop: items (object format) > supports ReactNode labels in items object',
  '<Select.Value /> > prop: multiple > supports ReactNode labels for multiple selections',
  '<Select.Value /> > prop: placeholder > supports ReactNode as placeholder',
  'Combobox.createItems > integration > resolves a server-rendered defaultValue label from the external window',
  'Combobox.createItems > integration > resolves externally virtualized item indexes and callbacks in the derived value domain',
  'combobox store synchronization > gives form value ownership to the hidden input when the input is inside the popup',
  'combobox store synchronization > interaction anchor > follows the input, and returns to it after a trigger press or a change of open state',
  'combobox store synchronization > keeps form value ownership across hydration',
  'combobox store synchronization > publishes an inline transition in a single store transaction',
  'combobox store synchronization > settles inputOwnsFormValue through the useStore path when inline is set',
  'select store synchronization > provides setOpen to a descendant ref callback on the first commit',
  'select store synchronization > publishes synchronized values in a single store transaction',
]

/** The test renders its items or its text from a children function (`<Combobox.List>{(item) => ...}`, `Collection`, a `Value` child, `createItems`): the items of a list are the author's markup, so the list renders none (`noChildrenFunction`). */
const noChildrenFunction = [
  '<Autocomplete.Item /> > prop: onClick > calls onClick when clicked with a pointer',
  '<Autocomplete.Root /> > Form > pressing Enter in the List when it has focus submits the owning form',
  '<Autocomplete.Root /> > Form > submits the inline input value through native FormData',
  '<Autocomplete.Root /> > exposes the orientation attribute rendered by Separator',
  '<Autocomplete.Root /> > ignores hidden-input autofill when disabled',
  '<Autocomplete.Root /> > ignores hidden-input autofill when readOnly',
  '<Autocomplete.Root /> > input inside popup composition > commits a keyboard selection, restores trigger focus, and preserves it on reopen',
  '<Autocomplete.Root /> > keyboard interactions > closes popup on Tab after selecting with Enter and typing again',
  '<Autocomplete.Root /> > keyboard interactions > fills the input with the highlighted item on Space while the input is empty',
  '<Autocomplete.Root /> > object item stringification > filters and displays using label for {label} objects',
  '<Autocomplete.Root /> > object item stringification > filters and displays using value for {value} objects',
  '<Autocomplete.Root /> > object item stringification > uses itemToStringValue when object lacks label',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > discards the request when a controlled popup closes',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > discards the request when closing with keepMounted=false',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > discards the request when closing with keepMounted=true',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > discards the request when the clear button clears the query',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > handles asynchronous results after an inline input blurs with autoHighlight=always',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > handles asynchronous results after an inline input blurs with autoHighlight=true',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > highlights a candidate arriving after typing',
  '<Autocomplete.Root /> > prop: autoHighlight > asynchronous items > highlights asynchronous results while an inline input stays focused',
  '<Autocomplete.Root /> > prop: autoHighlight > calls onItemHighlighted when the popup auto highlights on open',
  '<Autocomplete.Root /> > prop: autoHighlight > highlights the first item immediately when behavior is "always"',
  '<Autocomplete.Root /> > prop: autoHighlight > highlights the first item when opening via ArrowDown',
  '<Autocomplete.Root /> > prop: autoHighlight > keeps the latest pointer highlight on outside blur when behavior is "always"',
  '<Autocomplete.Root /> > prop: autoHighlight > links aria-activedescendant to the highlighted item after filtering',
  '<Autocomplete.Root /> > prop: filter > mode="both": does not apply default filtering when filter is null',
  '<Autocomplete.Root /> > prop: filter > mode="both": uses a custom filter instead of the locale-aware default',
  '<Autocomplete.Root /> > prop: filter > mode="inline": does not call a custom filter',
  '<Autocomplete.Root /> > prop: filter > mode="list": does not apply default filtering when filter is null',
  '<Autocomplete.Root /> > prop: filter > mode="list": uses a custom filter instead of the locale-aware default',
  '<Autocomplete.Root /> > prop: keepHighlight > clears the highlight when the pointer leaves the list without keepHighlight',
  '<Autocomplete.Root /> > prop: keepHighlight > continues keyboard navigation from the kept highlight after pointer leave',
  '<Autocomplete.Root /> > prop: keepHighlight > keeps the current highlight when the pointer leaves the list',
  '<Autocomplete.Root /> > prop: mode > mode="both": a completion queued after a pointer highlight does not replace an external controlled update',
  '<Autocomplete.Root /> > prop: mode > mode="both": hovering items should not change the inline overlay (preserve temporary value)',
  '<Autocomplete.Root /> > prop: mode > mode="both": inline overlay + autocomplete handles filtering',
  '<Autocomplete.Root /> > prop: mode > mode="both": uses the locale when applying the default filter',
  '<Autocomplete.Root /> > prop: mode > mode="list" (default): no inline overlay, consumer handles filtering',
  '<Autocomplete.Root /> > prop: mode > mode="list": uses the locale when applying the default filter',
  '<Autocomplete.Root /> > prop: submitOnItemClick > focusing the listbox should keep the input focused and maintain functionality',
  '<Autocomplete.Root /> > prop: submitOnItemClick > when true, clicking with pointer submits the owning form',
  '<Autocomplete.Root /> > prop: submitOnItemClick > when true, pressing Enter in the Input submits the owning form when an item is highlighted',
  '<Autocomplete.Root /> > prop: value > treats a controlled null value as an empty query',
  '<Autocomplete.Root /> > should handle browser autofill',
  '<Autocomplete.Root /> > should pass autoComplete to the visible input',
  '<Autocomplete.Value /> > prop: children > renders current input value via function child',
  '<Autocomplete.Value /> > prop: children > renders function child with empty string when no value typed',
  '<Combobox.Chip /> > interaction behavior > focuses the next chip after removing a chip rendered from the value',
  '<Combobox.Chip /> > interaction behavior > should navigate through only rendered chips',
  '<Combobox.ChipRemove /> > interaction behavior > keeps a popup input focused when removing a chip rendered outside the popup',
  '<Combobox.Clear /> > does not dismiss a popup input when the clear button is rendered outside it',
  '<Combobox.Collection /> > renders filtered items',
  '<Combobox.Collection /> > renders nothing when a nested group does not provide items',
  '<Combobox.Input /> > interaction behavior > clears selected value when input text is cleared (single selection)',
  '<Combobox.Input /> > interaction behavior > focuses the last chip with ArrowLeft after tabbing from a chip back to the input',
  '<Combobox.Input /> > interaction behavior > removes the last chip after tabbing from a chip back to the input',
  '<Combobox.Input /> > interaction behavior > removes the last rendered chip when pressing Backspace in an empty input',
  '<Combobox.Input /> > interaction behavior > removes the last selected value when no chips are rendered',
  '<Combobox.Input /> > interaction behavior > should handle multiple selection with chips when readOnly',
  '<Combobox.Item /> > item re-renders on keystroke > does not re-render still-mounted items when filtering keeps the same membership',
  '<Combobox.Item /> > prop: onClick > calls onClick when clicked with a pointer',
  '<Combobox.Item /> > virtualized without explicit index > does not register an item missing from the filtered values',
  '<Combobox.Root /> > Field > removes [data-dirty] when an equal object value is reselected (different reference)',
  '<Combobox.Root /> > Field > should receive name prop from Field.Root',
  '<Combobox.Root /> > Form > serialization for object values > serializes {value,label} objects using their value field',
  '<Combobox.Root /> > IME composition > does not move the highlight with arrow keys that pick an IME candidate',
  '<Combobox.Root /> > IME composition > does not select the highlighted item with an Enter that commits IME text',
  '<Combobox.Root /> > Popup list conformance > dismissal > closes on Escape without committing, and keeps focus on the trigger',
  '<Combobox.Root /> > Popup list conformance > dismissal > closes on Shift+Tab without committing, and moves focus to the element before the popup',
  '<Combobox.Root /> > Popup list conformance > dismissal > closes on Tab without committing, and moves focus past the trigger',
  '<Combobox.Root /> > Popup list conformance > dismissal > closes on an outside press without committing',
  '<Combobox.Root /> > Popup list conformance > keyboard > activates the highlighted item once with  ',
  '<Combobox.Root /> > Popup list conformance > keyboard > activates the highlighted item once with {Enter}',
  '<Combobox.Root /> > Popup list conformance > keyboard > does not submit a surrounding form',
  '<Combobox.Root /> > Popup list conformance > keyboard > moves focus along with the highlight',
  '<Combobox.Root /> > Popup list conformance > keyboard > moves the highlight one item at a time with the arrow keys',
  '<Combobox.Root /> > Popup list conformance > keyboard > prevents the default scrolling of navigation keys',
  '<Combobox.Root /> > Popup list conformance > keyboard > stops on a disabled item while navigating',
  '<Combobox.Root /> > Popup list conformance > list boundaries > does not activate anything when every item is disabled',
  '<Combobox.Root /> > Popup list conformance > list boundaries > keeps a single item reachable',
  '<Combobox.Root /> > Popup list conformance > list boundaries > leaves the list past the first item',
  '<Combobox.Root /> > Popup list conformance > list boundaries > leaves the list past the last item',
  '<Combobox.Root /> > Popup list conformance > opening > marks only the selected item as selected',
  '<Combobox.Root /> > Popup list conformance > opening > opens on the first item with ArrowDown',
  '<Combobox.Root /> > Popup list conformance > opening > opens on the last item with ArrowUp',
  '<Combobox.Root /> > Popup list conformance > opening > opens on the selected item with {ArrowDown}',
  '<Combobox.Root /> > Popup list conformance > opening > opens on the selected item with {ArrowUp}',
  '<Combobox.Root /> > Popup list conformance > opening > opens past a disabled first item',
  '<Combobox.Root /> > Popup list conformance > opening > starts fresh when reopened after Escape',
  '<Combobox.Root /> > Popup list conformance > opening > starts without a highlight after a pointer opening',
  '<Combobox.Root /> > Popup list conformance > pointer > activates the hovered item with Enter',
  '<Combobox.Root /> > Popup list conformance > pointer > clears the highlight when the pointer leaves the list without leaving focus on an item',
  '<Combobox.Root /> > Popup list conformance > pointer > continues keyboard navigation from the hovered item',
  '<Combobox.Root /> > Popup list conformance > pointer > does not activate a disabled item',
  '<Combobox.Root /> > Popup list conformance > pointer > highlights and focuses the hovered item',
  '<Combobox.Root /> > Popup list conformance > pointer > ignores right clicks on the trigger and on items',
  '<Combobox.Root /> > Popup list conformance > pointer > keeps the highlight when a touch scroll starts on the highlighted item',
  '<Combobox.Root /> > Popup list conformance > pointer > lets the pointer take the highlight back after keyboard navigation',
  '<Combobox.Root /> > coverage edge cases > falls back to the trigger after an external input unmounts',
  '<Combobox.Root /> > coverage edge cases > falls back to the trigger when the hidden control is focused',
  '<Combobox.Root /> > coverage edge cases > ignores scalar browser autofill in multiple mode',
  '<Combobox.Root /> > coverage edge cases > ignores unmatched browser autofill in single mode',
  '<Combobox.Root /> > coverage edge cases > moves focus from the hidden control to an external input',
  '<Combobox.Root /> > coverage edge cases > moves hidden-control focus to the trigger when the input is inside the popup',
  '<Combobox.Root /> > coverage edge cases > omits groups with no matching items',
  '<Combobox.Root /> > coverage edge cases > restores the first highlight after an always-highlighted query becomes empty',
  '<Combobox.Root /> > coverage edge cases > safely handles hidden-control focus without a visible control',
  '<Combobox.Root /> > dialog pattern > clears the highlight when a keepMounted dialog closes (multiple=false, query="")',
  '<Combobox.Root /> > dialog pattern > clears the highlight when a keepMounted dialog closes (multiple=false, query="Ba")',
  '<Combobox.Root /> > dialog pattern > clears the highlight when a keepMounted dialog closes (multiple=true, query="")',
  '<Combobox.Root /> > dialog pattern > clears the highlight when a keepMounted dialog closes (multiple=true, query="Ba")',
  '<Combobox.Root /> > dialog pattern > clears the highlight when an inline list in an unbound dialog unmounts',
  '<Combobox.Root /> > dialog pattern > multiple > clears input after filtering, removes filter and highlight',
  '<Combobox.Root /> > dialog pattern > multiple > retains highlight on selected item when not filtering',
  '<Combobox.Root /> > dialog pattern > multiple > still filters after selecting an item',
  '<Combobox.Root /> > dialog pattern > single > clears the filter input when re-opening after a selection',
  '<Combobox.Root /> > dialog pattern > single > closes the dialog after selecting an item and updates the trigger value',
  '<Combobox.Root /> > dialog pattern > single > restores highlight when the input regains focus',
  '<Combobox.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Combobox.Root /> > does not force-mount the list when autofill matches a serialized value with the items prop',
  '<Combobox.Root /> > does not mark the field dirty when input autofill is canceled',
  '<Combobox.Root /> > does not open or filter the popup on browser autofill with insertReplacementText',
  '<Combobox.Root /> > does not update field state when autofill is canceled',
  '<Combobox.Root /> > exposes the orientation attribute rendered by Separator',
  '<Combobox.Root /> > hidden input type > is a text input inside Field.Root',
  '<Combobox.Root /> > hidden input type > is a text input when autoComplete is set',
  '<Combobox.Root /> > hidden input type > is a text input when name is set',
  '<Combobox.Root /> > hidden input type > is a text input when required is set',
  '<Combobox.Root /> > highlight restoration when clearing the query > does not highlight anything when there is no selected item',
  '<Combobox.Root /> > highlight restoration when clearing the query > restores an array-valued single selection when the query is cleared',
  '<Combobox.Root /> > highlight restoration when clearing the query > returns the highlight to the selected item when the input is cleared',
  '<Combobox.Root /> > input inside popup composition > discards an uncommitted query on Escape and preserves the selection',
  '<Combobox.Root /> > input inside popup composition > keeps filtering responsive when the selection close is canceled',
  '<Combobox.Root /> > input value synchronization > reports a single input value change when the selection is remapped',
  '<Combobox.Root /> > marks the field dirty and validates after successful autofill',
  '<Combobox.Root /> > matches browser autofill against an item rendered label for primitive values regardless of case',
  '<Combobox.Root /> > matches browser autofill against an item rendered label when using the items prop',
  '<Combobox.Root /> > matches browser autofill by serialized value before an earlier rendered label',
  '<Combobox.Root /> > matches browser autofill when an earlier item has no rendered label',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when a rejected typed open is followed by a controlled open',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when a rejected typed open is followed by opening with ArrowDown',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when a rejected typed open is followed by opening with Trigger',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when an ignored typed open is followed by another open',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when autoHighlight is disabled',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when the controlled input is cleared',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > does not reset keyboard navigation when candidates change',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > highlights a candidate arriving after typing with filteredItems',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > highlights a candidate arriving after typing with items',
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > waits for a controlled popup to open',
  '<Combobox.Root /> > prop: autoHighlight > clears active highlight when removing the highlighted chip item',
  '<Combobox.Root /> > prop: autoHighlight > clears highlight after removing the highlighted chip while filtering (multiple mode)',
  '<Combobox.Root /> > prop: autoHighlight > continues ArrowDown navigation from the Enter-selected item (multiple mode)',
  '<Combobox.Root /> > prop: autoHighlight > does not shift highlight to the previous selected item on Enter deselect',
  '<Combobox.Root /> > prop: autoHighlight > highlights the first matching item after IME composition',
  '<Combobox.Root /> > prop: autoHighlight > highlights the first matching item after typing (single mode)',
  '<Combobox.Root /> > prop: autoHighlight > keeps gridcell typeahead active across Space in row mode without selecting',
  '<Combobox.Root /> > prop: autoHighlight > keeps highlight in sync after selecting then backspacing to a single match',
  '<Combobox.Root /> > prop: autoHighlight > keeps the active item highlighted after clearing the last selected value',
  '<Combobox.Root /> > prop: autoHighlight > keeps the first highlight when typing opens a kept-mounted list',
  '<Combobox.Root /> > prop: autoHighlight > navigates on first ArrowDown after editing selection to a new matching query',
  '<Combobox.Root /> > prop: autoHighlight > retains highlight when clearing the query with input-change behavior',
  '<Combobox.Root /> > prop: autoHighlight > shows the selected item as selected on initial open (no active highlight)',
  '<Combobox.Root /> > prop: disabled > should set disabled attribute on hidden input',
  '<Combobox.Root /> > prop: filter > resets filtered results after selecting when using a custom search stringifier',
  '<Combobox.Root /> > prop: filteredItems > opens a reordered external list at the selected value in rendered-list coordinates',
  '<Combobox.Root /> > prop: filteredItems > resets an initially empty external result when opening a grouped selection',
  '<Combobox.Root /> > prop: filteredItems > resets external filteredItems when reopening after a selection',
  '<Combobox.Root /> > prop: filteredItems > uses filteredItems when items prop is omitted',
  '<Combobox.Root /> > prop: grid > sets grid roles when grid is enabled and rows are used',
  '<Combobox.Root /> > prop: highlightItemOnHover > does not highlight items from mouse movement when disabled',
  '<Combobox.Root /> > prop: highlightItemOnHover > highlights an item on mouse move by default',
  '<Combobox.Root /> > prop: isItemEqualToValue > does not call comparator with undefined when items load asynchronously after opening',
  '<Combobox.Root /> > prop: isItemEqualToValue > keeps showing items after selecting in controlled input-inside-popup async load flow',
  '<Combobox.Root /> > prop: isItemEqualToValue > matches object values using the provided comparator',
  '<Combobox.Root /> > prop: isItemEqualToValue > passes item as the first comparator argument in multiple mode',
  '<Combobox.Root /> > prop: isItemEqualToValue > properly deselects object values using the provided comparator',
  '<Combobox.Root /> > prop: itemToStringLabel > uses itemToStringLabel for input value synchronization',
  '<Combobox.Root /> > prop: itemToStringValue > uses itemToStringValue for form submission',
  '<Combobox.Root /> > prop: itemToStringValue > uses itemToStringValue for multiple selection form submission',
  '<Combobox.Root /> > prop: limit > limits the number of items displayed when groups are used',
  '<Combobox.Root /> > prop: limit > limits the number of items displayed when no groups are used',
  '<Combobox.Root /> > prop: limit > preserves order of items when applying limit across groups',
  '<Combobox.Root /> > prop: limit > respects limit when filtering items',
  '<Combobox.Root /> > prop: limit > shows all items when limit is -1 (default)',
  '<Combobox.Root /> > prop: limit > stops filtering grouped items once the limit is reached',
  '<Combobox.Root /> > prop: limit > updates displayed items when limit changes',
  '<Combobox.Root /> > prop: loopFocus > does not loop focus from first to last with ArrowUp when loopFocus={false}',
  '<Combobox.Root /> > prop: loopFocus > does not loop focus from last to first with ArrowDown when loopFocus={false}',
  '<Combobox.Root /> > prop: loopFocus > loops focus from first to last item with ArrowUp by default',
  '<Combobox.Root /> > prop: loopFocus > loops focus from last to first item with ArrowDown by default',
  '<Combobox.Root /> > prop: multiple > does not close popup when filtering with input inside popup in multiple mode',
  '<Combobox.Root /> > prop: multiple > keeps the active item when the post-selection input clear is canceled',
  '<Combobox.Root /> > prop: onItemHighlighted > passes native mouse and pointer events for pointer highlights',
  '<Combobox.Root /> > prop: onItemHighlighted > reports a pointer highlight after keyboard navigation',
  '<Combobox.Root /> > prop: open > keeps filtering responsive after selection when inline and open is controlled',
  '<Combobox.Root /> > prop: open > releases filtering when a controlled popup ignores a close request',
  '<Combobox.Root /> > prop: readOnly > should set readOnly attribute on hidden input',
  '<Combobox.Root /> > prop: required > does not mark the hidden input as required when selection exists in multiple mode',
  '<Combobox.Root /> > prop: required > keeps the hidden input required when no selection exists in multiple mode',
  '<Combobox.Root /> > selection behavior > multiple > keeps the highlight on an item a controlled value refused to select',
  '<Combobox.Root /> > selection behavior > multiple > restores the highlight when clearing with the input outside the popup',
  '<Combobox.Root /> > selection behavior > multiple > should create multiple hidden inputs for form submission',
  '<Combobox.Root /> > selection behavior > single > fires onOpenChange once with reason item-press on mouse click',
  '<Combobox.Root /> > selection behavior > single > restores the selected item instead of the first item when clearing with autoHighlight',
  '<Combobox.Root /> > selection behavior > single > restores the selected item with the input outside the popup',
  '<Combobox.Root /> > selection behavior > single > should auto-close popup after selection when open state is uncontrolled',
  '<Combobox.Root /> > selection behavior > single > should not auto-close during browser autofill',
  '<Combobox.Root /> > selection behavior > single > should not auto-close popup when open state is controlled',
  '<Combobox.Root /> > selection behavior > single > should reset input value to selected value when popup closes without selection',
  '<Combobox.Root /> > selection behavior > single > should show all items when query matches current selection',
  '<Combobox.Root /> > selection behavior > single > syncs selected index when items change after close',
  '<Combobox.Root /> > should handle browser autofill',
  '<Combobox.Root /> > should handle browser autofill with object values',
  '<Combobox.Root /> > should handle browser autofill with object values when autofill uses the label',
  '<Combobox.Root /> > should pass autoComplete to the hidden input',
  '<Combobox.Root /> > shows all items when opening after browser autofill',
  '<Combobox.Value /> > prop: children > renders current selected value via function child',
  '<Combobox.Value /> > prop: children > renders function child with complex objects',
  '<Combobox.Value /> > prop: children > renders function child with null when no value selected',
  '<Combobox.Value /> > prop: placeholder > children function takes precedence over placeholder',
  '<Select.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Select.Root /> > does not update field state when autofill is canceled',
  '<Select.Root /> > exposes the orientation attribute rendered by Separator',
  '<Select.Root /> > hidden input type > is a text input inside Field.Root',
  '<Select.Root /> > hidden input type > is a text input when autoComplete is set',
  '<Select.Root /> > hidden input type > is a text input when name is set',
  '<Select.Root /> > hidden input type > is a text input when required is set',
  '<Select.Root /> > ignores browser autofill in multiple mode',
  '<Select.Root /> > ignores hidden-input autofill when disabled inside Field',
  '<Select.Root /> > ignores hidden-input autofill when disabled outside Field',
  '<Select.Root /> > ignores hidden-input autofill when readOnly inside Field',
  '<Select.Root /> > ignores hidden-input autofill when readOnly outside Field',
  '<Select.Root /> > leaves the value untouched when autofill matches no item',
  '<Select.Root /> > marks the field dirty and validates after successful autofill',
  '<Select.Root /> > matches browser autofill against an item rendered label for primitive values regardless of case',
  '<Select.Root /> > matches browser autofill by serialized value before an earlier rendered label',
  '<Select.Root /> > matches browser autofill when an earlier item has no rendered label',
  '<Select.Root /> > prop: actionsRef > clears scroll arrow visibility when manually unmounted (strict: false)',
  '<Select.Root /> > prop: actionsRef > clears scroll arrow visibility when manually unmounted (strict: true)',
  '<Select.Root /> > prop: id > does not set a hidden input id when name is provided',
  '<Select.Root /> > prop: itemToStringValue > uses itemToStringValue for form submission',
  '<Select.Root /> > prop: multiple > does not mark the hidden input as required when selection exists',
  '<Select.Root /> > prop: multiple > keeps the hidden input required when no selection exists',
  '<Select.Root /> > redirects focus to the trigger when the hidden input is focused',
  '<Select.Root /> > resets selected index when value is set to null without a null item',
  '<Select.Root /> > scroll arrows > normalizes overlapping fractional scroll ranges when toggling scroll arrow visibility',
  '<Select.Root /> > should handle browser autofill',
  '<Select.Root /> > should handle browser autofill with object values',
  '<Select.Root /> > should handle browser autofill with object values when autofill uses the label',
  '<Select.Root /> > should pass autoComplete to the hidden input',
  '<Select.Root /> > with Field.Root parent > should receive name prop from Field.Root',
  '<Select.Value /> > changes text when the value changes',
  '<Select.Value /> > prop: children (takes precedence over items) > uses children function over items array',
  '<Select.Value /> > prop: children > accepts a function with a value parameter',
  '<Select.Value /> > prop: itemToStringLabel > falls back to label/value properties when functions are not provided',
  '<Select.Value /> > prop: multiple > children function receives array of values in multiple mode',
  '<Select.Value /> > prop: placeholder > children function takes precedence over placeholder',
  'Combobox.createItems > collection > treats undefined data as the absence of items rather than as an empty list',
  'Combobox.createItems > grouped items > applies the limit across groups and drops the emptied ones',
  'Combobox.createItems > grouped items > filters items by their derived labels and drops empty groups',
  'Combobox.createItems > grouped items > only applies accessors to group items',
  'Combobox.createItems > grouped items > passes leaf source items to a custom root filter',
  'Combobox.createItems > grouped items > projects externally filtered grouped source items into the derived value domain',
  'Combobox.createItems > grouped items > resets an emptied external result when reopening a grouped selection',
  'Combobox.createItems > grouped items > resets an initially empty external result when opening a grouped selection',
  'Combobox.createItems > grouped items > uses the derived value for selection and resolves the label while closed',
  'Combobox.createItems > integration > degrades the label of an externally filtered item after its window is gone',
  'Combobox.createItems > integration > does not stringify null when no value is selected',
  'Combobox.createItems > integration > does not treat source value fields as derived selections',
  'Combobox.createItems > integration > falls back to the raw selected ID when API results are cleared',
  'Combobox.createItems > integration > filters items by their derived labels',
  'Combobox.createItems > integration > highlights an initially selected derived value on mount when inline',
  'Combobox.createItems > integration > highlights an initially selected derived value when opened',
  'Combobox.createItems > integration > keeps an external result visible when the selected item is absent from known data',
  'Combobox.createItems > integration > keeps filtering on the collection label when itemToStringLabel is provided',
  'Combobox.createItems > integration > keeps nullish entries out of the accessors and out of filtered results',
  'Combobox.createItems > integration > keeps separately fetched selected metadata outside paginated search results',
  'Combobox.createItems > integration > labels a derived selection when useFilter receives its value',
  'Combobox.createItems > integration > lets a custom root filter match source fields that are neither the value nor the label',
  'Combobox.createItems > integration > matches browser autofill against a derived label',
  'Combobox.createItems > integration > matches browser autofill against the serialized derived value',
  'Combobox.createItems > integration > opens a reordered external list at the selected value in rendered-list coordinates',
  'Combobox.createItems > integration > passes source items to a custom root filter',
  'Combobox.createItems > integration > passes the derived value to the Combobox.Value render prop',
  'Combobox.createItems > integration > projects externally filtered source items into the derived value domain',
  'Combobox.createItems > integration > renders an empty list while the data is undefined and fills in once it loads',
  'Combobox.createItems > integration > resolves Bigint as a primitive selection',
  'Combobox.createItems > integration > resolves Empty string as a primitive selection',
  'Combobox.createItems > integration > resolves False as a primitive selection',
  'Combobox.createItems > integration > resolves Zero as a primitive selection',
  'Combobox.createItems > integration > resolves a value that only a custom comparer matches from the collection',
  'Combobox.createItems > integration > resolves virtualized collection items to their derived value',
  'Combobox.createItems > integration > selects the derived value with the keyboard',
  'Combobox.createItems > integration > serializes a derived value in single mode',
  'Combobox.createItems > integration > serializes derived values in multiple mode',
  'Combobox.createItems > integration > serializes the derived value with itemToStringValue',
  'Combobox.createItems > integration > stops filtering when the limit is reached',
  'Combobox.createItems > integration > supports rich API-loaded items with primitive ID values end to end',
  'Combobox.createItems > integration > toggles derived values in multiple mode',
  'Combobox.createItems > integration > treats a non-array items field as item data rather than as a group',
  'Combobox.createItems > integration > updates a selected label when a stable accessor returns a new result',
  'Combobox.createItems > integration > uses the custom comparer to label a value from the externally filtered window',
  'Combobox.createItems > integration > uses the derived value for selection and resolves the label while closed',
  'Combobox.createItems > integration > uses the root locale for filtering',
  'Combobox.createItems > lazy normalization > only projects the leaf items of the data',
]

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): the tests expect no element, or an exit animation that ends in its removal. */
const absentPartKeepsElement = [
  '<Autocomplete.Root /> > Form > clears external errors on change',
  '<Autocomplete.Root /> > Form > triggers native validation when required and empty',
  '<Combobox.Clear /> > clears after pointer interaction marks keyboard navigation inactive',
  '<Combobox.Clear /> > click clears selected value and focuses input',
  '<Combobox.Clear /> > does not render without a value by default',
  '<Combobox.Empty /> > does not render when the search query matches an item',
  '<Combobox.Empty /> > does not render when there are items',
  '<Combobox.ItemIndicator /> > mounts only while selected when keepMounted is false',
  '<Combobox.Root /> > Form > clears external errors on change',
  '<Combobox.Root /> > Form > triggers native HTML validation on submit',
  '<Combobox.Root /> > Popup conformance > prop: onOpenChangeComplete without animations > is called on open in the commit that mounts the popup',
  '<Combobox.Root /> > input inside popup composition > selects with the keyboard, restores focus, and resets the query on reopen',
  '<Combobox.Root /> > keyboard interaction > opens, navigates with ArrowDown, and Enter selects',
  '<Combobox.Root /> > prop: filter > uses custom filter to narrow results',
  '<Combobox.Root /> > selection behavior > single > fires onOpenChange once with reason item-press on Enter selection',
  '<Combobox.Root /> > selection behavior > single > should show all items when query is empty with enhanced filter',
  '<Listbox /> > Field integration > reports a required Field without a value as invalid on submit and clears it once chosen',
  '<Listbox /> > empty state > follows the items as they come and go',
  '<Listbox /> > empty state > renders neither the attribute nor Listbox.Empty when there are items',
  '<Listbox /> > structure and ARIA > renders the item indicator only for selected items unless keepMounted',
  '<Select.ItemIndicator /> > mounts only while selected when keepMounted is false',
  '<Select.Root /> > Form > clears external errors on change',
  '<Select.Root /> > Form > revalidates immediately after form submission errors',
  '<Select.Root /> > Form > triggers native HTML validation on submit',
  '<Select.Root /> > conformance > Popup conformance > prop: onOpenChangeComplete without animations > is called on open in the commit that mounts the popup',
]

/** A Select, a Combobox and a Listbox have no hidden input in the document: their root is a form-associated element whose value reaches the form through `ElementInternals` (`noHiddenInput`). The tests that query the hidden inputs, their `type`, `name` or size, or the entries of a multiple value, have none to find. */
const noHiddenInput = [
  '<Combobox.Root /> > Form > serialization for object values > falls back to itemToStringValue when object lacks value',
  '<Combobox.Root /> > Form > serialization for object values > serializes multiple {value,label} objects into multiple hidden inputs',
  '<Combobox.Root /> > hidden input type > is hidden when the control takes no part in a form',
  '<Combobox.Root /> > ignores hidden-input autofill when disabled inside Field',
  '<Combobox.Root /> > ignores hidden-input autofill when disabled outside Field',
  '<Combobox.Root /> > ignores hidden-input autofill when readOnly inside Field',
  '<Combobox.Root /> > ignores hidden-input autofill when readOnly outside Field',
  '<Select.Root /> > hidden input type > is hidden when the control takes no part in a form',
  '<Select.Root /> > prop: id > sets a hidden input id when name is not provided',
  '<Select.Root /> > prop: itemToStringValue > does not invoke itemToStringValue with the value array in multiple mode',
  '<Select.Root /> > prop: itemToStringValue > uses itemToStringValue for multiple selection form submission',
  '<Select.Root /> > prop: multiple > should serialize empty array as empty string in multiple mode',
  '<Select.Root /> > prop: multiple > should serialize multiple values correctly for form submission',
]

/** A custom element is `display: inline` until the author's stylesheet says otherwise, so a part the test does not style has no box to scroll or measure (`inlineByDefault`). */
const inlineByDefault = [
  '<Select.Root /> > conformance > Popup list conformance > keyboard > prevents the default scrolling of navigation keys',
]

/** Behaviour the elements do not match yet: each title is the symptom the run measured (a missing attribute, a callback that did not run, a focus that did not move). */
const notYetMatched = [
  // AssertionError: expected <hamur-autocomplete …(2)>…(2)</hamur-autocomplete> to be <div data-testid="container"
  '<Autocomplete /> with an inline list > renders the list in place, out of the top layer, and filters it',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Autocomplete.Item /> > prop: onClick > calls onClick when selected with Enter key (via root interaction)',
  // Error: expect(element).toHaveTextContent() |  | Expected element to have text content: |   al | Received:
  '<Autocomplete.Root /> > input inside popup composition > preserves the typed value when the popup is dismissed with Escape',
  // AssertionError: expected 'banana' to be 'ba' // Object.is equality
  '<Autocomplete.Root /> > prop: mode > mode="both": external controlled updates replace the temporary inline value',
  // AssertionError: expected <hamur-combobox …(2)>…(2)</hamur-combobox> to be <div data-testid="container">…(1)</d
  '<Combobox /> with an inline list > renders the list in place, out of the top layer, and filters it',
  // AssertionError: expected <hamur-combobox-arrow …(7)></hamur-combobox-arrow> to be an instance of HTMLDivElemen
  '<Combobox.Arrow /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-backdrop …(4)></hamur-combobox-backdrop> to be an instance of HTMLDiv
  '<Combobox.Backdrop /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-chip …(2)></hamur-combobox-chip> to be an instance of HTMLDivElement
  '<Combobox.Chip /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).not.toHaveFocus() |  | Received element is focused: |   <hamur-combobox-chip |   aria-d
  '<Combobox.Chip /> > prop: disabled > should prevent focus when disabled',
  // AssertionError: expected 1 to be +0 // Object.is equality
  '<Combobox.ChipRemove /> > interaction behavior > should prevent event propagation',
  // AssertionError: expected <hamur-combobox-chips data-slot="combobox-chips"></hamur-combobox-chips> to be an ins
  '<Combobox.Chips /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).toHaveClass("visible") |  | Expected the element to have class: |   visible | Received:
  '<Combobox.Clear /> > clears selection without closing and restores popup input focus',
  // AssertionError: expected <hamur-combobox-empty …(4)></hamur-combobox-empty> to be an instance of HTMLDivElemen
  '<Combobox.Empty /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).toHaveTextContent() |  | Checking with empty string will always match, use .toBeEmptyDO
  '<Combobox.Empty /> > a11y > updates the live region immediately when the empty content appears after mount',
  // AssertionError: expected <hamur-combobox-group …(2)></hamur-combobox-group> to be an instance of HTMLDivElemen
  '<Combobox.Group /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-group-label …(3)></hamur-combobox-group-label> to be an instance of H
  '<Combobox.GroupLabel /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).not.toHaveAttribute("aria-hidden") // element.hasAttribute("aria-hidden") |  | Expected
  '<Combobox.GroupLabel /> > a11y attributes > allows overriding aria-hidden',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "new-label") // element.getAttribute("aria-labelledb
  '<Combobox.GroupLabel /> > a11y attributes > does not let an older label cleanup clear a newer label',
  // AssertionError: expected <hamur-combobox-icon …(3)></hamur-combobox-icon> to be an instance of HTMLSpanElement
  '<Combobox.Icon /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times |  | Received: |
  '<Combobox.Input /> > interaction behavior > clears a closed multiple value on Escape and stops propagation',
  // AssertionError: expected <hamur-combobox-input-group …(2)></hamur-combobox-input-group> to be an instance of H
  '<Combobox.InputGroup /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-item …(6)></hamur-combobox-item> to be an instance of HTMLDivElement
  '<Combobox.Item /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times |  | Received: |
  '<Combobox.Item /> > inherits the disabled state from the root',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Combobox.Item /> > prop: onClick > calls onClick when selected with Enter key (via root interaction)',
  // AssertionError: expected <hamur-combobox-item-indicator …(5)></hamur-combobox-item-indicator> to be an instanc
  '<Combobox.ItemIndicator /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).toHaveAttribute("data-selected") // element.hasAttribute("data-selected") |  | Expected
  '<Combobox.ItemIndicator /> > preserves the kept-mounted element across selection changes',
  // Error: expect(element).toHaveAttribute("data-selected") // element.hasAttribute("data-selected") |  | Expected
  '<Combobox.ItemIndicator /> > updates a mounted indicator when its item becomes unselected',
  // AssertionError: expected <hamur-combobox-label …(2)></hamur-combobox-label> to be an instance of HTMLDivElemen
  '<Combobox.Label /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected "Mock" to be called with arguments: [ StringContaining{…} ] |  | Number of calls: 0 |
  '<Combobox.Label /> > warns without relying on React.captureOwnerStack when labeling an external input',
  // AssertionError: expected <hamur-combobox-list …(5)></hamur-combobox-list> to be an instance of HTMLDivElement
  '<Combobox.List /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-popup …(9)></hamur-combobox-popup> to be an instance of HTMLDivElemen
  '<Combobox.Popup /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-portal …(3)></hamur-combobox-portal> to be an instance of HTMLDivElem
  '<Combobox.Portal /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-combobox-positioner …(7)></hamur-combobox-positioner> to be an instance of HTM
  '<Combobox.Positioner /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Combobox.Root /> > Field > Combobox.Label does not label Combobox.Input and warns when input is the form control',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "base-ui-w387") // element.getAttribute("aria-labell
  '<Combobox.Root /> > Field > Field.Label links to Combobox.Trigger when input is inside popup and trigger has an explicit id',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "second-label") // element.getAttribute("aria-labell
  '<Combobox.Root /> > Field > updates Combobox.Label linkage when root id changes',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Combobox.Root /> > Field > validates when the popup is blurred',
  // Error: expect(element).toHaveAttribute("id", "TestId") // element.getAttribute("id") === "TestId" |  | Expecte
  '<Combobox.Root /> > Popup conformance > ARIA attributes > allows a custom `id` prop',
  // Error: expect(element).toHaveAttribute("aria-expanded", "true") // element.getAttribute("aria-expanded") === "
  '<Combobox.Root /> > Popup list conformance > dismissal > closes only itself on Escape inside a dialog',
  // AssertionError: expected 'base-ui-base-ui-w-k313-popup' to be 'custom-popup-id' // Object.is equality
  '<Combobox.Root /> > aria attributes > points aria-controls at a custom popup id on the trigger',
  // Error: Found a label with the text of: Fruit, however no form control was found associated to that label. Make
  '<Combobox.Root /> > dialog pattern > does not let pending dialog initial focus steal focus from an async-enabled combobox',
  // Error: expect(element).toHaveValue(Apple) |  | Expected the element to have value: |   Apple | Received:
  '<Combobox.Root /> > input value synchronization > restores the selected label after a one-step clear and items reload',
  // Error: expect(element).toHaveValue(cherry) |  | Expected the element to have value: |   cherry | Received:
  '<Combobox.Root /> > keyboard interaction > Enter selects with manual indices provided to items',
  // Error: expect(element).toHaveValue(apple) |  | Expected the element to have value: |   apple | Received:
  '<Combobox.Root /> > keyboard interaction > clicking on "listbox" keeps the focus on the input',
  // AssertionError: expected 1 to be +0 // Object.is equality
  '<Combobox.Root /> > keyboard interaction > does not bubble Escape key when Empty component is present',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Combobox.Root /> > prop: autoHighlight > fires a single clearing highlight on Enter selection',
  // AssertionError: expected undefined to be 'banana' // Object.is equality
  '<Combobox.Root /> > prop: autoHighlight > highlights the first matching item after typing (multiple mode)',
  // AssertionError: expected "vi.fn()" to be called at least once
  '<Combobox.Root /> > prop: filteredItems > does not re-render the list while typing when the external result is unchanged',
  // Error: expect(element).toHaveAttribute("id", "test-id") // element.getAttribute("id") === "test-id" |  | Expec
  '<Combobox.Root /> > prop: id > sets the id on the trigger when the input is inside the popup',
  // Error: expect(element).toHaveValue() |  | Expected the element to have value: |  | Received:
  '<Combobox.Root /> > prop: multiple > keeps the popup input focused through keyboard selection and restores the last selection',
  // AssertionError: expected <hamur-combobox-status …(4)></hamur-combobox-status> to be an instance of HTMLDivElem
  '<Combobox.Status /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected '' to be 'Searching…' // Object.is equality
  '<Combobox.Status /> > a11y > restores the marker before unmounting during the reset delay',
  // AssertionError: expected last "vi.fn()" call to have been called with [ 'apple' ]
  '<Listbox /> > highlight > reports the focused item with onHighlightChange and null when focus leaves',
  // AssertionError: expected [ 'banana' ] to deeply equal [ 'apple', 'banana', 'cherry', 'date' ]
  '<Listbox /> > prop: multiple > selects every enabled item with Control+A',
  // AssertionError: expected [ 'banana' ] to deeply equal [ 'apple', 'banana', 'cherry', 'date' ]
  '<Listbox /> > prop: multiple > selects every enabled item with Meta+A',
  // AssertionError: expected [ 'banana' ] to deeply equal [ 'apple' ]
  '<Listbox /> > prop: value / defaultValue > keeps a controlled value until the prop changes',
  // AssertionError: expected <hamur-select-arrow …(8)></hamur-select-arrow> to be an instance of HTMLDivElement
  '<Select.Arrow /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-backdrop …(4)></hamur-select-backdrop> to be an instance of HTMLDivElem
  '<Select.Backdrop /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-group …(2)></hamur-select-group> to be an instance of HTMLDivElement
  '<Select.Group /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-group-label …(3)></hamur-select-group-label> to be an instance of HTMLD
  '<Select.GroupLabel /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).not.toHaveAttribute("aria-hidden") // element.hasAttribute("aria-hidden") |  | Expected
  '<Select.GroupLabel /> > allows overriding aria-hidden',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "new-label") // element.getAttribute("aria-labelledb
  '<Select.GroupLabel /> > does not let an older label cleanup clear a newer label',
  // AssertionError: expected <hamur-select-icon …(3)></hamur-select-icon> to be an instance of HTMLSpanElement
  '<Select.Icon /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-item …(4)></hamur-select-item> to be an instance of HTMLDivElement
  '<Select.Item /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times |  | Received: |
  '<Select.Item /> > inherits the disabled state from the root',
  // Error: expect(element).not.toBeVisible() |  | Received element is visible: |   <hamur-select-positioner |   da
  '<Select.Item /> > should select the item and close popup when clicked',
  // AssertionError: expected <hamur-select-item-indicator …(4)></hamur-select-item-indicator> to be an instance of
  '<Select.ItemIndicator /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).toHaveAttribute("data-selected") // element.hasAttribute("data-selected") |  | Expected
  '<Select.ItemIndicator /> > preserves the kept-mounted element across selection changes',
  // Error: expect(element).toHaveAttribute("data-selected") // element.hasAttribute("data-selected") |  | Expected
  '<Select.ItemIndicator /> > settles out of its transition state after the item is deselected',
  // AssertionError: expected <hamur-select-item-text data-slot="select-item-text"></hamur-select-item-text> to be
  '<Select.ItemText /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-label …(2)></hamur-select-label> to be an instance of HTMLDivElement
  '<Select.Label /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-list …(4)></hamur-select-list> to be an instance of HTMLDivElement
  '<Select.List /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-popup …(9)></hamur-select-popup> to be an instance of HTMLDivElement
  '<Select.Popup /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-portal …(3)></hamur-select-portal> to be an instance of HTMLDivElement
  '<Select.Portal /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-positioner …(6)></hamur-select-positioner> to be an instance of HTMLDiv
  '<Select.Positioner /> > Base UI component API > ref > attaches the ref',
  // Error: expect(element).toHaveAttribute("for", "base-ui-w260") // element.getAttribute("for") === "base-ui-w260
  '<Select.Root /> > Field > Field.Label links to trigger and focuses it',
  // Error: expect(element).toHaveAttribute("id", "x-id") // element.getAttribute("id") === "x-id" |  | Expected th
  '<Select.Root /> > Field > Field.Label links to trigger when trigger has an explicit id',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "base-ui-base-ui-w-k1050") // element.getAttribute("
  '<Select.Root /> > Field > Select.Label',
  // Error: expect(element).toHaveAttribute("aria-labelledby", "second-label") // element.getAttribute("aria-labell
  '<Select.Root /> > Field > updates Select.Label linkage when root id changes',
  // AssertionError: expected +0 to be 1 // Object.is equality
  '<Select.Root /> > Field > validates when the popup is blurred',
  // Error: expect(element).toHaveAttribute("id", "TestId") // element.getAttribute("id") === "TestId" |  | Expecte
  '<Select.Root /> > conformance > Popup conformance > ARIA attributes > allows a custom `id` prop',
  // Error: expect(element).toHaveAttribute("aria-expanded", "true") // element.getAttribute("aria-expanded") === "
  '<Select.Root /> > conformance > Popup list conformance > dismissal > closes only itself on Escape inside a dialog',
  // AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times |  | Received: |
  '<Select.Root /> > conformance > Popup list conformance > pointer > does not activate a disabled item',
  // Error: expect(element).toHaveFocus() |  | Expected element with focus: |   <hamur-select-item |   aria-selecte
  '<Select.Root /> > dynamic items > skips null items when navigating',
  // Error: expect(element).toHaveFocus() |  | Expected element with focus: |   <hamur-select-item |   aria-selecte
  '<Select.Root /> > prop: value > keeps a new controlled value and focus in multiple mode when the previous item is removed in the same update',
  // Error: expect(element).toHaveFocus() |  | Expected element with focus: |   <hamur-select-item |   aria-selecte
  '<Select.Root /> > prop: value > keeps a new controlled value and focus in single mode when the previous item is removed in the same update',
  // Error: expect(element).toHaveTextContent() |  | Expected element to have text content: |   a | Received:
  '<Select.Root /> > prop: value > should not update the internal value if the controlled value prop does not change',
  // Error: expect(element).toHaveAttribute("for", "test-id") // element.getAttribute("for") === "test-id" |  | Exp
  '<Select.Root /> > with Field.Root parent > applies the root id to the trigger',
  // AssertionError: expected <hamur-select-scroll-down-arrow …(7)></hamur-select-scroll-down-arrow> to be an insta
  '<Select.ScrollDownArrow /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-scroll-up-arrow …(7)></hamur-select-scroll-up-arrow> to be an instance
  '<Select.ScrollUpArrow /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected <hamur-select-value …(2)></hamur-select-value> to be an instance of HTMLSpanElement
  '<Select.Value /> > Base UI component API > ref > attaches the ref',
  // AssertionError: expected undefined to deeply equal []
  '<Select.Value /> > prop: multiple > defaults to empty array when no value is provided',
  // AssertionError: expected "vi.fn()" to be called at least once
  'combobox store synchronization > exposes real commands to a descendant ref callback on the first commit',
]

/** The test of another component renders a Select or a Combobox inside it: each symptom is the one the run measured. */
const inOtherComponents = [
  // the nested select popup is not found where the test looks for it (null)
  '<Dialog.Root /> > when using contained triggers > nested popups > should not dismiss the dialog when dismissing outside a nested select popup',
  '<Dialog.Root /> > when using detached triggers > nested popups > should not dismiss the dialog when dismissing outside a nested select popup',
  '<Dialog.Root /> > when using multiple detached triggers > nested popups > should not dismiss the dialog when dismissing outside a nested select popup',
  // a portaled popup has no height: the parts are inline (`inlineByDefault`)
  '<Drawer.Viewport /> > allows touch gestures on a portaled combobox popup without starting drawer swipe',
  // the label's `for` is not the select\'s id after a remount
  '<Field.Root /> > preserves label association without looping when a control is unmounted and remounted',
  // renders a control through `render`
  '<Field.Root /> > preserves a non-native label association when a control is unmounted and remounted',
  // the form values hold the web controls\' entries (a Select and a Combobox add theirs)
  '<Field.Root /> > prop: validate > receives all form values as the 2nd argument',
]

export const listDivergences: string[] = [
  ...inOtherComponents,
  ...noRender,
  ...partWaitsForRoot,
  ...reactOnly,
  ...noChildrenFunction,
  ...absentPartKeepsElement,
  ...noHiddenInput,
  ...inlineByDefault,
  ...notYetMatched,
]

/** Failures of a browser run only: the layout the tests measure, or a focus the browser decides. */
const browserOnly = [
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "alpha" |  |  [noChildrenFunction]
  '<Autocomplete.Root /> > prop: submitOnItemClick > when true, clicking with pointer submits an associated external form when `form` is provided',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Autocomplete.Root /> > scroll reset on input value change > mode="both": inline navigation does not reset the scroll to the top',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Autocomplete.Root /> > scroll reset on input value change > resets the list scroll position to the top when typing',
  // AssertionError: expected <button …(3)></button> to be null // Object.is equality [absentPartKeepsElement]
  '<Combobox.Clear /> > animations > triggers enter animation via data-starting-style when becoming visible',
  // AssertionError: expected '' to be 'translate(62px, 36px)' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: alignOffset > offsets the positioner when a function is specified',
  // AssertionError: expected '' to be 'translate(17px, 36px)' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: alignOffset > offsets the positioner when a number is specified',
  // AssertionError: expected 'start' to be 'end' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: alignOffset > reads the latest align after a flip inside the function',
  // AssertionError: expected 'left' to be 'right' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: alignOffset > reads the latest side after a flip inside the function',
  // AssertionError: expected 'inline-start' to be 'inline-end' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: alignOffset > reads the logical side after a flip inside the function',
  // AssertionError: expected 'bottom' to match /^right$/ [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: collisionAvoidance > uses the prop over the default',
  // AssertionError: expected '' to be 'translate(10px, 160px)' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: sideOffset > offsets the positioner when a function is specified',
  // AssertionError: expected '' to be 'translate(10px, 43px)' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: sideOffset > offsets the positioner when a number is specified',
  // AssertionError: expected 'start' to be 'end' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: sideOffset > reads the latest align after a flip inside the function',
  // AssertionError: expected 'left' to be 'right' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: sideOffset > reads the latest side after a flip inside the function',
  // AssertionError: expected 'inline-start' to be 'inline-end' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > prop: sideOffset > reads the logical side after a flip inside the function',
  // AssertionError: expected 826 to be 12 // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > rests exactly at collisionPadding from the colliding edge',
  // AssertionError: expected 'translate(16px, 36px)' to be 'translate(10px, 36px)' // Object.is equality [noRender]
  '<Combobox.Positioner /> > Positioner conformance > uses transform positioning without Viewport',
  // AssertionError: expected 176.609375 to be close to 240, received difference is 63.390625, but expected 0.5 [inlineByDefault]
  '<Combobox.Positioner /> > default anchor > uses the input group when present',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > dismissal > closes on a real outside click that reaches the page underneath',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > keyboard > scrolls the highlighted item into view in both directions, only as far as needed',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > opening > reveals and highlights the selected item when opening',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > opening > scrolls the last item into view when opening with ArrowUp',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > pointer > does not scroll the list when hovering a partially visible item at either edge',
  // Error: Unable to find role="option" |  | Ignored nodes: comments, script, style | <body> |    [noChildrenFunction]
  '<Combobox.Root /> > Popup list conformance > pointer > keeps the keyboard highlight while the list scrolls under a resting pointer',
  // TypeError: Cannot read properties of null (reading 'setCustomValidity') [noHiddenInput]
  '<Combobox.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  // TypeError: Cannot read properties of null (reading 'focus') [noHiddenInput]
  '<Combobox.Root /> > hidden input type > stays focusable through inputRef',
  // Error: Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>. [reactOnly]
  '<Combobox.Root /> > input inside popup composition > clears a single-select query and restores the selection when reopening during the close animation',
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" |  | Here are the acce [noChildrenFunction]
  '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when a controlled close is interrupted',
  // TestingLibraryElementError: Unable to find an element with the text: apple. This could be because the text is  [noChildrenFunction]
  '<Combobox.Root /> > prop: multiple > clears the deferred popup input when reopening during close animation',
  // TestingLibraryElementError: Unable to find an element with the text: apple. This could be because the text is  [noChildrenFunction]
  '<Combobox.Root /> > prop: multiple > keeps filtered popup content stable when input changes during the close animation',
  // TestingLibraryElementError: Unable to find an element with the text: apple. This could be because the text is  [noChildrenFunction]
  '<Combobox.Root /> > prop: multiple > keeps filtered popup content stable while closing with input inside popup',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > prop: multiple > releases the frozen query when reopening during the close animation with the input outside the popup',
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "Apple" |  |  [noChildrenFunction]
  '<Combobox.Root /> > prop: open > keeps filtered content stable when a controlled close is deferred',
  // AssertionError: expected [] to have a length of 2 but got +0 [noHiddenInput]
  '<Combobox.Root /> > reopening during the close animation > keeps an input value set in the same batch as a controlled reopen (input inside popup)',
  // AssertionError: expected [] to have a length of 1 but got +0 [noHiddenInput]
  '<Combobox.Root /> > reopening during the close animation > keeps filtering when typing reopens the popup (input outside popup)',
  // AssertionError: expected [] to have a length of 2 but got +0 [noHiddenInput]
  '<Combobox.Root /> > reopening during the close animation > opens blank when the input only mirrors the selection (single, input inside popup)',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > reopening during the close animation > releases the frozen query when controlled open reopens the popup',
  // Error: Unable to find role="option" and name "apple" |  | Ignored nodes: comments, script, style | <body |   s [noChildrenFunction]
  '<Combobox.Root /> > reopening during the close animation > shows every item when a controlled reopen interrupts a canceled mirrored-selection clear',
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "apple" |  |  [noChildrenFunction]
  '<Combobox.Root /> > reopening during the close animation > shows every item when selection reopens the popup',
  // AssertionError: expected [] to have a length of 2 but got +0 [noHiddenInput]
  '<Combobox.Root /> > reopening during the close animation > unfreezes filtering when a controlled open ignores the close request (multiple, input outside popup)',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > resets manually filtered children without deferring the reset until hover',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > resets only the nearest scrollable wrapper when composed in a scrollable dialog',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > resets the list scroll position to the top when the query changes',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > resets the scroll container when filtering reorders retained items',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > resets the scroll position of a scrollable wrapper around the list',
  // AssertionError: expected 0 to be greater than 0 [inlineByDefault]
  '<Combobox.Root /> > scroll reset on input value change > skips clipping ancestors when finding the scroll container',
  // Error: Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>. [reactOnly]
  '<Combobox.Root /> > selection behavior > multiple > scrolls the first selected item into view when clearing (input inside popup)',
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "banana" |  | [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not apply the initial highlight when a selection resolves after blur (items prop)',
  // Error: Unable to find role="option" and name "b1" |  | Ignored nodes: comments, script, style | <body |   styl [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not highlight a non-selected item when an initial input value pre-filters the inline list (items prop)',
  // Error: Unable to find role="option" and name "apple" |  | Ignored nodes: comments, script, style | <body |   s [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not replace a pointer highlight when the initial selection resolves after mount (items prop)',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not restore the initial highlight after focus leaves an inline input (items prop)',
  // Error: Unable to find role="option" and name "apple" |  | Ignored nodes: comments, script, style | <body |   s [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not restore the initial highlight after pointer navigation is cleared (items prop)',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not snap the highlight to a stale index while filtering an inline list (items prop)',
  // TestingLibraryElementError: Unable to find an accessible element with the role "option" and name "blueberry" | [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > does not transfer a stale highlight when clearing an inline list without a selection (items prop)',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > highlights and scrolls the selected item into view on mount when inline (items prop)',
  // Error: Unable to find role="option" and name "date" |  | Ignored nodes: comments, script, style | <body |   st [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > highlights the first selected item on mount and keeps the highlight when toggling in a multiple inline list (items prop)',
  // Error: Unable to find role="option" and name "banana" |  | Ignored nodes: comments, script, style | <body |    [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > restores the highlight and scroll to the selected item when the query is cleared',
  // Error: expect(element).toHaveAttribute("data-highlighted") // element.hasAttribute("data-highlighted") |  | Ex [notYetMatched]
  '<Combobox.Root /> > selection behavior > single > restores the selected direct item after its registration index changes',
  // TypeError: Combobox.useFilteredItems is not a function [reactOnly]
  '<Combobox.Root /> > selection behavior > single > restores the selected item through an externally virtualized list',
  // Error: Unable to find role="option" and name "item-009" |  | Ignored nodes: comments, script, style | <body |  [noChildrenFunction]
  '<Combobox.Root /> > selection behavior > single > scrolls to programmatic highlights after the filtered list changes',
  // Error: Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>. [reactOnly]
  '<Combobox.Root /> > selection behavior > single > waits for a controlled query clear to commit before restoring the selection (items prop)',
  // AssertionError: expected 2 to be 1 // Object.is equality [notYetMatched]
  '<Combobox.Trigger /> > drag selection > commits a later drag-select onto an item whose earlier pointerdown never released',
  // AssertionError: expected '300px' to be '424.5px' // Object.is equality [inlineByDefault]
  '<Select.Popup /> > aligned popup scroll resizing > stops resizing once a max-height constrained popup is fully grown',
  // AssertionError: expected 39.609375 to be less than 1 [inlineByDefault]
  '<Select.Popup /> > aligns the selected item with the trigger inline end in rtl',
  // AssertionError: expected '240px' to be '226px' // Object.is equality [inlineByDefault]
  '<Select.Popup /> > keeps scrolling the aligned list at browser zoom after the popup fills the available height',
  // AssertionError: expected '' to be 'translate(62px, 36px)' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: alignOffset > offsets the positioner when a function is specified',
  // AssertionError: expected '' to be 'translate(17px, 36px)' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: alignOffset > offsets the positioner when a number is specified',
  // AssertionError: expected 'start' to be 'end' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: alignOffset > reads the latest align after a flip inside the function',
  // AssertionError: expected 'left' to be 'right' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: alignOffset > reads the latest side after a flip inside the function',
  // AssertionError: expected 'inline-start' to be 'inline-end' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: alignOffset > reads the logical side after a flip inside the function',
  // AssertionError: expected 'bottom' to match /^right$/ [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: collisionAvoidance > uses the prop over the default',
  // AssertionError: expected '' to be 'translate(10px, 160px)' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: sideOffset > offsets the positioner when a function is specified',
  // AssertionError: expected '' to be 'translate(10px, 43px)' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: sideOffset > offsets the positioner when a number is specified',
  // AssertionError: expected 'start' to be 'end' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: sideOffset > reads the latest align after a flip inside the function',
  // AssertionError: expected 'left' to be 'right' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: sideOffset > reads the latest side after a flip inside the function',
  // AssertionError: expected 'inline-start' to be 'inline-end' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > prop: sideOffset > reads the logical side after a flip inside the function',
  // AssertionError: expected 826 to be 12 // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > rests exactly at collisionPadding from the colliding edge',
  // AssertionError: expected 'translate(16px, 36px)' to be 'translate(10px, 36px)' // Object.is equality [noRender]
  '<Select.Positioner /> > Positioner conformance > uses transform positioning without Viewport',
  // AssertionError: expected '' not to be '' // Object.is equality [notYetMatched]
  '<Select.Positioner /> > kept-mounted positioner > does not retain stale coordinates while closed',
  // AssertionError: expected +0 to be 45 // Object.is equality [inlineByDefault]
  '<Select.Root /> > conformance > Popup list conformance > pointer > does not scroll the list when hovering a partially visible item at either edge',
  // TypeError: Cannot read properties of null (reading 'setCustomValidity') [noHiddenInput]
  '<Select.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  // TypeError: Cannot read properties of null (reading 'focus') [noHiddenInput]
  '<Select.Root /> > hidden input type > stays focusable through inputRef',
  // AssertionError: expected 72 to be greater than 72 [inlineByDefault]
  '<Select.Root /> > item-aligned popup interaction > keeps the highlighted item visible while keyboard navigation grows the popup',
  // AssertionError: expected <hamur-select-scroll-down-arrow …(4)></hamur-select-scroll-down-arrow> to be null //  [absentPartKeepsElement]
  '<Select.Root /> > scroll arrows > keeps a scroll arrow mounted while its exit animation runs',
  // Error: expect(element).toHaveFocus() |  | Expected element with focus: |   <button |   type="button" [notYetMatched]
  '<Select.Root /> > select inside popover > returns focus to the opener when a select is opened programmatically inside a popover',
]

export const listBrowserDivergences: string[] = [...browserOnly]

/** Failures of a jsdom run only. */
const jsdomOnly = [
  // Error: Base UI web: a custom element has no `render` prop. Put the native child inside the part, or list the t
  '<Combobox.Item /> > link handling > clicking a hash link inside an item does not select and closes popup (anchor with #hash)',
  // Error: Base UI web: a custom element has no `render` prop. Put the native child inside the part, or list the t
  '<Combobox.Item /> > link handling > clicking a link inside an item does not select or close (anchor with href)',
  // Error: Base UI web: a custom element has no `render` prop. Put the native child inside the part, or list the t
  '<Combobox.Item /> > link handling > clicking an anchor without href behaves like normal item (selects and closes)',
]

export const listJsdomDivergences: string[] = [...jsdomOnly]
