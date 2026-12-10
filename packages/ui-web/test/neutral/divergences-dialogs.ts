/**
 * The divergences of Dialog, AlertDialog, Drawer and Toast (BN-555, the second part), by the
 * reasons of `divergences.ts`. A name is a fragment of the full test name.
 */

/** A part has no `render` prop (`noRender` in `divergences.ts`): the tests that render a part through one, or through `render` on a trigger or close button. */
const noRender = [
  '<AlertDialog.Root /> > does not re-render inactive detached triggers when the popup opens and closes',
  '<Dialog.Close /> > prop: disabled > custom element',
  '<Dialog.Root /> > does not re-render inactive triggers > when the popup moves to another trigger',
  '<Dialog.Root /> > does not re-render inactive triggers > when the popup opens and closes',
  '<Dialog.Trigger /> > prop: disabled > custom element',
  '<Drawer.Root /> > does not re-render inactive detached triggers when the popup opens and closes',
  '<Drawer.SwipeArea /> > cancels an active opening gesture when the swipe area becomes disabled',
  '<Toast.Action /> > does not render a childless render prop when there is no action content',
  '<Toast.Action /> > renders content passed through the render prop',
  '<Toast.Action /> > renders the toast action content through a childless render prop',
  '<Toast.Arrow /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined using JSX',
  '<Toast.Arrow /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined with a function',
  '<Toast.Arrow /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the render element',
  '<Toast.Arrow /> > Base UI component API > prop: render > renders a customized root element with a function',
  '<Toast.Arrow /> > Base UI component API > prop: render > renders a customized root element with an element',
  '<Toast.Arrow /> > Base UI component API > prop: render > should merge the rendering element className with the custom component className',
  '<Toast.Arrow /> > Base UI component API > prop: render > should merge the rendering element ref with the custom component ref',
  '<Toast.Arrow /> > Base UI component API > prop: render > should merge the rendering element resolved className with the custom component className',
  '<Toast.Arrow /> > Base UI component API > prop: render > should pass the ref to the custom component',
  '<Toast.Positioner /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined using JSX',
  '<Toast.Positioner /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined with a function',
  '<Toast.Positioner /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the render element',
  '<Toast.Positioner /> > Base UI component API > prop: render > renders a customized root element with a function',
  '<Toast.Positioner /> > Base UI component API > prop: render > renders a customized root element with an element',
  '<Toast.Positioner /> > Base UI component API > prop: render > should merge the rendering element className with the custom component className',
  '<Toast.Positioner /> > Base UI component API > prop: render > should merge the rendering element ref with the custom component ref',
  '<Toast.Positioner /> > Base UI component API > prop: render > should merge the rendering element resolved className with the custom component className',
  '<Toast.Positioner /> > Base UI component API > prop: render > should pass the ref to the custom component',
  '<Toast.Root /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined using JSX',
  '<Toast.Root /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined with a function',
  '<Toast.Root /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the render element',
  '<Toast.Root /> > Base UI component API > prop: render > renders a customized root element with a function',
  '<Toast.Root /> > Base UI component API > prop: render > renders a customized root element with an element',
  '<Toast.Root /> > Base UI component API > prop: render > should merge the rendering element className with the custom component className',
  '<Toast.Root /> > Base UI component API > prop: render > should merge the rendering element ref with the custom component ref',
  '<Toast.Root /> > Base UI component API > prop: render > should merge the rendering element resolved className with the custom component className',
  '<Toast.Root /> > Base UI component API > prop: render > should pass the ref to the custom component',
]

/** The ref is the part's custom element, not an element of the slot's tag (`customElementRef`). */
const customElementRef = [
  '<Dialog.Backdrop /> > Base UI component API > ref > attaches the ref',
  '<Dialog.Description /> > Base UI component API > ref > attaches the ref',
  '<Dialog.Popup /> > Base UI component API > ref > attaches the ref',
  '<Dialog.Portal /> > Base UI component API > ref > attaches the ref',
  '<Dialog.Title /> > Base UI component API > ref > attaches the ref',
  '<Dialog.Viewport /> > Base UI component API > ref > attaches the ref',
  '<Drawer.Content /> > Base UI component API > ref > attaches the ref',
  '<Drawer.Popup /> > Base UI component API > ref > attaches the ref',
  '<Drawer.SwipeArea /> > Base UI component API > ref > attaches the ref',
  '<Drawer.Viewport /> > Base UI component API > ref > attaches the ref',
  '<Toast.Content /> > Base UI component API > ref > attaches the ref',
  '<Toast.Description /> > Base UI component API > ref > attaches the ref',
  '<Toast.Portal /> > Base UI component API > ref > attaches the ref',
  '<Toast.Positioner /> > Base UI component API > ref > attaches the ref',
  '<Toast.Root /> > Base UI component API > ref > attaches the ref',
  '<Toast.Title /> > Base UI component API > ref > attaches the ref',
  '<Toast.Viewport /> > Base UI component API > ref > attaches the ref',
]

/** A part outside its root waits for one instead of throwing (`partWaitsForRoot`). */
const partWaitsForRoot = [
  '<Dialog.Popup /> > throws a descriptive error when rendered outside <Dialog.Root>',
  '<Dialog.Portal /> > throws a descriptive error when a portaled part is rendered without <Dialog.Portal>',
  '<Dialog.Trigger /> > throws a descriptive error without a root or handle',
  '<Drawer.Popup /> > does not throw when a popup render function produces no element',
  '<Drawer.Provider /> > allows indent parts to render without a provider',
  '<Toast.Arrow /> > throws a descriptive error when rendered outside <Toast.Positioner>',
  '<Toast.Positioner /> > throws a descriptive error when rendered outside <Toast.Provider>',
  '<Toast.Viewport /> > throws a descriptive error when rendered outside <Toast.Provider>',
  'useToastLabelPart > <Toast.Description /> > throws a descriptive error when rendered outside <Toast.Root>',
  'useToastLabelPart > <Toast.Title /> > throws a descriptive error when rendered outside <Toast.Root>',
]

/** The test reads the dialog's, the drawer's or the toast provider's React context or store (`useDialogRootContext`, `DrawerRootContext`, `DialogStore`, `useToastProviderContext`, `toastRootStateAttributesMapping`), which an element has no counterpart for (`reactContext`): the parts read the root around them. */
const reactContext = [
  '<AlertDialog.Root /> > handle-backed roots > enforces alert dialog state for handle-backed roots',
  '<Dialog.Root /> > reports nested drawer counts before passive effects',
  '<Dialog.Root /> > when using contained triggers > prop: onOpenChange > does not emit internal openchange when an Escape close is canceled',
  '<Dialog.Root /> > when using contained triggers > prop: onOpenChange > emits a single internal openchange when closing on Escape',
  '<Dialog.Root /> > when using detached triggers > prop: onOpenChange > does not emit internal openchange when an Escape close is canceled',
  '<Dialog.Root /> > when using detached triggers > prop: onOpenChange > emits a single internal openchange when closing on Escape',
  '<Dialog.Root /> > when using multiple detached triggers > prop: onOpenChange > does not emit internal openchange when an Escape close is canceled',
  '<Dialog.Root /> > when using multiple detached triggers > prop: onOpenChange > emits a single internal openchange when closing on Escape',
  '<Drawer.Popup /> > keeps the last measured popup height while nested content stretches it',
  '<Drawer.Popup /> > reports nested presence and frontmost height before passive effects',
  '<Drawer.Root /> > honors canceled snap point changes and falls back from invalid uncontrolled values',
  '<Drawer.Root /> > normalizes invalid nested swipe progress without notifying for duplicate values',
  '<Drawer.Root /> > resets to the default snap point when provided',
  '<Drawer.SwipeArea /> > follows a swipe area id change',
  '<Drawer.SwipeArea /> > registers the swipe area once a generated id becomes available',
  '<Drawer.Viewport /> > clears kept-mounted swipe state before descendant layout effects on reopen',
  '<Drawer.Viewport /> > clears nested progress before descendant layout effects when the child closes',
  '<Toast.Provider /> > syncs a changed limit before descendant layout effects',
  '<Toast.Root /> > maps the active swipe direction to its data attribute',
  'Drawer snap point composition > produces no resolved snap point when the list is empty',
  'Drawer snap point composition > resolves a single snap point without a deduplication pass',
  'Drawer snap point composition > resolves supported units, filters invalid values, clamps heights, and keeps the last duplicate',
  'Drawer snap point composition > uses fractional and pixel snap points and resolves null or invalid active values as closed',
]

/** The adapter has no `renderToString` (`serverRendering`). */
const serverRendering = [
  '<Dialog.Root /> > handle-backed root ownership > hydrates a detached trigger from the stable fallback store',
  '<Dialog.Root /> > handle-backed root ownership > keeps the server snapshot stable when the root closes before a delayed trigger hydrates',
]

/** The test renders Menu, Select or Combobox, which wave 2's later batches add (`dependsOnLaterWave`). */
const dependsOnLaterWave = [
  '<Dialog.Popup /> > return focus when opened from a popup item > returns focus to the keepMounted menu that pressing did not … trigger',
  '<Dialog.Popup /> > return focus when opened from a popup item > returns focus to the keepMounted menu trigger',
  '<Dialog.Root /> > returns focus to the menu trigger when a detached dialog trigger unmounts',
  '<Dialog.Root /> > when using contained triggers > nested popups > should not close the parent menu when Escape is pressed in a nested dialog',
  '<Dialog.Root /> > when using contained triggers > nested popups > should not dismiss the dialog when dismissing outside a nested modal menu',
  '<Dialog.Root /> > when using detached triggers > nested popups > should not close the parent menu when Escape is pressed in a nested dialog',
  '<Dialog.Root /> > when using detached triggers > nested popups > should not dismiss the dialog when dismissing outside a nested modal menu',
  '<Dialog.Root /> > when using multiple detached triggers > nested popups > should not close the parent menu when Escape is pressed in a nested dialog',
  '<Dialog.Root /> > when using multiple detached triggers > nested popups > should not dismiss the dialog when dismissing outside a nested modal menu',
]

/** The test mounts a React tree with `createRoot`, or reads React's own timing: `React.lazy`, `React.Activity`, the commit that mounts a popup, the layout effects before the passive ones, StrictMode and the React 17 id fallback, a render that is abandoned (`reactOnly`). */
const reactOnly = [
  '<AlertDialog.Root /> > Popup conformance > prop: onOpenChangeComplete without animations > is called on open in the commit that mounts the popup',
  '<Dialog.Portal /> > Suspense integration > should not throw "Maximum update depth exceeded" when Suspense boundary is outside Portal',
  '<Dialog.Root /> > Popup conformance > prop: onOpenChangeComplete without animations > is called on open in the commit that mounts the popup',
  '<Dialog.Root /> > handle-backed root ownership > closes from a descendant layout effect on an initially open root',
  '<Dialog.Root /> > handle-backed root ownership > opens from a descendant layout effect on initial mount',
  '<Dialog.Root /> > handle-backed root ownership > opens with a payload from a descendant layout effect on initial mount',
  '<Drawer.Root /> > reports and unregisters a controlled drawer before passive effects',
  '<Drawer.Root /> > reports and unregisters a default-open drawer in Strict Mode before passive effects',
  '<Drawer.Root /> > reports and unregisters the React 17 id fallback before passive effects',
  '<Drawer.SwipeArea /> > suppresses a trusted release click that arrives without a preceding pointerdown',
  '<Drawer.Viewport /> > publishes resting snap progress before descendant layout effects',
  '<Toast.Provider /> > React.Activity > does not start the timer of a toast updated while hidden until it is revealed',
  '<Toast.Provider /> > React.Activity > pauses the auto-dismiss timer while hidden and resumes it with the remaining time once revealed',
  '<Toast.Provider /> > does not sync provider props from an abandoned render',
  '<Toast.Provider /> > syncs a changed timeout before descendant layout effects',
]

/** `fireEvent` returns a promise, which the test reads as the boolean of whether a default was prevented (`asyncFireEvent`). */
const asyncFireEvent = [
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > does not swipe or settle snap points while a marked cross-axis target handles the drag',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > does not swipe or settle snap points while a scrollable cross-axis target handles the drag',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > hands cross-axis drags in down drawers to elements with the value "x"',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > hands cross-axis drags in right drawers to elements with the value "y"',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > ignores down touch swipes from elements with the drawer axis value "y"',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > ignores right touch swipes from elements with the drawer axis value "x"',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > keeps an ancestor that ignores all directions in effect over a nested axis value',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > still swipes down drawers from elements with the cross-axis value "x"',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > still swipes right drawers from elements with the cross-axis value "y"',
]

/** The test imports `DrawerTriggerDataAttributes` and `DrawerCloseDataAttributes`, the tables of attribute names the five's entries export; the web entry has none (the attribute is written on the element). */
const noDataAttributeNames = [
  '<Drawer.Root /> > exposes the attributes rendered by borrowed trigger and close parts',
]

/** A root has no children function (`noChildrenFunction`): the detached-trigger conformance fixtures, the payload cases and the handle tests read `({ payload }) =>` or make a root whose content is one. */
const noChildrenFunction = [
  '<AlertDialog.Root /> > Dialog root shared behavior > imperative actions on the handle > opens with a payload set programmatically',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > allows controlling the open state and active trigger programmatically',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > keeps the trigger a controlled `triggerId` moved the popup to while it closes',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > marks the trigger matching a controlled `triggerId` as active',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > opens initially with the payload of a non-first `defaultTriggerId`',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > opens with any trigger on click and marks only that trigger as active',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reports no trigger for a close once the trigger the popup was opened from has unmounted',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reports the trigger the popup was opened from for an Escape close',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reuses the popup DOM nodes when switching triggers',
  '<AlertDialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > sets the payload of the active trigger and renders content based on it',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > imperative actions on the handle > opens by trigger id with its payload and closes',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > imperative actions on the handle > opens unassociated with a warning when opened with an unregistered trigger id',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > allows controlling the open state and active trigger programmatically',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > keeps the trigger a controlled `triggerId` moved the popup to while it closes',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > marks the trigger matching a controlled `triggerId` as active',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > opens initially with the payload of a non-first `defaultTriggerId`',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > opens with any trigger on click and marks only that trigger as active',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reports no trigger for a close once the trigger the popup was opened from has unmounted',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reports the trigger the popup was opened from for an Escape close',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reuses the popup DOM nodes when switching triggers',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > sets the payload of the active trigger and renders content based on it',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working during Fast Refresh-like handle recreat…',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when reparented during Fast Refresh-lik…',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when wrappers are added',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when wrappers are removed',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > root ownership > ignores imperative calls while no root is attached and follows the root across remounts',
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > root ownership > registers a detached trigger declared after the root',
  '<Dialog.Root /> > Dialog root shared behavior > imperative actions on the handle > opens with a payload set programmatically',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > allows controlling the open state and active trigger programmatically',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > keeps the trigger a controlled `triggerId` moved the popup to while it closes',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > marks the trigger matching a controlled `triggerId` as active',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > opens initially with the payload of a non-first `defaultTriggerId`',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > opens with any trigger on click and marks only that trigger as active',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reports no trigger for a close once the trigger the popup was opened from has unmounted',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reports the trigger the popup was opened from for an Escape close',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > reuses the popup DOM nodes when switching triggers',
  '<Dialog.Root /> > detached triggers conformance > contained triggers > multiple triggers > sets the payload of the active trigger and renders content based on it',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > imperative actions on the handle > opens by trigger id with its payload and closes',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > imperative actions on the handle > opens unassociated with a warning when opened with an unregistered trigger id',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > allows controlling the open state and active trigger programmatically',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > keeps the trigger a controlled `triggerId` moved the popup to while it closes',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > marks the trigger matching a controlled `triggerId` as active',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > opens initially with the payload of a non-first `defaultTriggerId`',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > opens with any trigger on click and marks only that trigger as active',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reports no trigger for a close once the trigger the popup was opened from has unmounted',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reports the trigger the popup was opened from for an Escape close',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > reuses the popup DOM nodes when switching triggers',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > multiple triggers > sets the payload of the active trigger and renders content based on it',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working during Fast Refresh-like handle recreat…',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when reparented during Fast Refresh-lik…',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when wrappers are added',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > reparenting > keeps a detached trigger working when wrappers are removed',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > root ownership > ignores imperative calls while no root is attached and follows the root across remounts',
  '<Dialog.Root /> > detached triggers conformance > detached triggers > root ownership > registers a detached trigger declared after the root',
  '<Dialog.Root /> > handle-backed root ownership > associates the requested trigger when opened by id in the same commit a root attaches',
  '<Dialog.Root /> > handle-backed root ownership > attaches a fresh root store when the handle prop changes to a previously dirtied handle',
  '<Dialog.Root /> > handle-backed root ownership > does not attach a replacement root store from an abandoned transition render',
  '<Dialog.Root /> > handle-backed root ownership > ignores openWithPayload() after the root unmounts and keeps the remounted root without payload',
  '<Dialog.Root /> > imperative actions on the handle > associates an imperative open-by-id with a persistent detached trigger after the root remounts',
  '<Dialog.Root /> > imperative actions on the handle > does not associate the only rendered trigger when opened with a payload',
  '<Dialog.Root /> > imperative actions on the handle > does not let a trigger that mounts while open replace the programmatic payload',
  '<Dialog.Root /> > imperative actions on the handle > keeps the programmatic payload when a controlled dialog declines a close request',
  '<Dialog.Root /> > multiple detached triggers > keeps the payload reactive',
  '<Dialog.Root /> > multiple detached triggers > resets stale payload when a handle-backed root remounts',
  '<Dialog.Root /> > multiple triggers within Root > keeps the payload reactive',
  '<Dialog.Root /> > opens a handle-backed dialog as topmost over a dialog that opened while it was closed',
  '<Dialog.Root /> > updates the parent nested state each time a handle-backed nested dialog opens and closes',
  '<Dialog.Root /> > when using multiple detached triggers > dismisses non-nested dialogs one by one',
  '<Dialog.Root /> > when using multiple detached triggers > does not dismiss previous modal dialog when clicking new modal dialog',
  '<Dialog.Root /> > when using multiple detached triggers > keeps accessible names and descriptions in sync when label parts change',
  '<Dialog.Root /> > when using multiple detached triggers > waits for the exit transition to finish before unmounting',
  '<Drawer.Root /> > attaches fresh root state when a handle-backed root remounts',
  '<Drawer.Root /> > supports detached triggers with handles',
  '<Drawer.Root /> > supports imperative actions with handles',
]

/** An absent part keeps its element, `hidden`, and a part with nothing to show is `hidden` too (`absentPartKeepsElement`): the tests expect no element at all. */
const absentPartKeepsElement = [
  '<Dialog.Backdrop /> > prop: forceRender > renders only the root backdrop by default',
  '<Dialog.Backdrop /> > prop: forceRender > renders only the root backdrop with multiple nesting levels',
  '<Dialog.Root /> > closes one sibling dialog per Escape press when several open together',
  '<Dialog.Root /> > closes the newest sibling dialog on Escape after an older one remounts its popup',
  '<Toast.Action /> > does not render if it has no children',
  'useToastLabelPart > <Toast.Description /> > clears aria-describedby from the root when the content is removed',
  'useToastLabelPart > <Toast.Description /> > does not render if it has no children',
  'useToastLabelPart > <Toast.Title /> > clears aria-labelledby from the root when the content is removed',
  'useToastLabelPart > <Toast.Title /> > does not render if it has no children',
]

/** The test reads the DOM synchronously after `clock.tick`, an awaited event or a handler (`synchronousRender`). The components the test renders (the toast list, a controlled dialog's host) render in a microtask after the state changes, a toast then starts its exit and leaves in more, and a root destroys its instance a microtask after it leaves the page. */
const synchronousRender = [
  '<Dialog.Popup /> > nested dialog count > increments for nested alert dialog and decrements on close (cross-type)',
  '<Dialog.Popup /> > nested dialog count > provides the number of open nested dialogs as a CSS variable',
  '<Dialog.Root /> > when using contained triggers > dismisses non-nested dialogs one by one',
  '<Dialog.Root /> > when using contained triggers > does not dismiss previous modal dialog when clicking new modal dialog',
  '<Dialog.Root /> > when using detached triggers > dismisses non-nested dialogs one by one',
  '<Dialog.Root /> > when using detached triggers > does not dismiss previous modal dialog when clicking new modal dialog',
  '<Drawer.Provider /> > ignores redundant registry updates without disturbing active state',
  '<Drawer.Provider /> > synchronizes and restores visual state on Drawer.Indent',
  '<Drawer.Root /> > CloseWatcher > destroys the watcher on unmount',
  '<Toast.Root /> > clears swipe state when re-adding a swipe-dismissed toast',
  '<Toast.Root /> > swipe behavior > allows swiping in multiple directions when specified',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped down with downward swipe direction',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped left with leftward swipe direction',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped right with rightward swipe direction',
  '<Toast.Viewport /> > rebinds owner-document listeners once across empty store cycles',
  '<Toast.Viewport /> > timers > collapses and resumes timers on a touch outside the viewport',
  '<Toast.Viewport /> > timers > keeps a toast added while the window is blurred paused until the window regains focus',
  '<Toast.Viewport /> > timers > keeps timers paused when the window blurs again before its focus settles',
  '<Toast.Viewport /> > timers > keeps timers paused while still focused after the other interaction ends',
  '<Toast.Viewport /> > timers > keeps timers paused while still hovering after the other interaction ends',
  '<Toast.Viewport /> > timers > restores focus and resumes timers on shift+Tab out of the focused viewport',
  '<Toast.Viewport /> > timers > resumes timers after tabbing past the last toast when the F6 origin was disabled',
  '<Toast.Viewport /> > timers > resumes timers when not hovering',
  '<Toast.Viewport /> > timers > resumes timers when the viewport is blurred',
  '<Toast.Viewport /> > timers > resumes timers when the window regains focus',
  '<Toast.Viewport /> > timers > runs new toast timers after onFocus closes the last toast',
  '<Toast.Viewport /> > timers > runs the timer of a toast added after the window regained focus while empty',
  '<Toast.Viewport /> > timers > runs timers when onFocus redirects focus outside the viewport',
  'useToast > close > closes all toasts',
  'useToast > in dialog > high priority toasts in dialogs have correct accessibility structure',
  'useToast > promise > accepts a function that returns full options for the success state',
  'useToast > promise > passes data when error is a function',
  'useToast > promise > passes data when success is a function',
  'useToast > promise > supports custom options',
]

/** The unstyled part elements are inline, so their `width`, `height` and `overflow` do not apply (`inlineByDefault`): measured, each of these passes in Chromium with `[data-slot] { display: block }`. */
const inlineByDefault = [
  '<Drawer /> in the top layer > in a browser > is not clipped by an ancestor with overflow hidden and a transform',
  '<Drawer.Root /> > advances a sequential snap point toward dismissal',
  '<Drawer.Root /> > advances on a short flick with a trailing stationary sample: false',
  '<Drawer.Root /> > advances on a short flick with a trailing stationary sample: true',
  '<Drawer.Root /> > advances to the next snap point on fast flicks when snapToSequentialPoints is enabled',
  '<Drawer.Root /> > chooses the nearest sequential snap point on a slow drag',
  '<Drawer.Root /> > keeps the current snap point after a sub-threshold drag',
  '<Drawer.Root /> > keeps the drawer open on low-velocity swipes near a snap point',
  '<Drawer.Root /> > stays on the current snap point after repeated stationary samples',
  '<Drawer.Root /> > uses a size-based swipe threshold',
  '<Drawer.SwipeArea /> > keeps the swipe-area movement on the popup when re-grabbed during close',
  '<Drawer.VirtualKeyboardProvider /> > adds scroll slack to a light-DOM scroller for an input inside a shadow root',
  '<Drawer.VirtualKeyboardProvider /> > alignment on Android > aligns the top of a textarea taller tha…',
  '<Drawer.VirtualKeyboardProvider /> > alignment on Android > reveals a covered field by the minimum …',
  '<Drawer.VirtualKeyboardProvider /> > alignment on Android > reveals a covered field when the keyboa…',
  '<Drawer.VirtualKeyboardProvider /> > alignment on Android > reveals a covered tall textarea without…',
  '<Drawer.VirtualKeyboardProvider /> > centers a field focused without a tap inside the scrollable body',
  '<Drawer.VirtualKeyboardProvider /> > compensates for keyboard overlap without adding extra spacing and centers the focused input',
  '<Drawer.VirtualKeyboardProvider /> > defers the alignment scroll until the destination stops moving',
  '<Drawer.VirtualKeyboardProvider /> > does not restart a progressing or settled reduced-motion alignment scroll',
  '<Drawer.VirtualKeyboardProvider /> > layout viewport resized for the keyboard (Chrome on iOS) > aligns the focused field once the layout viewport has shrunk to the visual viewport',
  '<Drawer.VirtualKeyboardProvider /> > layout viewport resized for the keyboard (Chrome on iOS) > clears the keyboard inset and slack once the layout viewport catches up with the visual viewport',
  '<Drawer.VirtualKeyboardProvider /> > realigns a tapped field in the scrollable body when the keyboard is already open for a field outside it',
  '<Drawer.VirtualKeyboardProvider /> > releases keyboard inset and scroll slack after focus leaves the field (pointerdown: false)',
  '<Drawer.VirtualKeyboardProvider /> > releases keyboard inset and scroll slack after focus leaves the field (pointerdown: true)',
  '<Toast.Root /> > registers an active toast after its root remounts',
]

/** The test relies on React's portals (`reactPortal`): an event inside a portal bubbles to the components around it, or a part is rendered through `ReactDOM.createPortal`; the `closed shadow root` cases click through a helper that calls `ReactDOM.flushSync` from a listener on the shadow root, which throws without React's internals (19 unhandled errors in a Chromium run, whether the case passes or not). */
const reactPortal = [
  '<Dialog.Root /> > closed shadow root > nested alert dialog > keeps the parent open on close (outer: shadow root, nested: body)',
  '<Dialog.Root /> > closed shadow root > nested alert dialog > keeps the parent open on close (outer: shadow root, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested alert dialog > keeps the parent open on close (outer: shadow root, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > nested alert dialog > keeps the parent open on close (outer: undefined, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested alert dialog > keeps the parent open on close (outer: undefined, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > nested modal dialog > keeps the parent open on close (outer: shadow root, nested: body)',
  '<Dialog.Root /> > closed shadow root > nested modal dialog > keeps the parent open on close (outer: shadow root, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested modal dialog > keeps the parent open on close (outer: shadow root, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > nested modal dialog > keeps the parent open on close (outer: undefined, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested modal dialog > keeps the parent open on close (outer: undefined, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > nested non-modal dialog > keeps the parent open on close (outer: shadow root, nested: body)',
  '<Dialog.Root /> > closed shadow root > nested non-modal dialog > keeps the parent open on close (outer: shadow root, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested non-modal dialog > keeps the parent open on close (outer: shadow root, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > nested non-modal dialog > keeps the parent open on close (outer: undefined, nested: shadow root)',
  '<Dialog.Root /> > closed shadow root > nested non-modal dialog > keeps the parent open on close (outer: undefined, nested: undefined)',
  '<Dialog.Root /> > closed shadow root > still dismisses on a press outside the popup',
  '<Drawer.Popup /> > stops composite navigation keys from escaping the popup',
  '<Drawer.Viewport /> > does not prevent native touch scrolling in portaled descendants',
  '<Toast.Root /> > ignores Escape when focus is in portaled content',
]

/** A web part's generated id is its root's id and its slot's (`<root>-title`) or its element's key, so a part that mounts again has the id it had, and a swipe area has its id from the start; the tests expect a new id per mount, or none until one is generated. */
const generatedIds = [
  '<Dialog.Root /> > when using contained triggers > keeps accessible names and descriptions in sync when label parts change',
  '<Dialog.Root /> > when using detached triggers > keeps accessible names and descriptions in sync when label parts change',
  '<Drawer.SwipeArea /> > works before a generated swipe area id is available',
]

/** Not matched yet, each under the behaviour that differs. */
const notYetMatched = [
  // The element that had the focus loses it when a Backdrop is added after the Popup opened.
  '<AlertDialog /> in the top layer > in a browser > shows the Popup again above a Backdrop that binds after it, the focus kept',
  // A handle opened from a layout effect before the new root's triggers register: the elements register in a microtask, after the effect.
  '<AlertDialog.Root /> > detached triggers conformance > detached triggers > root ownership > resolves a trigger still registered to the previous root during a transient overlap',
  // The element that had the focus loses it when a Backdrop is added after the Popup opened.
  '<Dialog /> in the top layer > in a browser > shows the Popup again above a Backdrop that binds after it, the focus kept',
  // A handle opened from a layout effect before the new root's triggers register: the elements register in a microtask, after the effect.
  '<Dialog.Root /> > detached triggers conformance > detached triggers > root ownership > resolves a trigger still registered to the previous root during a transient overlap',
  // Focus does not return into the dialog when the confirmation opened by an outside press closes.
  '<Dialog.Root /> > returns focus into the dialog when a close confirmation opened by an outside press closes',
  // The popup's `transitionend` never reaches the test's `onTransitionEnd` (0 calls of 1): the exit does not wait for the transition.
  '<Dialog.Root /> > when using contained triggers > waits for the exit transition to finish before unmounting',
  // The popup's `transitionend` never reaches the test's `onTransitionEnd` (0 calls of 1): the exit does not wait for the transition.
  '<Dialog.Root /> > when using detached triggers > waits for the exit transition to finish before unmounting',
  // The element that had the focus loses it when a Backdrop is added after the Popup opened.
  '<Drawer /> in the top layer > in a browser > shows the Popup again above a Backdrop that binds after it, the focus kept',
  // After the roots are removed 1 of 10 `WeakRef`s is released; an instance is destroyed a microtask after its root leaves.
  '<Drawer.Provider /> > releases closed drawers once they are removed',
  // The active snap point is `300px` where `100px` is expected after a controlled swipe close.
  '<Drawer.Root /> > does not restore snap point when a controlled swipe close is accepted by the parent',
  // The active snap point stays `1` where `100px` is expected after the drawer closes.
  '<Drawer.Root /> > resets the active snap point when closing',
  // The popup is still in the page after the virtual click that follows a release with no click.
  '<Drawer.SwipeArea /> > allows a later pointerless virtual click to dismiss when the release has no click',
  // The provider's swipe progress is `0` where `0.5` is expected while the drawer unmounts.
  '<Drawer.Viewport /> > clears provider and backdrop swipe state during layout teardown',
  // `data-swiping` is not set when a touch event has no element target.
  '<Drawer.Viewport /> > falls back to the viewport when a touch event has no element target',
  // The test reads the manager of a hook called before the provider is connected, which the shim's lazy `manager` has not got yet.
  '<Toast.Root /> > recalculates height when content mutates',
  // A popup opened in place from a toast is not above the toast.
  '<Toast.Viewport /> in the top layer > keeps a popup opened in place from a toast above it',
  // The focus is not kept in the toast when the viewport is shown again in the top layer.
  '<Toast.Viewport /> in the top layer > keeps the focus in a toast through the re-show',
]

export const dialogDivergences: string[] = [
  ...noRender,
  ...customElementRef,
  ...partWaitsForRoot,
  ...reactContext,
  ...serverRendering,
  ...dependsOnLaterWave,
  ...reactOnly,
  ...asyncFireEvent,
  ...noDataAttributeNames,
  ...noChildrenFunction,
  ...absentPartKeepsElement,
  ...synchronousRender,
  ...inlineByDefault,
  ...reactPortal,
  ...generatedIds,
  ...notYetMatched,
]

/** Failing in jsdom and passing in Chromium. */
export const dialogJsdomDivergences: string[] = []

/** Failing in Chromium and passing in jsdom. */
export const dialogBrowserDivergences: string[] = []
