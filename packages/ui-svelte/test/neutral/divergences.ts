/**
 * Upstream tests the Svelte neutral run does not execute, by reason. A name is a fragment of the
 * full test name (`<Field.Root /> > prop: validate > title`); it skips every test that contains it,
 * so a title that also covers runnable behavior is written with its describe path.
 */

/** Menu filter parts. */
export const menuFilter = [
  // Renders ScrollArea, which has no Svelte port.
  'always highlights the first item when mounted inside an opened dialog',
  // A Server Component render element (`react.lazy`).
  'points aria-controls at the id of a server-created render element',
  // Counts render-callback calls; Svelte re-runs a render snippet on its own schedule.
  'does not rerender unaffected items when the highlight moves',
  // Read a prop of the `render` element before it renders (the popup's `aria-label`, the list's
  // `aria-label` or empty `id`). A Svelte `render` is a snippet, so its props are opaque.
  'uses an explicit label from the popup render element',
  'keeps a list label supplied through a render element',
  'omits aria-controls when the list renders with an explicitly empty id',
  // Read a filtered-out item's text from its children. The item renders nothing then, and a
  // snippet's text can only be read by rendering it, which would mount its components again.
  'matches the new children of an item that changed while it was filtered out',
  'matches a render element whose text changed while the item was filtered out',
  're-filters an item whose rendered text changes while it is hidden',
]

/**
 * The `*.react17.test.tsx` files mock `SafeReact.useId` to `undefined`, as React 17 has no
 * `useId`: the server markup has no generated ids, and they arrive in an effect after hydration.
 * That does not apply to Svelte, whose ids come from `$props.id()` on the server and in the
 * hydration alike (`test/server-rendering.svelte.test.ts` checks they match); the mock does not
 * reach them, so the assertions that the ids are absent fail.
 */
export const react17IdFallback = ['with the React 17 id fallback']

/** Field and Form tests of React-only API. */
export const fieldReactOnly = [
  // React 19's `<Activity mode="hidden">` keeps a subtree's DOM and destroys its effects; Svelte
  // has no equivalent (an `{#if}` removes the DOM).
  '<Field.Root /> > keeps an explicit control id while the subtree is hidden',
  '<Field.Root /> > keeps the group label suppressed while its subtree is hidden',
  '<Field.Root /> > preserves label association without looping when a control is unmounted and remounted',
  '<Field.Root /> > preserves a non-native label association when a control is unmounted and remounted',
  // Reads `useFieldRootContext().validation.commit`, a React context hook of upstream's internals,
  // from a test-file component; the Svelte field state lives in a Svelte context.
  '<Field.Root /> > prop: validateDebounceTime > keeps the published error when async validation rejects',
  // Renders part of the form through `ReactDOM.createPortal`, which takes React nodes.
  '<Form /> > keeps the registration-order focus fallback stable across disconnected trees',
]

/** Shared popup suite tests of React itself. */
export const popupReactOnly = [
  // Counts `React.Profiler` commits to check that the open completes in the commit that mounts
  // the popup; Svelte has no commits to count.
  'is called on open in the commit that mounts the popup',
]

/** Menu, ContextMenu and Menubar tests of React's own machinery. */
export const menuReactOnly = [
  // Calls the React hook `useMenubarContext` from upstream's internals.
  '<Menubar /> > throws when the menubar context is missing',
  // Spy on upstream's React hook `useAnchorPositioning` through `vi.mock`; the Svelte positioner
  // passes its options to the dom positioning, which the mock does not reach.
  'enables lazy flipping for a filter menu',
  'leaves lazy flipping off for a plain menu',
  'uses the dropdown default for a context menu',
  'uses the dropdown default for a menubar menu',
  'uses the popup default for a submenu',
  'uses the collisionAvoidance prop over the default',
  'uses the layout viewport for a root context menu',
  'disables cross-axis shifting when side collision avoidance is flip',
  'preserves explicit context-menu placement and offsets',
  'uses the visual viewport for a context menu submenu',
  // A `StoreInspector` reads the handle's store with React's `useSyncExternalStore`.
  'opens from each trigger, an item, and both external buttons',
  // React fires `onPointerLeave` from a `pointerout` event and hands that event to the
  // highlight; a Svelte item listens to `pointerleave`, which a dispatched `pointerout` is not.
  'passes native mouse and pointer events for pointer highlights',
  // Read the root's store through `useMenuRootContext`, a React context hook of upstream's
  // internals, from a test-file component.
  'releases the subscriptions a submenu adds to its parent store when it unmounts',
  'releases them under StrictMode',
  'notifies submenu subscribers when shared parent state changes under StrictMode',
  'preserves real trigger registration, initially present=',
  'follows a submenu trigger id change',
]

/** Popover tests that render a component with no Svelte port (Toolbar). */
export const popoverUnportedComponents = ['<Popover.Popup /> > inside a toolbar > ']

/**
 * Tooltip and Dialog tests that hold back the hydration of a detached trigger with a suspending
 * component (`throw promise` inside `React.Suspense`). Svelte hydrates the whole tree at once and
 * has no boundary that waits for a thrown promise; the thrown promise reaches the test run as an
 * unhandled rejection. The detached-trigger hydrations without a suspension run.
 */
export const suspendedHydration = [
  'keeps a default-open root open until its detached trigger hydrates',
  'keeps the server snapshot stable when the root closes before a delayed trigger hydrates',
]

/** Tooltip tests of React's rendering and event timing. */
export const tooltipReactOnly = [
  // React renders a discrete event's update before the event finishes dispatching; Svelte applies
  // the store change to the DOM in a microtask, so the popup is not there while the `mouseenter`
  // listeners still run.
  '<Tooltip.Root /> > hover changes > commits a hover open while the hover event is dispatched',
  // Upstream passes because StrictMode replays the mounting popup's effects, and the replayed
  // cleanup of `useHoverPopupInteraction` cancels the pending reopen timer; Svelte mounts once,
  // so the timer fires after the outside open and reports a hover open.
  'nested tooltips > should not re-announce an open outer tooltip when the pending reopen fires',
  // Svelte delegates `mouseover` to the root and walks `composedPath()` to find the handlers; with
  // the path emptied the outer trigger's handler never runs. A real event always has a path while
  // it is dispatched.
  'nested tooltips > falls back to the event target when the composed path is empty',
]

/** Dialog and AlertDialog tests of React's own machinery. */
export const dialogReactOnly = [
  // Read the root's store through `useDialogRootContext`, a React context hook of upstream's
  // internals, from a test-file component (its `openchange` events, its `useState` selectors).
  'prop: onOpenChange > emits a single internal openchange when closing on Escape',
  'prop: onOpenChange > does not emit internal openchange when an Escape close is canceled',
  '<AlertDialog.Root /> > handle-backed roots > enforces alert dialog state for handle-backed roots',
  // `React.Suspense` with `React.lazy`.
  'should not throw "Maximum update depth exceeded" when Suspense boundary is outside Portal',
  // A render that `React.useTransition` abandons; Svelte has no transitions that discard a render.
  'does not attach a replacement root store from an abandoned transition render',
  // Constructs upstream's React `DialogStore` class and checks its passive-effect timing.
  '<Dialog.Root /> > reports nested drawer counts before passive effects',
]

/**
 * Tests that run only in the browser (`skipIf(isJSDOM)`), so the jsdom run never reached them.
 */
export const browserOnly = [
  // Render a component with no Svelte port; each fails with "<X> has no port".
  'opens on delayed hover when rendered as a disabled toolbar button', // Toolbar
  'dismisses on first outside click after NumberField scrub interaction', // NumberField
  'keeps focus trapped when dialog content contains a non-scrollable scroll area', // ScrollArea
  // Mounts its own React root with `ReactDOMClient.createRoot`.
  'keeps a default-open root open while a detached trigger migrates after the initial commit',
  // Render a `react-router` tree (`MemoryRouter`, `Link`), React components with no Svelte form.
  '<Menu.LinkItem /> > rendering links > react-router <Link> activates with Enter and Space',
  '<Menu.LinkItem /> > rendering links > does not navigate when Space is pressed during an active typeahead session',
  // Expects two render calls per highlight change because StrictMode renders twice; Svelte runs a
  // render snippet once (the items whose state did not change are not re-run, as upstream asserts).
  'perf: does not rerender menu items unnecessarily',
]

/** Toggle and ToggleGroup tests that read a React name or render a component with no Svelte port. */
export const toggleGroupDivergences = [
  // The `render` snippet gets the props under Svelte's attribute names (`tabindex`), the test reads
  // `tabIndex`. `test/toggle-group.svelte.test.ts` checks `tabindex` of a rendered toggle.
  '<Toggle /> > prop: render > should pass composite props',
  // Renders Toolbar (no Svelte port); runs in a browser only.
  'preserves selection and roving focus when nested in Toolbar.Group',
]

/**
 * CheckboxGroup tests that render a checkbox through `ReactDOM.createPortal`, which takes React
 * nodes. `test/checkbox-group.svelte.test.ts` keeps the assertions with a fixture that moves the
 * rendered elements into the container.
 */
export const checkboxPortals = [
  'includes a context-portaled checkbox without native form association',
  'includes a group fully portaled outside the form element',
  'includes a portaled checkbox explicitly associated with the Form',
  'validates and focuses required portaled checkboxes within the form',
  'ignores a checkbox portaled into another form without a form attribute',
]

/** Checkbox tests of React's synthetic events and rendering; they run in a browser only. */
export const checkboxReactOnly = [
  // Read `event.nativeEvent.submitter` of React's synthetic submit event; a Svelte handler gets the
  // native event. `test/checkbox.svelte.test.ts` reads `event.submitter`.
  '<Checkbox.Root /> > Form > submits the form when Enter is pressed while focused',
  '<Checkbox.Root /> > Form > submits the form with Enter when readOnly',
  '<Checkbox.Root /> > Form > submits the form once with Enter when rendered as a native button',
  '<Checkbox.Root /> > Form > submits to an external form with Enter when `form` is provided',
  // An ancestor's keydown handler expects `event.defaultPrevented` to be false after the checkbox
  // cancelled the native Enter behavior; React's synthetic flag stays false, a native event's is
  // true at once. The opt-out by `preventDefault()` in the ancestor is kept in the translation.
  '<Checkbox.Root /> > Form > does not submit the form with Enter when an ancestor prevents default',
  // Counts `React.Profiler` commits; the translation counts DOM mutation batches.
  '<Checkbox.Indicator /> > animations > removes all indicators in a single commit when multiple checkboxes are unchecked',
]

/**
 * RadioGroup test that renders a radio through `ReactDOM.createPortal`, which takes React nodes.
 * `test/radio-group.svelte.test.ts` keeps the assertions with a fixture that moves the rendered
 * elements into the container.
 */
export const radioGroupPortals = [
  'includes a context-portaled radio without native form association in onFormSubmit',
]

/** Avatar tests that replace React's image-status hook module. */
export const avatarReactOnly = [
  // `vi.mock('../image/useImageLoadingStatus')` swaps the status of upstream's React hook module.
  // The Svelte image gets its status from `preloadImage` of `@hamur/ui-dom`, which the mock
  // does not reach; `test/avatar.svelte.test.ts` drives the same states through `window.Image`.
  '<Avatar.Fallback /> > should not render the children if the image loaded',
  '<Avatar.Fallback /> > shows the fallback when a loaded image is unmounted',
  '<Avatar.Fallback /> > regression > keeps only one of image or fallback mounted when switching to image',
]

/** Progress and Meter tests of a function child with two arguments. */
export const rangeReactOnly = [
  // `Value` takes a snippet with two parameters, `(formattedValue, value)`. The neutral tree
  // renders a function child as a snippet that forwards only its first argument, so the raw
  // `value` is `undefined`; `test/progress.svelte.test.ts` and `test/meter.svelte.test.ts` check
  // both arguments with a real snippet.
  '<Progress.Value /> > prop: children > it accepts a render function > numerical value',
  '<Progress.Value /> > prop: children > it accepts a render function > indeterminate value',
  '<Meter.Value /> > prop: children > accepts a render function',
  '<Meter.Value /> > prop: children > passes updated arguments to the render function when value changes',
]

/** Collapsible tests of React's own machinery. */
export const collapsibleReactOnly = [
  // React 19's `<Activity mode="hidden">` tears down a subtree's effects and keeps its DOM and
  // state; Svelte has no equivalent (an `{#if}` removes the DOM).
  '<Collapsible.Panel /> > React.Activity > ',
  '<Collapsible.Panel /> > interrupted beforematch opens > restores the inline transition duration when an instant open is interrupted',
  // The `render` function puts `props.children`, a Svelte snippet, in the tree as a child node;
  // the neutral test tree renders a snippet only as the `children` of a component.
  '<Collapsible.Panel /> > CSS transitions > keeps the measured size when an open animation finishes during a close commit',
  // The check needs the closing `data-ending-style` and its running transition in one poll after
  // `await user.click()`. With `BASE_UI_ANIMATIONS_DISABLED` on, they last for one frame. React's
  // `act` holds back the commit of the frame-deferred ending state until the click settles, so
  // the poll starts as it appears; Svelte applies it at once and it is gone by then. Covered by
  // the neighbouring beforematch tests and `test/collapsible.svelte.test.ts`.
  '<Collapsible.Panel /> > interrupted beforematch opens > restores the transition duration before the first close after a beforematch open',
]

/** NumberField tests that read React's synthetic events or its own machinery. */
export const numberFieldDivergences = [
  // The assertions are kept in `test/number-field.svelte.test.ts` without React's dev warning
  // `Received NaN for the value attribute` (`toErrorDev`), which Svelte does not have.
  '<NumberField.Input /> > does not report a change when blurring a NaN value',
  // `focus` and `blur` are not cancelable DOM events: a consumer's `preventDefault()` leaves
  // `event.defaultPrevented` false, where React's synthetic event reports it as prevented.
  '<NumberField.Input /> > consumer-prevented defaults > does not mark the field focused when the focus default is prevented',
  '<NumberField.Input /> > consumer-prevented defaults > does not reformat, touch, or commit on blur when the blur default is prevented',
  // React's `onChange` is the native `input` event; the test's `onChange` on the input is the
  // native `change` event, which the part does not listen to. The Svelte spelling (`oninput`) is in
  // `test/number-field.svelte.test.ts`.
  '<NumberField.Input /> > consumer-prevented defaults > ignores a change whose native default was already prevented',
  // `fireEvent.keyDown(...)` is called in a `forEach` callback, which the layer does not await, so
  // the test reads a Promise where upstream reads the boolean. The assertions are kept in
  // `test/number-field.svelte.test.ts`.
  // React 19's `<Activity mode="hidden">` tears down a subtree's effects and keeps its DOM and
  // state; Svelte has no equivalent (an `{#if}` removes the DOM).
  '<NumberField.ScrubArea /> > React.Activity > ',
  '<NumberField /> > should allow navigation keys and not prevent their default behavior',
  '<NumberField /> > does not prevent native caret movement for Home/End without min/max',
  '<NumberField /> > does not swallow non-printing keys it does not handle',
]

/** Slider tests of React's own machinery, and ones the Svelte spelling changes. */
export const sliderDivergences = [
  // The `render` function drops `props.ref`, which holds React's merged ref. A Svelte ref is an
  // attachment in the spread props, so `ref={null}` beside the spread cannot drop it.
  '<Slider.Control /> > degrades safely when a custom render function drops the control ref',
  // Renders part of the tree through `ReactDOM.createPortal`, which takes React nodes. The
  // assertions are kept in `test/slider.svelte.test.ts`, which moves the label into a shadow root.
  '<Slider.Label /> > focuses the thumb in its shadow root when the outer document has a matching ID',
  '<Slider.Label /> > focuses a thumb in the light DOM from a label in a shadow root',
  // `Value` takes a snippet with two parameters, `(formattedValues, values)`. The neutral tree
  // renders a function child as a snippet that forwards only its first argument;
  // `test/slider.svelte.test.ts` checks both arguments with a real snippet.
  '<Slider.Value /> > prop: children > accepts a render function',
]

/** OTPField tests that read React's synthetic events or its own machinery. */
export const otpFieldDivergences = [
  // `focus` and `blur` are not cancelable DOM events: a consumer's `preventDefault()` leaves
  // `event.defaultPrevented` false, where React's synthetic event reports it as prevented.
  '<OTPField.Input /> > allows a composed focus handler to prevent internal focus state',
  '<OTPField.Input /> > allows a composed blur handler to preserve internal focus state',
  // The slots are keyed (`key={OTP_LENGTH - length + index}`) so the leading ones unmount; the
  // neutral test tree has no keys. Translated with a keyed `{#each}` in `test/otp-field.svelte.test.ts`.
  '<OTPField.Root /> > interactions > external value changes > keeps focus on the tab stop when leading slots unmount as the value is cleared',
  // Portal the root or the inputs with `ReactDOM.createPortal`, which takes React nodes. Translated
  // by moving the elements to the body in `test/otp-field.svelte.test.ts`.
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the root is portaled through render',
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the inputs are portaled',
]

/** Toolbar tests the Svelte port cannot run. */
export const toolbarDivergences = [
  // Dispatches a key on a portaled popup and expects the toolbar-side parent to hear a key the
  // popup does not stop (`F1`). React's synthetic events bubble through a portal to its React
  // parent; a DOM event from the body-level popup never reaches the toolbar, so there is nothing
  // for the popup to stop, and nothing for the parent to hear.
  '<Menu.Popup /> > stops toolbar navigation keys without blocking ordinary key events',
  // A popup portaled into the toolbar: the Toolbar takes its keys on its root element, and the
  // popup's slot handler is delegated to the document, so it stops the key after the toolbar moved.
  'Menu inside a Toolbar > moves the highlight on ArrowDown in the open popup and leaves the toolbar focus alone',
]

/** Tabs tests the Svelte port cannot run. */
export const tabsDivergences = [
  // React `Suspense` and `use`.
  '<Tabs.Panel /> > Suspense integration > renders a panel that suspends when opened with the boundary outside the root',
  // React's dev warning matcher (`toErrorDev`); `test/tabs.svelte.test.ts` checks the message and
  // that the honored selection stays.
  '<Tabs.Root /> > disabled tabs > continues honoring an initially disabled explicit defaultValue after defaultValue changes',
  // Renders a react-router `Link`, a React component.
  '<Tabs.Tab /> > prop: nativeButton > renders a react-router Link',
]

/** Accordion tests the Svelte port cannot run. */
export const accordionDivergences = [
  // React 19's `<Activity mode="hidden">` keeps a subtree's DOM and destroys its effects; Svelte
  // has no equivalent (an `{#if}` removes the DOM).
  '<Accordion.Panel /> > React.Activity > does not replay open keyframe animations from inline styles when revealing a panel opened by the user',
]

/** ScrollArea tests the Svelte port cannot run. */
export const scrollAreaDivergences = [
  // Dispatch a `pointerover` (React derives `onPointerEnter` from it; the DOM's `pointerenter` is
  // what a Svelte listener hears) with a faked `composedPath()`. The same hover is checked with
  // `pointermove` and `pointerenter` in `test/scroll-area.svelte.test.ts`.
  '<ScrollArea.Scrollbar /> > data-hovering attribute > adds [data-hovering] when the synthetic pointer target differs from the native path',
  // Dispatch a `pointerdown` on the scrollbar with a faked `composedPath()` that starts at the
  // thumb. Svelte's delegated handlers walk that same path, so the thumb's own handler runs too
  // (React's synthetic bubbling follows the fiber tree of the real target). A press on the real
  // thumb is checked in `test/scroll-area.svelte.test.ts`.
  '<ScrollArea.Scrollbar /> > track pointer down > ignores thumb clicks when the native path differs from the synthetic target',
]

/** Drawer tests of React's own machinery, and the ones the neutral run cannot express. */
export const drawerDivergences = [
  // React delivers a keydown from the portaled popup to the `onKeyDown` of the component that
  // renders the portal; a Svelte portal is not below that element in the DOM. The popup's own
  // `stopPropagation()` for composite keys is checked in `test/drawer.svelte.test.ts`.
  '<Drawer.Popup /> > stops composite navigation keys from escaping the popup',
  // Layout effects run before passive effects in React, and the tests compare the order in which a
  // callback and a passive effect run (a layout-phase effect, a StrictMode replay, the React 17
  // `useId` fallback). Svelte has one effect phase after the DOM update.
  '<Drawer.Popup /> > reports nested presence and frontmost height before passive effects',
  '<Drawer.Root /> > reports and unregisters a controlled drawer before passive effects',
  '<Drawer.Root /> > reports and unregisters a default-open drawer in Strict Mode before passive effects',
  '<Drawer.Root /> > reports and unregisters the React 17 id fallback before passive effects',
  '<Drawer.SwipeArea /> > cancels an active opening gesture when the swipe area becomes disabled',
  '<Drawer.Viewport /> > clears provider and backdrop swipe state during layout teardown',
  // Mocks `@hamur/ui-utils/useId` to return `undefined`, which React 17 does before it mounts.
  // Ids of the Svelte adapter come from `$props.id()` and are always defined.
  '<Drawer.SwipeArea /> > works before a generated swipe area id is available',
  // Select a range of the first child of an element holding text (`range.setEnd(text.firstChild,
  // 5)`). A Svelte element that renders its text through a snippet starts with an empty text node
  // (an anchor), so the offset is out of bounds. The same behaviors are checked in
  // `test/drawer.svelte.test.ts` with text the template owns.
  '<Drawer.Viewport /> > clears text selection on swipe start',
  '<Drawer.Viewport /> > preserves text selection outside the popup when a swipe starts',
  '<Drawer.Viewport /> > does not clear text selection on touch swipe start',
  '<Drawer.Viewport /> > does not start swiping when adjusting contenteditable selection handles',
  '<Drawer.Viewport /> > does not start swiping when adjusting regular text selection handles',
  // `ReactDOM.createPortal` renders React nodes.
  '<Drawer.Viewport /> > does not prevent native touch scrolling in portaled descendants',
  // Dispatches a `touchstart` whose `composedPath()` is `[window]`. Svelte delegates touch events
  // to the root and finds the handlers on the path, so with the path emptied no handler runs (the
  // known difference about an emptied path).
  '<Drawer.Viewport /> > falls back to the viewport when a touch event has no element target',
  // The `data-base-ui-swipe-ignore axis values` tests call a synchronous `swipe()` helper that
  // returns the results of `fireEvent.touchMove`, which the neutral `fireEvent` resolves after a
  // flush. Translated, with the results awaited, in
  // `test/upstream/DrawerViewport.axis.svelte.test.ts`.
  '<Drawer.Viewport /> > data-base-ui-swipe-ignore axis values > ',
]

/** Toast tests of React's own machinery, and the ones the neutral run cannot express. */
export const toastDivergences = [
  // The test tree matches the children of a list by position, so the element of a toast is
  // created again when a toast is added before it, while these tests keep hold of the elements
  // they got before the list changed. React keeps an element by its key, as the keyed `{#each}` of
  // `test/toast.svelte.test.ts` does.
  'useToast > prop: limit > marks toasts as limited when the limit is exceeded',
  'useToast > prop: limit > preserves limited state when upserting a limited toast',
  '<Toast.Positioner /> > --toast-index > keeps the DOM index while a toast animates out',
  '<Toast.Root /> > keeps stacking intact when re-adding an ending toast among other toasts',
  '<Toast.Viewport /> > real browser input > moves focus to the next toast when the closed toast adds one in onClose',
  '<Toast.Viewport /> > focus management > skips toasts animating out when tabbing into the viewport',
  '<Toast.Viewport /> > focus management > moves focus past toasts animating out when one is closed',
  // The promise is already resolved when the button is clicked. React's `fireEvent` runs inside a
  // synchronous `act`, so the test reads the loading state before the promise handlers run; every
  // Svelte flush drains the microtasks first, so the loading state is gone by the time the
  // awaited `fireEvent` returns. A promise that settles later is checked in
  // `test/toast.svelte.test.ts`.
  'useToast > promise > passes data when success is a function',
  'useToast > promise > accepts a function that returns full options for the success state',
  'useToast > promise > passes data when error is a function',
  'useToast > promise > supports custom options',
  // A `render` snippet cannot be asked whether its element has children, which is what React does
  // (`hasRenderableChildren`) to leave a childless `render` element out.
  '<Toast.Action /> > does not render a childless render prop when there is no action content',
  'useToastLabelPart > <Toast.Title /> > prop: render > does not render a childless render prop when there is no content',
  'useToastLabelPart > <Toast.Description /> > prop: render > does not render a childless render prop when there is no content',
  // `React.useTransition` and `Suspense` abandon a render; Svelte has no such renders.
  '<Toast.Provider /> > does not sync provider props from an abandoned render',
  // React 19's `<Activity mode="hidden">` destroys the effects of a subtree and keeps its DOM;
  // Svelte has no equivalent (an `{#if}` removes the DOM).
  '<Toast.Provider /> > React.Activity > ',
  // `ReactDOM.createPortal` renders React nodes. The toast ignores an Escape pressed outside its
  // own DOM (`contains(root, activeElement)`), which `test/toast.svelte.test.ts` checks.
  '<Toast.Root /> > ignores Escape when focus is in portaled content',
  '<Toast.Viewport /> > rebinds owner-document listeners once across empty store cycles',
]

/** NavigationMenu tests of React's own machinery, and the ones the neutral run cannot express. */
export const navigationMenuDivergences = [
  // Spies on upstream's React hook `useAnchorPositioning` through `vi.mock`; the Svelte positioner
  // passes its options to the dom positioning, which the mock does not reach.
  '<NavigationMenu.Positioner /> > uses the layout viewport',
  // The test replaces `offsetWidth` and `offsetHeight` of the popup with a sequence of values
  // after a synchronous `fireEvent.click`, and the outcome depends on which read gets which value.
  // React's `fireEvent` leaves the `MutationObserver` callback of the trigger for after the test's
  // next statements; the neutral `fireEvent` is awaited, which drains the microtasks first, so the
  // callback takes its read before the sequence exists and the later reads see shifted values.
  'nested menus > inline nested viewport > does not animate popup sizing when kept nested default content first moves into the portal',
]

/**
 * Select tests the neutral run cannot execute as written:
 *
 * - `ReactDOM.createPortal` inside the popup, which takes React nodes.
 * - A close with no `Select.Popup`: upstream's `.not.toBeVisible()` passes for anything that is
 *   not `visibility: hidden`, and the neutral layer's stricter `.not` sees the positioner that
 *   stays mounted (as upstream's does).
 * - The popup is blurred by events fired one after another: React's `fireEvent` does not yield
 *   between them, so the focus manager's inside-the-tree flag set by the second blur is still up
 *   when the microtask of the first one reads it, and the second blur closes the popup. The
 *   neutral `fireEvent` flushes after each event, and the second blur reads the flag.
 * - A synchronous helper fires `mouseMove` and reads the arrow's `data-visible` at once; Svelte
 *   applies the store change to the DOM in a microtask.
 * - A ref callback that a re-render replaces: the test tree hands a component's ref through
 *   `bind:ref`, so the new callback runs from the item's attachment effect, which Svelte runs
 *   after the root synchronized its props in that flush. React calls ref callbacks in the commit,
 *   before the root's layout effect.
 * - A ref callback that a re-render replaces never receives `null`: the same `bind:ref` tree
 *   hands the element to the new callback, and a generated part writes `ref` when its element
 *   binds and unbinds, not when the binding changes. The old callback has no call to end.
 */
export const selectDivergences = [
  '<Select.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Select.Item /> > should select the item and close popup when clicked',
  '<Select.Root /> > Field > validates when the popup is blurred',
  '<Select.ScrollArrow /> > reflects scrollability on the up arrow when the popup has no registered items',
  '<Select.ScrollArrow /> > reflects scrollability on the down arrow when the popup has no registered items',
  'select store synchronization > synchronizes an updated disabled prop after descendant ref callbacks',
  '<Select.GroupLabel /> > updates explicit and generated ids independently of ref churn',
]

/**
 * Combobox and Autocomplete tests the neutral run cannot execute as written:
 *
 * - `ReactDOM.createPortal` inside the popup, and a root mounted with `ReactDOMClient.createRoot`,
 *   which take React nodes.
 * - The popup is blurred by events fired one after another (see `selectDivergences`): the neutral
 *   `fireEvent` flushes after each event, and the second blur reads the focus manager's flag.
 */
export const comboboxDivergences = [
  '<Combobox.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Combobox.Root /> > does not navigate the list with arrow keys from portalled controls inside the popup',
  '<Combobox.Positioner /> > should not lock body scroll when controlled value={[]} triggers a re-render',
  '<Combobox.Root /> > Field > validates when the popup is blurred',
]

/** Composite tests that hold on to an element across a list change. */
export const compositeDivergences = [
  // The test tree matches the children of a list by position, so inserting `X` before the tab
  // stop creates the elements of `A`, `B` and `C` again: the stop's element is gone and the stop
  // stays at its index, on `A`, without a `none` request. React keeps an element by its key; with
  // a keyed `{#each}` the Svelte Root keeps the stop on `B` and reports `none` for index 2.
  '<Composite.Root /> > prop: onHighlightedIndexChange > reports an item inserted before the tab stop with none and a base-ui event',
  '<Composite.Root /> > prop: onHighlightedIndexChange > keeps the stale index when none is canceled',
  '<Composite.Root /> > registry > keeps the tab stop on its element when an item is inserted before it',
]

/** Clipboard tests of the server markup a Svelte part writes before its children run. */
export const clipboardDivergences = [
  // Svelte's server render writes the Trigger's opening tag and attributes before its children
  // run, so the Trigger cannot know its text there without rendering the children a second time
  // through `svelte/server`, which would put the server renderer in client bundles. The server
  // writes `aria-label` = `labels.copy` (Rating Clear's rule) and the browser corrects it once
  // mounted; "is the Trigger’s text and the Label when the Trigger has text, with no aria-label"
  // checks the mounted name.
  '<Clipboard /> > server rendering > writes no aria-label on a Trigger with text',
]

/** QR Code tests of the server markup a Svelte part writes before its children run. */
export const qrCodeDivergences = [
  // As Clipboard's Trigger: the server writes the DownloadTrigger's opening tag before its
  // children run, so it writes `aria-label` = `labels.download` and the browser removes it once
  // mounted; "names a DownloadTrigger with text by its text, with no aria-label" checks the
  // mounted name.
  '<QrCode /> > server rendering > writes no aria-label on a DownloadTrigger with text',
]

/** Splitter tests of what a React Root reads from its children. */
export const splitterDivergences = [
  // The React Root collects its Panels' props from `children` to share what `defaultSize` leaves
  // on the server. A Svelte Root's children are a snippet it can only render once, in order, so a
  // Panel without a size renders what the Panels before it left (40, 60, 60 here) until the first
  // layout after mount; "shares what defaultSize leaves evenly among the other panels" checks the
  // shares then.
  '<Splitter.Root /> > server rendering > renders an even share of what defaultSize leaves on the server',
]

export const infiniteScrollDivergences = [
  // The test layer's `Tree.svelte` renders an array of nodes with an unkeyed `{#each}`, so a
  // prepend recreates the Articles at the shifted indexes and the recorded Article is gone. A
  // keyed `{#each}` in an app keeps them, as React's `key` does.
  '<InfiniteScroll /> in a layout > the start side > keeps the first visible Article within 1 px of where it was after a prepend, with the browser’s scroll anchoring',
  '<InfiniteScroll /> in a layout > the start side > keeps the first visible Article within 1 px of where it was after a prepend, without it',
]

export const logDivergences = [
  // The same unkeyed `{#each}`: with lines added above or the oldest gone, each Item shows another
  // line in place of moving. `log-idioms.svelte.test.ts` checks these cases with a keyed one.
  '<Log /> > unread > counts only the new Items when the oldest go in the same update',
  '<Log /> > the place while released, overflow-anchor auto > keeps ',
  '<Log /> > the place while released, overflow-anchor none > keeps ',
]

export const searchHighlightDivergences = [
  // The same unkeyed `{#each}`: with a line added above, the match's text node shows another line.
  // `search-highlight-idioms.svelte.test.ts` checks this case with a keyed one.
  '<SearchHighlight /> > on a clock > changing content > keeps the current match when text comes before and after it',
]

export const messageThreadDivergences = [
  // The same unkeyed `{#each}`: a message that goes or comes before another creates that one's
  // element again, without its focus. `message-thread-idioms.svelte.test.ts` has a keyed one.
  '<MessageThread /> > keys and focus > gives the focus of a removed message to the next message',
  '<MessageThread /> > keys and focus > moves no focus for messages that come',
  '<MessageThread /> > older messages through InfiniteScroll, with no Feed > loads at the start, holds the place and keeps the focus',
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

/**
 * A snippet's text cannot be read before it renders:
 * `truncate="middle"` takes the string as `text`.
 */
export const truncatedTextDivergences = [
  '<TruncatedText /> > truncate="middle" > reads a string child without the `text` prop',
]

export const knownDivergences = [
  ...truncatedTextDivergences,
  ...sliderServerLabel,
  ...decision91TopLayer,
  ...infiniteScrollDivergences,
  ...logDivergences,
  ...searchHighlightDivergences,
  ...messageThreadDivergences,
  ...compositeDivergences,
  ...splitterDivergences,
  ...clipboardDivergences,
  ...qrCodeDivergences,
  ...comboboxDivergences,
  ...selectDivergences,
  ...navigationMenuDivergences,
  ...toastDivergences,
  ...drawerDivergences,
  ...scrollAreaDivergences,
  ...accordionDivergences,
  ...tabsDivergences,
  ...toolbarDivergences,
  ...otpFieldDivergences,
  ...sliderDivergences,
  ...numberFieldDivergences,
  ...toggleGroupDivergences,
  ...radioGroupPortals,
  ...checkboxReactOnly,
  ...checkboxPortals,
  ...collapsibleReactOnly,
  ...rangeReactOnly,
  ...avatarReactOnly,
  ...browserOnly,
  ...dialogReactOnly,
  ...popoverUnportedComponents,
  ...suspendedHydration,
  ...tooltipReactOnly,
  ...menuFilter,
  ...react17IdFallback,
  ...fieldReactOnly,
  ...popupReactOnly,
  ...menuReactOnly,
]
