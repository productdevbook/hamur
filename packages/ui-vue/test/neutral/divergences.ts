/**
 * Upstream tests the Vue neutral run does not execute, by reason. A name is a fragment of the full
 * test name (`<Menu.List /> > keys > title`); it skips every test that contains it, so a title that
 * also covers runnable behavior is written with its describe path.
 */

/**
 * Vue exposes `inputRef` on the component instance, and sets a component ref after its subtree is
 * mounted (React calls it during the commit, before the hidden input exists).
 */
export const refTiming = [
  'should be able to access the native input',
  'tolerates imperative interaction in its ref callback before the hidden input mounts',
]

/** The test renders a component that has no Vue port. */
export const unportedComponents = [
  // Menu filter parts.
  'always highlights the first item when mounted inside an opened dialog',
]

/**
 * React server rendering and hydration that has no Vue counterpart. The layer renders with
 * `vue/server-renderer` and hydrates with `createSSRApp` (`renderToString` in
 * `test/neutral/adapter.ts`), so the other server rendering tests run.
 */
export const serverRendering = [
  // React 17's `useId` fallback (ids assigned in an effect after hydration): Vue's `useId` is
  // deterministic on the server and the client.
  'with the React 17 id fallback',
  // A trigger that hydrates later inside a React `Suspense` boundary, or a second root hydrated
  // with `hydrateRoot` from `ReactDOMServer` markup: Vue hydrates an app in one pass.
  'keeps the server snapshot stable when the root closes before a delayed trigger hydrates',
  'keeps a default-open root open until its detached trigger hydrates',
  'keeps an open root open when ownership moves to a trigger that has not hydrated',
  // Tooltip (Chromium only): mounts its own tree with `ReactDOMClient.createRoot` outside `act`.
  'keeps a default-open root open while a detached trigger migrates after the initial commit',
  // useMediaQuery: the layer hosts a hook in an effect scope that subscribes at once, so no
  // server snapshot is observable; translated in `test/upstream/useMediaQuery.test.ts`.
  'uses ssrMatchMedia for the server snapshot',
  'uses the client matchMedia result as the server snapshot when noSsr is set',
]

/**
 * React itself: a Server Component render element (`react.lazy`), commit counts with
 * `React.Profiler`, and render-callback call counts (Vue re-runs a render function on its own
 * schedule).
 */
export const reactOnly = [
  'points aria-controls at the id of a server-created render element',
  'is called on open in the commit that mounts the popup',
  'does not rerender unaffected items when the highlight moves',
  'perf: does not rerender menu items unnecessarily',
  // `React.Activity` hides a subtree and keeps its DOM.
  'keeps an explicit control id while the subtree is hidden',
  'keeps the group label suppressed while its subtree is hidden',
  'preserves a non-native label association when a control is unmounted and remounted',
  'preserves label association without looping when a control is unmounted and remounted',
  // Collapsible.Panel (Chromium only): `React.Activity` hides a subtree and keeps its state; Vue's
  // `KeepAlive` deactivates a component instead and runs no mount effect again.
  'does not replay open transitions when revealing an initially open panel',
  'does not replay open transitions when revealing a panel opened by the user',
  'does not replay open keyframe animations when revealing an initially open panel',
  'does not replay open keyframe animations when revealing a panel opened by the user',
  'does not replay open keyframe animations from inline styles when revealing a panel opened by the user',
  'restores the inline transition duration when an instant open is interrupted',
  // Checkbox.Indicator (Chromium only): commit counts with `React.Profiler`.
  'removes all indicators in a single commit when multiple checkboxes are unchecked',
  // CheckboxGroup and RadioGroup: `ReactDOM.createPortal` (translated with `Teleport` in
  // `test/upstream/CheckboxGroup.test.ts` and `RadioGroup.test.ts`).
  'includes a context-portaled radio without native form association in onFormSubmit',
  'includes a context-portaled checkbox without native form association',
  'includes a group fully portaled outside the form element',
  'includes a portaled checkbox explicitly associated with the Form',
  // (Chromium only.)
  'validates and focuses required portaled checkboxes within the form',
  'ignores a checkbox portaled into another form without a form attribute',
  // NumberField.ScrubArea (Chromium only): `React.Activity` hides a subtree and keeps its state.
  'does not resume scrubbing when a hidden scrub area is revealed again',
  // `ReactDOM.createPortal`, and the React context hook `useFieldRootContext`.
  'keeps the registration-order focus fallback stable across disconnected trees',
  'keeps the published error when async validation rejects',
]

/**
 * The warning names the attribute a Vue user writes, `for`, where upstream's names React's
 * `htmlFor`.
 */
/**
 * Menu tests of React's own machinery: `vi.mock` of the React hook `useAnchorPositioning` (the
 * positioner tests), `useMenuRootContext` and `useSyncExternalStore` through a store inspector,
 * `useMenubarContext`, React firing `onPointerLeave` from a `pointerout` event (Vue listens for
 * the native `pointerleave`; `test/upstream/MenuRoot.test.ts` fires that, same assertions), and
 * `react-router`.
 */
export const menuReactOnly = [
  '<Menu.Positioner /> > collision avoidance > uses the popup default for a submenu',
  '<Menu.Positioner /> > collision avoidance > uses the collisionAvoidance prop over the default',
  'uses the dropdown default for a context menu',
  'uses the dropdown default for a menubar menu',
  'uses the layout viewport for a root context menu',
  'disables cross-axis shifting when side collision avoidance is flip',
  'preserves explicit context-menu placement and offsets',
  'uses the visual viewport for a context menu submenu',
  'leaves lazy flipping off for a plain menu',
  'enables lazy flipping for a filter menu',
  'opens from each trigger, an item, and both external buttons',
  'passes native mouse and pointer events for pointer highlights',
  'releases the subscriptions a submenu adds to its parent store when it unmounts',
  'releases them under StrictMode',
  'notifies submenu subscribers when shared parent state changes under StrictMode',
  'preserves real trigger registration',
  'follows a submenu trigger id change',
  '<Menubar /> > throws when the menubar context is missing',
  // Menu.LinkItem (Chromium only): a React `react-router` tree.
  'react-router <Link> activates with Enter and Space',
  'does not navigate when Space is pressed during an active typeahead session',
]

/**
 * Dialog and AlertDialog tests of React's own machinery: a child that reads the root's store
 * through the React context hook `useDialogRootContext` (translated with the same assertions in
 * `test/upstream/DialogRoot.test.ts` and `AlertDialogRoot.test.ts`), the `DialogStore` class and
 * its passive-effect timing (Drawer, no Vue port), a suspended `useTransition` render that React
 * abandons (Vue has no concurrent rendering), and `React.Suspense` with `React.lazy` around a
 * portal.
 */
export const dialogReactOnly = [
  'emits a single internal openchange when closing on Escape',
  'does not emit internal openchange when an Escape close is canceled',
  'enforces alert dialog state for handle-backed roots',
  'reports nested drawer counts before passive effects',
  'does not attach a replacement root store from an abandoned transition render',
  'should not throw "Maximum update depth exceeded" when Suspense boundary is outside Portal',
]

/**
 * Checkbox.Root tests (Chromium only) that read `event.nativeEvent.submitter` from React's
 * synthetic submit event (Vue hands over the native one), and one that expects an ancestor of the
 * checkbox to see `defaultPrevented === false` after the checkbox cancelled the Enter keydown
 * (React's flag is the synthetic one; the native flag cannot be hidden). Translated in
 * `test/upstream/CheckboxRoot.test.ts`.
 */
export const checkboxSyntheticEvents = [
  '<Checkbox.Root /> > Form > submits the form when Enter is pressed while focused',
  '<Checkbox.Root /> > Form > does not submit the form with Enter when an ancestor prevents default',
  '<Checkbox.Root /> > Form > submits the form with Enter when readOnly',
  '<Checkbox.Root /> > Form > submits the form once with Enter when rendered as a native button',
  '<Checkbox.Root /> > Form > submits to an external form with Enter when `form` is provided',
]

/**
 * A part's `render` function receives Vue's prop names, so the roving `tabIndex` that Toggle gets
 * from its ToggleGroup is `tabindex` (translated in `test/upstream/Toggle.test.ts`).
 */
export const vuePropNames = ['<Toggle /> > prop: render > should pass composite props']

export const warningText = ['errors if nativeLabel=true but ref is not a label']

/**
 * The test reads the DOM synchronously, straight after `clock.tick` or while an event is being
 * dispatched. React's clock ticks inside `act`, which renders before it returns, and React commits
 * an update a `mouseenter` caused before the event's later listeners run. Vue renders in a
 * microtask and has no synchronous flush.
 */
export const synchronousRender = [
  'prop: closeDelay > should close after delay',
  '<Tooltip.Root /> > when using contained triggers > uncontrolled open > should close when the trigger is blurred',
  '<Tooltip.Root /> > when using detached triggers > uncontrolled open > should close when the trigger is blurred',
  '<Tooltip.Root /> > when using multiple detached triggers > uncontrolled open > should close when the trigger is blurred',
  'commits a hover open while the hover event is dispatched',
  // Field: `clock.tick` then a synchronous read.
  '<Field.Root /> > prop: validateDebounceTime > should debounce validation',
  'keeps a pending debounce armed across the first registration',
  // Menu: `clock.tick` then a synchronous read.
  'should close submenu after delay when hovering a sibling item',
  'should not restart closeDelay on repeated mousemove over sibling items',
  // ContextMenu (Chromium only): `clock.tick` then a synchronous read.
  'should open menu on long press on touchscreen devices',
  'keeps a pending long press when touch movement stays within the threshold',
  // Menu (Chromium only): `pressWithScreenReader` and `fireScreenReaderMouseDown` dispatch
  // synchronously and the next line reads the DOM.
  'keeps focus in the popup when a screen reader press moves it to another trigger',
  'opens on a screen reader press without waiting a frame',
  // CheckboxGroup (`useCheckboxGroupParent`): `fireEvent.click` in a `forEach` callback, which the
  // loader cannot await; the second click comes before the controlled value rendered. Translated
  // in `test/upstream/CheckboxGroup.test.ts`.
  'should update the values array when a child checkbox is clicked',
  // Field.Validity: the events are fired in a synchronous helper, which the loader cannot await,
  // and the next line reads what the render function received.
  'surfaces valueMissing immediately after a stale custom error in',
]

/**
 * The outer tooltip's hover rest timer, started by the `mousemove` on the nested trigger, fires
 * after the outside open and reports a hover open. Upstream passes only because StrictMode replays
 * the mounting popup's effects, and the replayed cleanup of `useHoverPopupInteraction` cancels that
 * timer; Vue mounts once. (Skipped for the same reason in `test/upstream/TooltipRoot.test.ts`.)
 */
export const strictModeReplay = [
  'should not re-announce an open outer tooltip when the pending reopen fires',
]

/**
 * Avatar tests that cannot run unchanged. Two `vi.mock` the React hook
 * `useImageLoadingStatus` to force the status, which the Vue image does not call; the third ticks
 * fake timers and reads the DOM on the next line, but Vue renders in a microtask. Translated in
 * `test/upstream/Avatar.test.ts` with the same assertions (the status comes from a stubbed `Image`,
 * the tick is awaited).
 */
export const avatarReactOnly = [
  // Chromium only: the same `vi.mock`, to force `loaded` for an image that cannot load (translated
  // in `test/upstream/Avatar.test.ts` with a data URI).
  'keeps only one of image or fallback mounted when switching to image',
  // Chromium only: `Test` is a test-file function component with a `className` prop, and the
  // neutral layer renames that prop to `class` for every element type, so `Test` never sees it.
  // Translated in `test/upstream/Avatar.test.ts`.
  'preserves loaded status when the render element changes',
  'should not render the children if the image loaded',
  'shows the fallback when a loaded image is unmounted',
  'shows the fallback when the delay has elapsed',
]

/**
 * Chromium only: the Progress and Meter indicator tests call upstream's chai matcher
 * `toHaveComputedStyle` (`@mui/internal-test-utils`), which the neutral layer does not provide.
 * Translated in `test/upstream/Progress.test.ts` and `Meter.test.ts` with `getComputedStyle`.
 */
export const rangeIndicatorStyles = [
  '<Progress.Indicator /> > internal styles',
  '<Meter.Indicator /> > internal styles',
]

/**
 * Collapsible.Panel tests (Chromium only) whose harness differs: a render function that composes
 * `props.children` with a component using a React layout effect (Vue has no `props.children`); a
 * `waitFor` that must catch the single frame in which a closing panel has `data-ending-style` while
 * Vue's `user.click` waits a frame after the click (the test harness, `harness.skipFrameWait`); and
 * a synchronous `fireBeforeMatch` helper the loader cannot await. Translated, assertions kept, in
 * `test/upstream/Collapsible.test.ts`.
 */
export const collapsibleHarness = [
  'keeps the measured size when an open animation finishes during a close commit',
  'restores the transition duration before the first close after a beforematch open',
  'uses `hidden="until-found" to hide panel when true',
]

/**
 * NumberField tests that cannot run unchanged. One expects React's "Received NaN for the `value`
 * attribute" warning (`toErrorDev`). One passes `onChange` to the input and expects it to see the
 * `input` event, which is React's `onChange`; a Vue `onChange` is the native `change` event. Three
 * call `fireEvent.keyDown` in a `forEach` callback and compare its return value, which the loader
 * cannot await (our `fireEvent` resolves after a flush). Translated, assertions kept, in
 * `test/upstream/NumberField.test.ts`.
 */
export const numberFieldHarness = [
  'does not report a change when blurring a NaN value',
  'ignores a change whose native default was already prevented',
  'should allow navigation keys and not prevent their default behavior',
  'does not prevent native caret movement for Home/End without min/max',
  'does not swallow non-printing keys it does not handle',
]

/**
 * Slider tests that cannot run unchanged: two Label tests that put a part in a shadow root with
 * `ReactDOM.createPortal`. Translated, assertions kept, in `test/upstream/Slider.test.ts`.
 */
export const sliderHarness = [
  'focuses the thumb in its shadow root when the outer document has a matching ID',
  'focuses a thumb in the light DOM from a label in a shadow root',
]

/**
 * OTPField tests that cannot run unchanged: two put the root or the inputs in
 * `ReactDOM.createPortal` (`Teleport`). Translated, assertions kept, in
 * `test/upstream/OTPField.test.ts`.
 */
export const otpFieldHarness = [
  'submits the hidden input form when the root is portaled through render',
  'submits the hidden input form when the inputs are portaled',
]

/**
 * React delivers an event from a portaled popup to the parents of the portal's owner; a Vue
 * `Teleport` does not. The Menu.Popup test listens on an ancestor of `Menu.Root` for an ordinary
 * key pressed in the popup.
 */
export const toolbarPortalBubbling = [
  'stops toolbar navigation keys without blocking ordinary key events',
]

/**
 * Tabs tests that cannot run in Vue. The Suspense test suspends a React `lazy` panel. One fires
 * `click` with `button: 2`, which React drops (Firefox emits such clicks) and the browser never
 * sends. One renders a `react-router` `Link`.
 */
export const tabsHarness = [
  'renders a panel that suspends when opened with the boundary outside the root',
  'should not call onValueChange on non-main button clicks',
  '<Tabs.Tab /> > prop: nativeButton > renders a react-router Link',
]

/**
 * Accordion tests that cannot run unchanged. The transition test reads the closing panel
 * while animations are disabled, where it is visible for less than the frame that `await
 * user.click()` waits for; it is translated, assertions kept and the transition running, in
 * `test/upstream/AccordionPanel.test.ts`.
 */
export const accordionHarness = [
  'keeps the closing panel visible until its exit transition completes when switching items',
]

/**
 * ScrollArea tests that cannot run unchanged. Two unmount a part from a user callback with
 * `ReactDOM.flushSync` and read the DOM straight after the event; Vue renders in a microtask
 * (translated, assertions kept, in `test/upstream/ScrollArea.test.ts`). A third unmounts the
 * scrollbar from the thumb's pointer-move callback and expects the drag move that follows it to
 * find no scrollbar, so the viewport stays at `scrollTop` 0; Vue unmounts after the event, the
 * drag move runs on the zero-size jsdom track, and `getThumbDragScrollPosition` divides by that
 * size (a `NaN` write, reported as a dom gap). One dispatches a `pointerover` with a faked
 * `composedPath` to see React's `onPointerEnter`, which React derives from `pointerover` and
 * `pointerout` events; Vue listens for the native `pointerenter`.
 */
export const scrollAreaHarness = [
  'handles a user scroll callback unmounting the viewport',
  'handles the scrollbar unmounting from a user pointer-move callback',
  'handles the viewport unmounting from a user pointer-up callback',
  'adds [data-hovering] when the synthetic pointer target differs from the native path',
]

/**
 * PreviewCard.Positioner tests (Chromium only) of the multiline inline trigger: upstream's
 * `hoverAt` helper fires two events without awaiting them and the next line reads the DOM, but Vue
 * renders in a microtask. Translated, assertions kept, in
 * `test/upstream/PreviewCardPositioner.test.ts`.
 */
export const previewCardHarness = [
  '<PreviewCard.Positioner /> > multiline inline trigger > positions the popup relative to the hovered line of a multiline trigger',
  '<PreviewCard.Positioner /> > multiline inline trigger > keeps the popup aligned after page scroll',
  '<PreviewCard.Positioner /> > multiline inline trigger > stays anchored to the opened line while already open',
  '<PreviewCard.Positioner /> > multiline inline trigger > re-anchors to a newly entered line while reopening during close transition',
]

/**
 * Drawer tests that cannot run unchanged.
 *
 * Seven tests assert the order of React's layout and passive effects (`useIsoLayoutEffect` against
 * `useEffect`): the drawer registers with its provider, reports to its parent or tears its swipe
 * state down "before passive effects". Vue has one phase for a mounted or unmounting part; its
 * hooks run in tree order, so an effect of an earlier sibling comes first. The adapter's own tests
 * (`test/drawer.test.ts`) check the registrations and the teardown without the phase.
 *
 * `works before a generated swipe area id is available` mocks `@hamur/ui-utils/useId` to return
 * `undefined`; a Vue part always has an id. `stops composite navigation keys from escaping the
 * popup` listens on an ancestor of `Drawer.Root` for an ordinary key pressed in the popup; React
 * delivers the event through the portal, a `Teleport` does not (`test/drawer.test.ts` checks that
 * the composite keys stop).
 *
 * The axis-value tests of `Drawer.Viewport`, the portaled-descendant test and the pointerless
 * virtual click of `Drawer.SwipeArea` read the results of events fired in a synchronous helper (the
 * neutral `fireEvent` resolves after a flush), portal with `createPortal`, or mock a module of
 * React's tree. They are translated, assertions kept, in `test/upstream/DrawerViewport.test.ts` and
 * `test/upstream/DrawerSwipeArea.test.ts`.
 */
export const drawerHarness = [
  '<Drawer.Popup /> > reports nested presence and frontmost height before passive effects',
  'reports and unregisters a controlled drawer before passive effects',
  'reports and unregisters a default-open drawer in Strict Mode before passive effects',
  'reports and unregisters the React 17 id fallback before passive effects',
  '<Drawer.Viewport /> > clears provider and backdrop swipe state during layout teardown',
  '<Drawer.SwipeArea /> > cancels an active opening gesture when the swipe area becomes disabled',
  'works before a generated swipe area id is available',
  '<Drawer.Popup /> > stops composite navigation keys from escaping the popup',
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values >',
  '<Drawer.Viewport /> > does not prevent native touch scrolling in portaled descendants',
  '<Drawer.SwipeArea /> > allows a later pointerless virtual click to dismiss when the release has no click',
]

/**
 * Toast tests that cannot run unchanged.
 *
 * The four promise tests of `useToastManager` resolve their promise in the click handler and expect
 * the `loading` state in the DOM: React renders the handler's update before the promise's `then`
 * runs, Vue renders in a microtask after it. `closes all toasts` clicks in a `forEach` callback,
 * which the loader cannot await. They are translated, assertions kept and the timers' timeline
 * upstream's, in `test/upstream/ToastUseToastManager.test.ts`.
 *
 * `does not sync provider props from an abandoned render` needs a render that React abandons (Vue
 * has no concurrent rendering) and the three `React.Activity` tests hide a subtree and keep its
 * state (`reactOnly` explains why the Vue equivalent, `KeepAlive`, does not apply). Two tests
 * portal with `ReactDOM.createPortal`: translated with `Teleport` in `test/upstream/ToastRoot.test.ts`
 * and `ToastViewport.test.ts`.
 */
export const toastHarness = [
  'useToast > promise > passes data when success is a function',
  'useToast > promise > accepts a function that returns full options for the success state',
  'useToast > promise > passes data when error is a function',
  'useToast > promise > supports custom options',
  'useToast > close > closes all toasts',
  '<Toast.Provider /> > does not sync provider props from an abandoned render',
  '<Toast.Provider /> > React.Activity >',
  '<Toast.Root /> > ignores Escape when focus is in portaled content',
  '<Toast.Viewport /> > rebinds owner-document listeners once across empty store cycles',
  // Chromium only: a synchronous `simulateSwipe` helper, then the DOM on the next line.
  '<Toast.Root /> > clears swipe state when re-adding a swipe-dismissed toast',
  '<Toast.Root /> > clears swipe state when a retained root is reused for another toast',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped down with downward swipe direction',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped left with leftward swipe direction',
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped right with rightward swipe direction',
  '<Toast.Root /> > swipe behavior > allows swiping in multiple directions when specified',
]

/**
 * NavigationMenu tests that cannot run unchanged. `uses the layout viewport` spies on the React
 * hook `useAnchorPositioning`; it is translated, assertion kept, in
 * `test/upstream/NavigationMenuPositioner.test.ts`. `does not animate popup sizing when kept nested
 * default content first moves into the portal` replaces the popup's `offsetHeight` with a getter
 * that returns 120 and then 220 and expects the fixed sizes written afterwards to be 220 only; the
 * values go to the reads in the order of React's synchronous render of the click, which the test
 * has finished before it attaches the getter, where Vue renders a click before the awaited call
 * returns, so the reads that follow are other ones.
 */
export const navigationMenuHarness = [
  '<NavigationMenu.Positioner /> > uses the layout viewport',
  'does not animate popup sizing when kept nested default content first moves into the portal',
]

/**
 * Select tests the layer or the Vue API cannot run as written:
 *
 * - A function `ref` that the next render replaces: React calls the old one with `null`, Vue does
 *   not (the rendered part keeps the element for the new one).
 * - `ReactDOM.createPortal` inside the popup (translated with `Teleport` in `test/select.test.ts`).
 * - A close with no `Select.Popup`: upstream's `.not.toBeVisible()` passes for anything that is
 *   not `visibility: hidden`, and the neutral layer's stricter `.not` sees the positioner that
 *   stays mounted (as upstream's does).
 * - The popup is blurred by events fired one after another: React's `fireEvent` does not yield
 *   between them, so the focus manager's inside-the-tree flag set by the second blur is still up
 *   when the microtask of the first one reads it and clears it, and the second blur closes the
 *   popup. The layer's `fireEvent` flushes after each event, and the second blur reads the flag.
 * - A synchronous helper fires `mouseMove` and reads the arrow's `data-visible` at once; Vue
 *   renders in a microtask.
 */
export const selectHarness = [
  'updates explicit and generated ids independently of ref churn',
  'does not dismiss when pressing portalled content inside the popup but outside the list',
  'should select the item and close popup when clicked',
  '<Select.Root /> > Field > validates when the popup is blurred',
  'arrow when the popup has no registered items',
]

/**
 * Combobox tests the layer or the Vue API cannot run as written:
 *
 * - `ReactDOM.createPortal` inside the popup, and a root mounted with `ReactDOMClient.createRoot`
 *   (both translated in `test/combobox.test.ts`).
 * - Render-callback call counts: a test that counts how often a host component's function ran
 *   (Vue re-runs a render function on its own schedule).
 * - The popup is blurred by events fired one after another (see `selectHarness`).
 */
export const comboboxHarness = [
  'does not navigate the list with arrow keys from portalled controls inside the popup',
  'should not lock body scroll when controlled value={[]} triggers a re-render',
  'does not re-render still-mounted items when filtering keeps the same membership',
  '<Combobox.Root /> > Field > validates when the popup is blurred',
]

/**
 * Decision 91: a Positioner written without its Portal renders in place in the top layer, so the
 * "Portal is missing" throw these tests assert is gone (`BREAKING.md`).
 */
export const decision91TopLayer = [
  '<Popover.Positioner /> > throws a descriptive error when rendered outside <Popover.Portal>',
  '<Tooltip.Positioner /> > throws a descriptive error when rendered outside <Tooltip.Portal>',
  '<PreviewCard.Positioner /> > throws a descriptive error when rendered outside <PreviewCard.Portal>',
  '<Menu.Positioner /> > throws when rendered outside Menu.Portal',
  '<NavigationMenu.Positioner /> > throws a descriptive error when rendered outside <NavigationMenu.Portal>',
  '<Dialog.Portal /> > throws a descriptive error when a portaled part is rendered without <Dialog.Portal>',
]

/**
 * The server HTML names the Slider's input by its Label, which upstream leaves until hydration: a
 * deliberate difference, so the input has a name before the page hydrates.
 */
export const sliderServerLabel = [
  '<Slider.Root /> > server-side rendering > does not link Slider.Label before hydration',
]

export const knownDivergences = [
  ...sliderServerLabel,
  ...decision91TopLayer,
  ...refTiming,
  ...unportedComponents,
  ...serverRendering,
  ...reactOnly,
  ...menuReactOnly,
  ...dialogReactOnly,
  ...checkboxSyntheticEvents,
  ...vuePropNames,
  ...warningText,
  ...synchronousRender,
  ...strictModeReplay,
  ...avatarReactOnly,
  ...rangeIndicatorStyles,
  ...collapsibleHarness,
  ...numberFieldHarness,
  ...sliderHarness,
  ...otpFieldHarness,
  ...toolbarPortalBubbling,
  ...tabsHarness,
  ...accordionHarness,
  ...scrollAreaHarness,
  ...previewCardHarness,
  ...drawerHarness,
  ...toastHarness,
  ...navigationMenuHarness,
  ...selectHarness,
  ...comboboxHarness,
]
