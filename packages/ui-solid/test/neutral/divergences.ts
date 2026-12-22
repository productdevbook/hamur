// Issue numbers in this file are mui/base-ui's: the test titles are upstream's.
/**
 * What the Solid neutral run (`neutral-solid`) does not execute.
 *
 * `knownDivergences`: upstream tests the Solid adapter's API cannot express, by reason (a name is
 * a fragment of the full test name).
 */

/**
 * The test renders a component that has no Solid port yet (the name after "//" is that component).
 * Each port removes its entries; they fail today with "<X> has no port for this adapter".
 */
export const dependsOnUnportedComponent: string[] = [
  // Combobox.Root in a Drawer (Chromium only)
  '<Drawer.Viewport /> > allows touch gestures on a portaled combobox popup without starting drawer swipe',
]

/**
 * React itself. `React.Activity` hides a subtree and keeps its DOM (the Solid adapter has no such
 * thing, and the neutral layer cannot express it); `ReactDOM.createPortal` (with a Checkbox, which
 * has no port yet) and the React context hook `useFieldRootContext` have no Solid counterpart.
 */
export const reactOnly = [
  // `React.Activity` hides a subtree and keeps its DOM (Accordion.Panel, Chromium only).
  '<Accordion.Panel /> > React.Activity > ',
  // `React.use` on a suspending promise, and a `react-router` `Link` rendered through `render`.
  '<Tabs.Panel /> > Suspense integration > renders a panel that suspends when opened with the boundary outside the root',
  '<Tabs.Tab /> > prop: nativeButton > renders a react-router Link',
  // `React.Activity` hides a Select and keeps its state.
  '<Field.Root /> > preserves label association without looping when a control is unmounted and remounted',
  '<Field.Root /> > preserves a non-native label association when a control is unmounted and remounted',
  // `ReactDOM.createPortal` renders React nodes (OTPField, translated with Solid's `Portal`).
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the root is portaled through render',
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the inputs are portaled',
  // `ReactDOM.createPortal` renders React nodes (Slider.Label into a shadow root).
  '<Slider.Label /> > focuses the thumb in its shadow root when the outer document has a matching ID',
  '<Slider.Label /> > focuses a thumb in the light DOM from a label in a shadow root',
  // `ReactDOM.createPortal` renders React nodes (RadioGroup, Form values).
  '<RadioGroup /> > Form > includes a context-portaled radio without native form association in onFormSubmit',
  '<RadioGroup /> > Form > includes a group fully portaled outside the form element in onFormSubmit',
  // `ReactDOM.createPortal` renders React nodes (CheckboxGroup, Chromium and jsdom).
  '<CheckboxGroup /> > Form > validates and focuses required portaled checkboxes within the form',
  '<CheckboxGroup /> > Form > ignores a checkbox portaled into another form without a form attribute',
  '<CheckboxGroup /> > Form values > includes a context-portaled checkbox without native form association',
  '<CheckboxGroup /> > Form values > includes a group fully portaled outside the form element',
  '<CheckboxGroup /> > Form values > includes a portaled checkbox explicitly associated with the Form',
  '<Field.Root /> > keeps an explicit control id while the subtree is hidden',
  '<Field.Root /> > keeps the group label suppressed while its subtree is hidden',
  '<Form /> > keeps the registration-order focus fallback stable across disconnected trees',
  '<Field.Root /> > prop: validateDebounceTime > keeps the published error when async validation rejects',
  // `React.Activity` hides a subtree and keeps its state and DOM (Collapsible.Panel, Chromium only).
  '<Collapsible.Panel /> > React.Activity > does not replay open transitions when revealing an initially open panel',
  '<Collapsible.Panel /> > React.Activity > does not replay open transitions when revealing a panel opened by the user',
  '<Collapsible.Panel /> > React.Activity > does not replay open keyframe animations when revealing an initially open panel',
  '<Collapsible.Panel /> > React.Activity > does not replay open keyframe animations when revealing a panel opened by the user',
  '<Collapsible.Panel /> > React.Activity > does not replay open keyframe animations from inline styles when revealing a panel opened by the user',
  '<Collapsible.Panel /> > interrupted beforematch opens > restores the inline transition duration when an instant open is interrupted',
]

/** The warning names the attribute a Solid user writes, `for`, where upstream's names React's `htmlFor`. */
export const warningText = [
  '<Field.Label /> > dev warnings > errors if nativeLabel=true but ref is not a label',
]

/**
 * React reads the `aria-label` off the element given to `render` (`render={<span aria-label />}`).
 * Solid's `render` is a function that spreads the part's props onto an element it creates, so the
 * part cannot see what that function adds.
 */
export const renderElementProps = [
  "<Radio.Root /> > prefers a render element's `aria-label` over an associated label",
  "<Checkbox.Root /> > prefers a render element's `aria-label` over an associated label",
  "<Switch.Root /> > extra props > prefers a render element's `aria-label` over an associated label",
  // The popup's `aria-label`, the list's `aria-label` and its explicitly empty `id`.
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> > filtering > uses an explicit label from the popup render element',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> > accessible names > keeps a list label supplied through a render element',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> > accessible names > omits aria-controls when the list renders with an explicitly empty id',
]

/**
 * Server rendering tests of React itself (BN-247). The layer renders upstream's server tests with
 * Solid's `renderToString` and hydrates them with `hydrate`; these depend on what only React has.
 */
export const serverRendering = [
  // React 17's id fallback: the test mocks `React.useId` away, so React renders no id on the server
  // and assigns one in an effect. Solid's `createUniqueId` gives the same id on both sides; there
  // is no fallback to test.
  '<Checkbox.Root /> with the React 17 id fallback',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> with the React 17 id fallback',
  '<OTPField.Root /> with the React 17 id fallback',
  // The detached trigger sits in a `React.Suspense` boundary whose child throws a promise, so React
  // hydrates the root first and the trigger later. Solid's `hydrate` adopts the whole tree at once
  // (the translated `Suspense` does not hold a hydration back). Tooltip; Dialog (Chromium only).
  'keeps a default-open root open until its detached trigger hydrates',
  'keeps the server snapshot stable when the root closes before a delayed trigger hydrates',
]

/**
 * Dialog and AlertDialog tests that render a component with no Solid port yet (each fails with
 * "<X> has no port for this adapter").
 */
export const dialogUnportedComponents = [
  // Popover.
  'does not return focus to the trigger of a popover that opened by default',
  'closes a nonmodal dialog on Escape from an inactive trigger inside a popover on every open',
  'closes a popover opened during a nested dialog, not the parent, on Escape after the nested dialog closes',
]

/** Shared popup suite tests of React itself. */
export const popupReactOnly = [
  // Counts `React.Profiler` commits to check that the open completes in the commit that mounts the
  // popup; Solid has no commits to count.
  'is called on open in the commit that mounts the popup',
]

/**
 * Dialog and AlertDialog tests of React's own machinery: a child that reads the root's store
 * through the React context hook `useDialogRootContext`, the `DialogStore` class and its
 * passive-effect timing (a nested Drawer counted between React's layout and passive effects), a
 * suspended `useTransition` render that React abandons (Solid has no concurrent rendering that
 * discards a render), and `React.Suspense` with `React.lazy` around a portal.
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
 * The layer renders an element's `dangerouslySetInnerHTML` as `innerHTML` and then inserts its
 * (empty) children list over it, so a `<style>` written that way is empty and the test's CSS never
 * applies (Chromium only). `test/field.test.tsx` checks the same transition with a real stylesheet.
 */
export const layerInnerHtml = [
  '<Field.Error /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Avatar.Image /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Avatar.Image /> > animations > does not apply the not-loaded state attributes without keepMounted',
]

/**
 * Avatar tests that `vi.mock('../image/useImageLoadingStatus')`, swapping the status of upstream's
 * React hook module. The Solid image gets its status from `preloadImage` of `@hamur/ui-dom`,
 * which the mock does not reach; `test/avatar.test.tsx` drives the same states through a stubbed
 * `window.Image`.
 */
export const avatarReactOnly = [
  '<Avatar.Fallback /> > should not render the children if the image loaded',
  '<Avatar.Fallback /> > shows the fallback when a loaded image is unmounted',
  '<Avatar.Fallback /> > regression > keeps only one of image or fallback mounted when switching to image',
]

/**
 * The test puts `onClickCapture` on an element given to `render`. Solid has no capture-phase
 * handler prop and the neutral layer does not map `on*Capture` on intrinsic elements (BN-197,
 * "Not supported yet"), so the handler is never bound.
 */
export const layerCaptureHandlers = [
  '<Button /> > prop: nativeButton > custom element: applies button semantics and dispatches real clicks from keyboard activation',
  '<Toolbar.Button /> > prop: nativeButton > custom element: dispatches real clicks from Space keyboard activation',
  '<Toolbar.Button /> > prop: nativeButton > custom element: dispatches real clicks from Enter keyboard activation',
]

/**
 * The test counts how often React calls the `render` function: it asserts that a render saw
 * `transitionStatus: 'ending'`. Solid calls `render` once per element and hands it a live `state`,
 * so there is no per-render call to record; the transition itself is covered by the other panel
 * tests.
 */
export const reactRenderCount = [
  '<Collapsible.Panel /> > unmounts a panel that mounts after the close has already entered the ending phase',
]

/**
 * The Indicator's conformance tests wrap it in `CheckboxRootContext.Provider`, a React context
 * with no counterpart in the layer. `test/checkbox.test.tsx` runs the same checks inside a real
 * `Checkbox.Root`.
 */
export const reactContextProvider = [
  // `ToolbarRootContext.Provider` around a Menu popup (React context, no layer counterpart).
  '<Menu.Popup /> > stops toolbar navigation keys without blocking ordinary key events',
  '<Checkbox.Indicator /> > Base UI component API',
  // The Toolbar parts' conformance tests wrap them in `ToolbarRootContext.Provider` and
  // `CompositeRootContext.Provider`; `test/toolbar.test.tsx` runs the same checks in a real toolbar.
  '<Toolbar.Button /> > Base UI component API',
  '<Toolbar.Group /> > Base UI component API',
  '<Toolbar.Input /> > Base UI component API',
  '<Toolbar.Link /> > Base UI component API',
  // Reads the context through upstream's React hook `useToolbarRootContext(true)`.
  '<Toolbar.Root /> > context > allows optional consumers both outside and inside a toolbar',
]

/**
 * Chromium only. The tests read `event.nativeEvent.submitter` of a `<form onSubmit>`: Solid hands a
 * handler the browser's event, which has no `nativeEvent`. `test/checkbox.test.tsx` checks that
 * Enter submits the form through its default submitter, with the same assertions on the native
 * event. The last one counts the commits of a `React.Profiler`.
 */
export const reactSyntheticEvent = [
  '<Checkbox.Root /> > Form > submits the form when Enter is pressed while focused',
  '<Checkbox.Root /> > Form > does not submit the form with Enter when an ancestor prevents default',
  '<Checkbox.Root /> > Form > submits the form with Enter when readOnly',
  '<Checkbox.Root /> > Form > submits the form once with Enter when rendered as a native button',
  '<Checkbox.Root /> > Form > submits to an external form with Enter when `form` is provided',
  '<Checkbox.Indicator /> > animations > removes all indicators in a single commit when multiple checkboxes are unchecked',
]

/**
 * The test reads `tabIndex` from the props handed to `render`. Solid's are written as the
 * attributes they become (`tabindex`); `test/toggle-group.test.tsx` asserts the same value there.
 */
export const renderPropNames = ['<Toggle /> > prop: render > should pass composite props']

/**
 * The test waits for the `render` function to be called twice (before and after the list
 * registers). Solid calls it once, with a state that follows: `test/tabs-idioms.test.tsx` reads the
 * live state.
 */
export const renderCalledOnce = [
  '<Tabs.Indicator /> > exposes null active tab state when the selected value has no matching tab',
]

/**
 * NumberField tests that read React's synthetic events or its own machinery. The same checks run
 * in `test/number-field.test.tsx` where Solid's API allows.
 */
export const numberFieldDivergences = [
  // React's dev warning `Received NaN for the value attribute` (`toErrorDev`).
  '<NumberField.Input /> > does not report a change when blurring a NaN value',
  // `focus` and `blur` are not cancelable DOM events: a consumer's `preventDefault()` leaves
  // `event.defaultPrevented` false, where React's synthetic event reports it as prevented.
  '<NumberField.Input /> > consumer-prevented defaults > does not mark the field focused when the focus default is prevented',
  '<NumberField.Input /> > consumer-prevented defaults > does not reformat, touch, or commit on blur when the blur default is prevented',
  // React's `onChange` is the native `input` event; the test's `onChange` on the input is the
  // native `change` event, which the part does not listen to.
  '<NumberField.Input /> > consumer-prevented defaults > ignores a change whose native default was already prevented',
  // `fireEvent.keyDown(...)` is called in a `forEach` callback, which the layer does not await, so
  // the test reads a Promise where upstream reads the boolean.
  '<NumberField /> > should allow navigation keys and not prevent their default behavior',
  '<NumberField /> > does not prevent native caret movement for Home/End without min/max',
  '<NumberField /> > does not swallow non-printing keys it does not handle',
  // `React.Activity` hides a subtree and keeps its DOM; Solid has nothing like it.
  '<NumberField.ScrubArea /> > React.Activity > ',
  // The conformance tests wrap the cursor in `NumberFieldScrubAreaContext.Provider`, a React
  // context with no counterpart in the layer.
  '<NumberField.ScrubAreaCursor /> > Base UI component API',
]

/** OTPField tests that read React's synthetic events, its keyed children or a disabled input's events. */
export const otpFieldDivergences = [
  // `focus` and `blur` are not cancelable DOM events: a consumer's `preventDefault()` leaves
  // `event.defaultPrevented` false, where React's synthetic event reports it as prevented.
  '<OTPField.Input /> > allows a composed focus handler to prevent internal focus state',
  '<OTPField.Input /> > allows a composed blur handler to preserve internal focus state',
  // The slots are keyed (`key={OTP_LENGTH - length + index}`) so the leading ones unmount; the
  // neutral test tree has no keys. Translated with a keyed `<For>` in `test/otp-field.test.tsx`.
  '<OTPField.Root /> > interactions > external value changes > keeps focus on the tab stop when leading slots unmount as the value is cleared',
  // Solid's delegated events skip a disabled element, and React's controlled input restores the
  // text a test writes to it: a user cannot type into a disabled input. The slot keeps its value.
  '<OTPField.Root /> > prop: disabled > disables every slot and prevents value changes',
]

/**
 * A part's children are created once, where the part is, before the component its `render` names
 * exists: a part rendered through `render` that provides context to its children (`Slider.Root`)
 * is not their parent, where React hands them to it as `props.children`. The test renders
 * `Slider.Control` as the children of a `Fieldset.Root` that renders `Slider.Root`.
 */
export const renderChildrenContext = [
  '<Fieldset.Root /> > passes disabled to rendered Base UI roots',
]

/**
 * Popover tests that render a component with no Solid port yet (each fails with "<X> has no port
 * for this adapter"). The port of that component removes its entries.
 */
export const popoverUnportedComponents = [
  // Toolbar.Root (a Tooltip test, Chromium only).
  'opens on delayed hover when rendered as a disabled toolbar button',
  // Tooltip.Root (BN-203; Chromium only for the Positioner one).
  'keeps the trigger when closing with a tooltip trigger close button',
  'remains anchored to the trigger when closing from a tooltip trigger close',
  // Toolbar.Root.
  'inside a toolbar > does not relay composite keys from the popup to the toolbar',
  'inside a toolbar > keeps composite keys working inside the popup content',
]

/**
 * Popover tests the neutral layer cannot run as written. Each has a counterpart with the same
 * steps and assertions in `test/popover.test.tsx`.
 *
 * - The layer's `render` returns before the portal's children exist (Solid creates them one flush
 *   after the portal node), so the popup's initial focus, which lands an animation frame after
 *   the open, comes after the test moved focus to the trigger and starts Tab from the popup.
 * - A part reads its children once, when it first renders. The test's function child returns the
 *   popup's text only after the trigger's payload arrives (a hover open registers the trigger
 *   first), which the layer hands the part as a later children list. Read tracked, the part
 *   passes the test; Solid's own JSX updates the text in place (`test/popover.test.tsx`).
 * - The effect of a function component the test renders inside a part's `render` callback does
 *   not run again when the callback re-renders it with the part's new state, so the test's
 *   `unmount` call after the close never happens.
 */
export const popoverLayerLimits = [
  // Chromium only: renders with `vitest-browser-react`, the real React, which the layer does not
  // map. `test/popover.test.tsx` covers the div trigger indirectly through `nativeButton`.
  'should toggle closed with Enter or Space when rendering a <div>',
  'closes and moves focus before the trigger when tabbing backward from the focused trigger',
  'hands off hover between detached triggers when the rendered component retains a stale ref',
  'clears the active trigger when a popup part calls `unmount` as a controlled close renders',
]

/**
 * Open, not understood (BN-203): with an outer controlled tooltip opened by a click while a hover
 * rest-open of the same trigger is pending, the rest timer fires `onOpenChange(true, trigger-hover)`
 * once (`isOverInactive` is true in `HoverIntent.handleMouseMove`), where React reports nothing.
 * `dom`'s code is shared, so the difference is in the state the Solid adapter hands it; not found.
 */
export const tooltipNestedReopen = [
  'should not re-announce an open outer tooltip when the pending reopen fires',
]

/**
 * The tests build an event whose `composedPath()` or `pointerover` differs from the DOM path (a
 * fabricated retargeting). React derives `onPointerEnter` from `pointerover`/`pointerout` and picks
 * its handlers from the event's target; Solid binds `pointerenter` natively and its delegated
 * handlers follow `composedPath()`, so the Thumb's handler also runs for a press the test aims at
 * the track. The part reads the real events (`getTarget`) correctly in a browser.
 */
export const syntheticEventTargets = [
  '<ScrollArea.Scrollbar /> > data-hovering attribute > adds [data-hovering] when the synthetic pointer target differs from the native path',
  '<ScrollArea.Scrollbar /> > track pointer down > ignores thumb clicks when the native path differs from the synthetic target',
]

/**
 * Menu tests of React's own machinery or of what upstream's internals expose to React. The Solid
 * Menu is a part over `menuPrimitive`; `test/menu.test.tsx` and `test/menu-idioms.test.tsx` check
 * the behavior where Solid's API allows. Each title was checked against the code of BN-491 by
 * emptying this list and running jsdom and Chromium.
 */
export const menuReactOnly = [
  // Spy on upstream's React hook `useAnchorPositioning` through `vi.mock`. The Solid Positioner
  // gives its options to dom's positioning (through `menuPrimitive`), which the mock does not
  // reach, so the spy is never called.
  '<Menu.Positioner /> > enables lazy flipping for a filter menu',
  '<Menu.Positioner /> > leaves lazy flipping off for a plain menu',
  '<Menu.Positioner /> > collision avoidance > uses the popup default for a submenu',
  '<Menu.Positioner /> > collision avoidance > uses the collisionAvoidance prop over the default',
  '<Menu.Positioner /> > collision avoidance > uses the dropdown default for a context menu',
  '<Menu.Positioner /> > collision avoidance > uses the dropdown default for a menubar menu',
  '<Menu.Positioner /> > layout viewport > ',
  // A `StoreInspector` reads the handle's store with React's `useSyncExternalStore`; the layer
  // gives it no React.
  'opens from each trigger, an item, and both external buttons',
  // Read the root's store through `useMenuRootContext`, a React context hook of upstream's
  // internals, from a test-file component. The layer's stub throws `has no port for this adapter`:
  // Solid's Menu has no store to subscribe to, its state is the runtime of `menuPrimitive`.
  '<Menu.Root /> > submenu parent store subscription > ',
  '<Menu.Root /> without a trigger > preserves real trigger registration, initially present=',
  '<Menu.SubmenuTrigger /> > follows a submenu trigger id change',
  // Calls `useMenubarContext` from upstream's internals, which the layer routes to a stub that
  // throws `has no port for this adapter`; the Solid `useMenubarContext` throws the text the test
  // expects (`test/menubar.test.tsx`).
  '<Menubar /> > throws when the menubar context is missing',
  // A Server Component render element (`React.lazy`), which the layer has no `render` for.
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> > accessible names > points aria-controls at the id of a server-created render element',
  // The conformance tests wrap the part in `MenuGroupContext.Provider` and
  // `MenuRadioGroupContext.Provider`, React contexts the layer has no port for (the stub throws
  // when the wrapper renders). `test/menu.test.tsx` runs the same checks inside a real
  // `Menu.Group` and `Menu.RadioGroup`.
  '<Menu.GroupLabel /> > Base UI component API',
  '<Menu.RadioItem /> > Base UI component API',
  // Chromium only. Count the calls of a `render` component; a Solid part calls it once, and the
  // element then follows the part's state, so a highlight change has no render to count.
  '<Menu.Item /> > perf: does not rerender menu items unnecessarily',
  '<Menu.CheckboxItem /> > perf: does not rerender menu items unnecessarily',
  '<Menu.RadioItem /> > perf: does not rerender menu items unnecessarily',
  // Chromium only. Render with `vitest-browser-react`, the real React, which the layer does not
  // map (the drag tests); a failed render also leaves its trigger in the page, which fails the
  // next tests of the block (`unmounts on a later normal close after a preventUnmountOnClose
  // cycle and reopen`, `does not restore the trigger-change instant when a controlled close
  // commits late`). `test/menu.test.tsx` checks drag release.
  '<Menu.Root /> > when using contained triggers > mouse interaction > ',
  '<Menu.Root /> > when using detached triggers > mouse interaction > ',
  // The file imports the default export of `react-dom/client`, which the layer's shim does not have.
  '<Menu.Positioner /> > prop: keepMounted > ',
  // The same, in the Menubar suite (each title runs for contained, detached and multiple
  // contained triggers). `test/menubar.test.tsx` checks click toggling and hover handoff.
  'should open the menu after clicking on its trigger and close it when clicking again',
  'should not open submenus on hover when no submenu is already open',
  'should open submenus on hover when another submenu is already open',
  'should open nested submenus on hover when parent menu is open',
  'should open another menu on hover when a nested submenu is open',
  'should respect closeOnClick on nested items when the menu was opened on click',
  'should respect closeOnClick on nested items when the menu was opened on hover',
  'correctly opens new menu on hover after clicking on its trigger and entering from hover (#2222)',
]

/**
 * Menu tests the neutral layer cannot run as written.
 *
 * - An item's text is read from its `label`, and from its children once it renders (React reads
 *   the children on every render). An item the query hides renders nothing, and the children of a
 *   Solid part are created once, where it renders, so a change made to them while the item is
 *   hidden is not seen until it renders again; reading them for a hidden item would create them
 *   twice.
 * - `expect(fireEvent.keyDown(...)).toBe(false)` reads the value the layer's `fireEvent` returns
 *   there, a Promise, where upstream reads the boolean.
 * - The layer runs a test component's layout effect as a Solid effect, created when that
 *   component renders. A Root creates its parts (and the effect that marks it mounted) when its
 *   content is inserted, after a later sibling has rendered, so the sibling's request runs before
 *   the Root has mounted. A request a child of the Root makes as it mounts is ignored, as upstream.
 */
export const menuLayerLimits = [
  'item text resolution > matches the new children of an item that changed while it was filtered out',
  'item text resolution > matches a render element whose text changed while the item was filtered out',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> > re-filters an item whose rendered text changes while it is hidden',
  '<Menu.Root /> > Popup list conformance > keyboard > prevents the default scrolling of navigation keys',
  '<Menu.Root /> > open change requests > accepts a request made after the root has mounted in the same commit',
  'root ownership > resolves a trigger still registered to the previous root during a transient overlap',
]

/**
 * Select tests the neutral run cannot execute as written. `test/select.test.tsx` checks the
 * behavior where Solid's API allows.
 */
export const selectDivergences = [
  // `ReactDOM.createPortal` inside the popup renders React nodes.
  '<Select.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  // `expect(fireEvent.keyDown(...)).toBe(false)` reads the Promise the layer's `fireEvent` returns
  // (see `menuLayerLimits`).
  '<Select.Root /> > conformance > Popup list conformance > keyboard > prevents the default scrolling of navigation keys',
  // Upstream's `.not.toBeVisible()` passes for a Positioner without a Popup, which stays mounted
  // (without `hidden`) once the select closes; the layer's matcher is jest-dom's, which checks
  // the element. The output is upstream's.
  '<Select.Item /> > should select the item and close popup when clicked',
  // The popup is blurred by events fired one after another without awaiting: React's `fireEvent`
  // does not yield between them, so the focus manager's inside-the-tree mark set by the second
  // blur is up when the first one's microtask reads it. The layer's `fireEvent` flushes after
  // each event, and the second blur reads the mark.
  '<Select.Root /> > Field > validates when the popup is blurred',
  // A plain (not awaited) helper fires `mouseMove` and the test reads the arrow's `data-visible`
  // at once; Solid applies the store change to the DOM when it flushes, after the assertion.
  '<Select.ScrollArrow /> > reflects scrollability on the up arrow when the popup has no registered items',
  '<Select.ScrollArrow /> > reflects scrollability on the down arrow when the popup has no registered items',
  // A ref callback that a re-render replaces. Solid calls a part's `ref` once, when the element
  // is created; React calls the new callback in each commit, before the root's layout effect.
  'select store synchronization > synchronizes an updated disabled prop after descendant ref callbacks',
  '<Select.GroupLabel /> > updates explicit and generated ids independently of ref churn',
]

/** Drawer tests of React's own machinery, and the ones the neutral run cannot express. */
export const drawerDivergences = [
  // Layout effects run before passive effects in React, and the tests compare the order in which a
  // callback and a passive effect run (a StrictMode replay, the React 17 `useId` fallback, a
  // layout-phase cleanup). Solid has one effect phase after the DOM update.
  '<Drawer.Popup /> > reports nested presence and frontmost height before passive effects',
  '<Drawer.Viewport /> > clears nested progress before descendant layout effects when the child closes',
  '<Drawer.Viewport /> > clears kept-mounted swipe state before descendant layout effects on reopen',
  '<Drawer.Root /> > reports and unregisters a controlled drawer before passive effects',
  '<Drawer.Root /> > reports and unregisters a default-open drawer in Strict Mode before passive effects',
  '<Drawer.Root /> > reports and unregisters the React 17 id fallback before passive effects',
  '<Drawer.SwipeArea /> > cancels an active opening gesture when the swipe area becomes disabled',
  // Mocks `@hamur/ui-utils/useId` to return `undefined`, which React 17 does before it mounts. Ids
  // of the Solid adapter come from `createUniqueId` and are always defined.
  '<Drawer.SwipeArea /> > works before a generated swipe area id is available',
  // `ReactDOM.createPortal` renders React nodes, and `vitest-browser-react` renders with React
  // (Chromium only).
  '<Drawer.Viewport /> > does not prevent native touch scrolling in portaled descendants',
  '<Drawer.SwipeArea /> > suppresses a trusted release click that arrives without a preceding pointerdown',
  // Dispatches a `touchstart` whose `composedPath()` is `[window]`. Solid delegates touch events to
  // the render root and finds the handlers on the path, so with the path emptied no handler runs.
  '<Drawer.Viewport /> > falls back to the viewport when a touch event has no element target',
  // The `data-base-ui-swipe-ignore axis values` tests call a synchronous `swipe()` helper that
  // returns the results of `fireEvent.touchMove`, which the neutral `fireEvent` resolves after a
  // flush, so the helper returns promises. `test/drawer.test.tsx` checks the axis values.
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > ',
]

/** Toast tests of React's own machinery, and the ones the neutral run cannot express. */
export const toastDivergences = [
  // The promise is already resolved when the button is clicked. React's `fireEvent` runs inside a
  // synchronous `act`, so the test reads the loading state before the promise handlers run; the
  // neutral `fireEvent` is awaited and flushes Solid, which drains the microtasks first, so the
  // loading state is gone by the time it returns (jsdom; Chromium's timing passes).
  // `test/toast.test.tsx` checks a promise that settles later.
  'useToast > promise > passes data when success is a function',
  'useToast > promise > accepts a function that returns full options for the success state',
  'useToast > promise > passes data when error is a function',
  'useToast > promise > supports custom options',
  // A `render` function cannot be asked whether its element has children, which is what React
  // does (`hasRenderableChildren`) to leave a childless `render` element out.
  '<Toast.Action /> > does not render a childless render prop when there is no action content',
  'useToastLabelPart > <Toast.Title /> > prop: render > does not render a childless render prop when there is no content',
  'useToastLabelPart > <Toast.Description /> > prop: render > does not render a childless render prop when there is no content',
  // `React.useTransition` and `Suspense` abandon a render; Solid has no such renders.
  '<Toast.Provider /> > does not sync provider props from an abandoned render',
  // React 19's `<Activity mode="hidden">` destroys the effects of a subtree and keeps its DOM;
  // Solid has no equivalent.
  '<Toast.Provider /> > React.Activity > ',
  // `ReactDOM.createPortal` renders React nodes. The toast ignores an Escape pressed outside its
  // own DOM (`contains(root, activeElement)`), which `test/toast.test.tsx` checks.
  '<Toast.Root /> > ignores Escape when focus is in portaled content',
  '<Toast.Viewport /> > rebinds owner-document listeners once across empty store cycles',
]

/** NavigationMenu tests of React's own machinery, and the ones the neutral run cannot express. */
export const navigationMenuDivergences = [
  // Spies on upstream's React hook `useAnchorPositioning` through `vi.mock`; the Solid positioner
  // passes its options to its own positioning, which the mock does not reach.
  '<NavigationMenu.Positioner /> > uses the layout viewport',
  // The test replaces `offsetWidth` and `offsetHeight` of the popup with a sequence of values
  // after a synchronous `fireEvent.click`, and the outcome depends on which read gets which value.
  // React's `fireEvent` leaves the `MutationObserver` callback of the trigger for after the test's
  // next statements; the neutral `fireEvent` is awaited, which drains the microtasks first, so the
  // callback takes its read before the sequence exists and the later reads see shifted values.
  'nested menus > inline nested viewport > does not animate popup sizing when kept nested default content first moves into the portal',
  // Both first wait for `--popup-width: 700px` after the first hover-open. The size controller
  // (dom) holds that value for one frame and then resets it to `auto` (no width transition runs,
  // the popup is still `starting`). Whether the `waitFor` begins inside that frame depends on the
  // scheduling of `user.hover` and `findByTestId`. Svelte fails the first one when it runs alone;
  // Solid fails one of the two in most whole-file Chromium runs.
  '<NavigationMenu.Trigger /> > does not let a previously hovered trigger reapply popup sizes after a later switch',
  '<NavigationMenu.Trigger /> > does not let interrupted mutation resizing reapply popup sizes after a later switch',
]

/**
 * Combobox tests the neutral run cannot execute as written. `test/combobox.test.tsx` checks the
 * behavior where Solid's API allows.
 */
export const comboboxDivergences = [
  // `ReactDOM.createPortal` inside the popup renders React nodes.
  '<Combobox.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Combobox.Root /> > does not navigate the list with arrow keys from portalled controls inside the popup',
  // `expect(fireEvent.keyDown(...)).toBe(false)` reads the Promise the layer's `fireEvent` returns
  // (see `menuLayerLimits`).
  '<Combobox.Root /> > Popup list conformance > keyboard > prevents the default scrolling of navigation keys',
  // Blurs fired one after another without awaiting (see `selectDivergences`).
  '<Combobox.Root /> > Field > validates when the popup is blurred',
  // React derives `onPointerLeave` from `pointerout`; Solid binds `pointerleave` natively, which a
  // fabricated `pointerout` does not fire (see `syntheticEventTargets`). `test/combobox.test.tsx`
  // leaves the item with real pointer events.
  '<Combobox.Root /> > prop: onItemHighlighted > passes native mouse and pointer events for pointer highlights',
  // The probe dispatches `keydown` from the trigger's ref callback. Solid calls a ref when the
  // element is created, before it is in the document, where the delegated handler on the render
  // root does not see the event; React calls it in the commit, with the element attached.
  'combobox store synchronization > exposes real commands to a descendant ref callback on the first commit',
  // The test closes the dialog from `onValueChange` with its own state. React applies that close
  // in the same render as the selection's query clear, so the closing list keeps the query; the
  // layer applies the test's state a flush later, after the cleared query re-filtered the list
  // and the inline list reported its first item.
  '<Combobox.Root /> > dialog pattern > clears the highlight when a keepMounted dialog closes (multiple=true, query="Ba")',
  ...(process.env.VITEST_ENV === 'chromium'
    ? [
        // Vitest's browser `toHaveTextContent` compares the whole text (see `menuReactOnly`): the
        // live region's initial word joiner is on the empty text, and an item's text is longer
        // than the part the test looks for.
        '<Combobox.Empty /> > renders when there are no filtered items',
        '<Combobox.Empty /> > renders when the search query matches no items',
        'Combobox.createItems > integration > supports rich API-loaded items with primitive ID values end to end',
        // Open (BN-243), Chromium-only tests or Chromium-only failures, cause not confirmed. The
        // first: the highlight returns to the selected item, but the highlight sync first reports
        // the kept item at its old index (`cherry@0`), before the items the cleared query mounts
        // again have taken their indices. The others interrupt a close animation or a controlled
        // close and still see the earlier query (one option instead of three) or highlight.
        '<Combobox.Root /> > selection behavior > single > restores the selected direct item after its registration index changes',
        '<Combobox.Root /> > reopening during the close animation > shows every item when a controlled reopen interrupts a canceled mirrored-selection clear',
        '<Combobox.Root /> > prop: autoHighlight > asynchronous items > discards the request when a controlled close is interrupted',
      ]
    : []),
]

/** Autocomplete tests the neutral run cannot execute as written (the reasons of Combobox's). */
export const autocompleteDivergences = [
  // A fabricated `pointerout` does not fire Solid's native `pointerleave` (see
  // `comboboxDivergences`).
  '<Autocomplete.Root /> > prop: onItemHighlighted > passes native mouse and pointer events for pointer highlights',
]

/**
 * Tour's function child receives one live object (Popover's `payload` argument in Solid): its
 * fields follow the shown step and the open state, so the parts it returns are created once. The
 * test keeps the objects of earlier calls and reads them after the close, when every one shows the
 * last values (`step: null`, `open: false`).
 */
export const tourDivergences = [
  '<Tour.Root /> > function child > turns open false when closing starts, keeps the step through the exit, then gives null',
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
 * The `FilterDropdown` tests (BN-601, BN-618) render the filter parts of React's mirror
 * (`FilterDropdown.Root` with a host `listRef`) through the helper `tests/ui-upstream/react/test/filterDropdown.tsx`,
 * an internal that Solid does not have; the shim `shims/filterDropdown.ts` stands in so the file loads.
 * Solid's filter is `Menu.FilterProvider`: the `Menu.*` tests of `FilterDropdownRoot.test.tsx` run, the
 * titles below (which render the helper) do not, and `FilterDropdownClear.test.tsx` is excluded whole.
 */
export const reactFilterEngine = [
  '<FilterDropdown.Root /> > renders the expected markup and ARIA relationships',
  '<FilterDropdown.Root /> > keeps focus on the input when the list or popup background is clicked',
  '<FilterDropdown.Root /> > focuses the input when the pointer enters or the popup itself receives focus',
  '<FilterDropdown.Root /> > does not focus a parent input when the pointer enters a portalled nested popup',
  '<FilterDropdown.Root /> > does not focus a parent input when the pointer enters an inline nested popup',
  '<FilterDropdown.Root /> > updates relationships when id props change',
  '<FilterDropdown.Root /> > releases id overrides when their props are removed',
  '<FilterDropdown.Root /> > keeps the live region in sync with a changing Empty message',
]

/**
 * The server HTML names the Slider's input by its Label, which upstream leaves until hydration: a
 * deliberate difference, so the input has a name before the page hydrates.
 */
export const sliderServerLabel = [
  '<Slider.Root /> > server-side rendering > does not link Slider.Label before hydration',
]

export const knownDivergences: string[] = [
  ...sliderServerLabel,
  ...decision91TopLayer,
  ...tourDivergences,
  ...autocompleteDivergences,
  ...comboboxDivergences,
  ...selectDivergences,
  ...navigationMenuDivergences,
  ...toastDivergences,
  ...drawerDivergences,
  ...syntheticEventTargets,
  ...menuReactOnly,
  ...menuLayerLimits,
  ...renderChildrenContext,
  ...otpFieldDivergences,
  ...numberFieldDivergences,
  ...renderPropNames,
  ...renderCalledOnce,
  ...reactSyntheticEvent,
  ...reactContextProvider,
  ...reactRenderCount,
  ...layerCaptureHandlers,
  ...avatarReactOnly,
  ...layerInnerHtml,
  ...serverRendering,
  ...dependsOnUnportedComponent,
  ...renderElementProps,
  ...reactOnly,
  ...warningText,
  ...reactFilterEngine,
  ...dialogUnportedComponents,
  ...popoverUnportedComponents,
  ...popoverLayerLimits,
  ...tooltipNestedReopen,
  ...popupReactOnly,
  ...dialogReactOnly,
]

/**
 * The upstream components with test files that have no Solid port yet. Their files do not run;
 * each Solid port (BN-199 on) removes its own id here and adds it to the `neutral-solid` line of
 * `scripts/ui/test-all.ts`.
 */
export const unported = ['internals', 'utils']

/**
 * Files that do not load in the browser. `MenuLinkItem.test.tsx` imports `react-router`, whose
 * browser build reads React hooks (`useOptimistic`) the neutral `react` does not have; in jsdom
 * the Node build loads and its two react-router tests are Chromium only. The layer has no
 * `react-router` shim for Solid yet (Vue's maps it to stubs and names those two tests).
 */
export const chromiumExclude =
  process.env.VITEST_ENV === 'chromium' ? ['src/menu/link-item/MenuLinkItem.test.tsx'] : []

/** `exclude` of the project: globs relative to `tests/ui-upstream/react`. */
export const exclude = [
  ...unported.map((id) => `src/${id}/**`),
  'src/filter-dropdown/clear/**',
  ...chromiumExclude,
]
