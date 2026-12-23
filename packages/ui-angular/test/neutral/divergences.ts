// Issue numbers in this file are mui/base-ui's: the test titles are upstream's.
/**
 * Upstream tests the Angular neutral run does not execute, by reason. A name is a fragment of the
 * full test name (`<Menu.List /> > keys > title`); it skips every test that contains it, so a title
 * that also covers runnable behavior is written with its describe path.
 */

/**
 * Field tests that hide a subtree with React's `Activity`, which keeps it mounted but hidden; the
 * neutral layer has no counterpart. One of them renders a Select, which is not in question here.
 */
export const reactActivity = [
  'keeps an explicit control id while the subtree is hidden',
  'keeps the group label suppressed while its subtree is hidden',
  'preserves a non-native label association when a control is unmounted and remounted',
  'preserves label association without looping when a control is unmounted and remounted',
]

/**
 * A directive cannot replace or wrap its host element, so a `render` callback, or a render element
 * that is a component producing a wrapper (`<div><button /></div>`), has no equivalent.
 */
export const renderCallbacks = [
  'shows the highlighted emoji in the ActiveEmoji part',
  'renders a customized root element with a function',
  'renders a customized root element with an element',
  'should pass the ref to the custom component',
  'should merge the rendering element ref with the custom component ref',
  'forwards custom props to the customized element defined with a function',
  'avoids rerendering for uncontrolled input changes',
  'does not warn when the render function returns no element',
  'reflects disabled state on the item',
  // `render={<Select.Root />}` and the like as the render element of a Fieldset: another part.
  'passes disabled to rendered Base UI roots',
  'renders once per keystroke for controlled input changes',
  'passes size, collapsed, disabled and orientation to a Panel’s render function',
  'renders the app’s link component through render and hands it aria-current',
  // `IndicatorText` writes the Indicator's text from its state through `render`; the plain text
  // variant ("ignores the plain text inside the aria-hidden Indicator") runs.
  'ignores the text inside the aria-hidden Indicator',
  'renders the Indicator’s content from the state through render',
]

/** React-only API: `ReactDOM.createPortal`, a React hook imported from `@hamur/ui-utils`, a React context hook. */
export const reactOnly = [
  'allows mount-time imperative validation before the fallback id is assigned',
  'keeps the published error when async validation rejects',
  'keeps the registration-order focus fallback stable across disconnected trees',
]

/** The warning names the React prop `htmlFor`; the Angular attribute is `for` (`warnOnLabelMismatch` takes the name). */
export const warningText = ['errors if nativeLabel=true but ref is not a label']

/**
 * Dialog tests that exercise React itself: `React.Profiler` commit counts, `React.Suspense` with
 * `React.lazy`, a suspended transition render, render counts of triggers through a render
 * callback, and the passive-effect timing of the `DialogStore` class imported from React's source.
 */
export const dialogReactOnly = [
  'is called on open in the commit that mounts the popup',
  'reports nested drawer counts before passive effects',
  'does not attach a replacement root store from an abandoned transition render',
  'should not throw "Maximum update depth exceeded" when Suspense boundary is outside Portal',
  'does not re-render inactive triggers',
]

/**
 * The test reads the root's store through `useDialogRootContext` (a React context hook) from a
 * child component. Translated by hand in `test/dialog.test.ts`, with the same assertions.
 */
export const dialogHandwritten = [
  'emits a single internal openchange when closing on Escape',
  'does not emit internal openchange when an Escape close is canceled',
]

/**
 * Dialog tests that nest in a Menu through a part as the render element
 * (`<Menu.Item render={trigger} />`): a directive cannot replace its host.
 */
export const dialogRenderElements = [
  'should not close the parent menu when Escape is pressed in a nested dialog',
  'returns focus to the menu trigger when a detached dialog trigger unmounts',
]

/**
 * Menubar tests that only React can run, or that the programmatic renderer cannot express.
 * `test/menubar.test.ts` covers the first and the last four with templates.
 */
export const menubarDivergences = [
  // Calls the React hook `useMenubarContext`; `test/menubar.test.ts` calls `injectMenubarContext`.
  '<Menubar /> > throws when the menubar context is missing',
  // A consumer's `onClick` on a disabled item is a native listener (see `menuConsumerHandlers`).
  'disables menu items while the menubar is disabled',
  // The payload fixtures change a part's `data-testid` with the payload (`File` to `View`). The
  // renderer writes props as static attributes, which a part reads once when it is created
  // (README, "Attributes written statically in the template are read once"), so the next write of
  // the part's props restores the old test id. A template binds them with `[attr.data-testid]`,
  // which the part leaves alone; the smoke tests do that.
  'when using detached triggers > closeOnClick on nested items behavior > should respect closeOnClick on nested items when the menu was opened on hover',
  'when using multiple contained triggers > closeOnClick on nested items behavior > should respect closeOnClick on nested items when the menu was opened on hover',
  'when using detached triggers > correctly opens new menu on hover after clicking on its trigger and entering from hover (#2222)',
  'when using multiple contained triggers > correctly opens new menu on hover after clicking on its trigger and entering from hover (#2222)',
]

/**
 * Menu tests built on a `render` callback or a part as the render element
 * (`render={<Dialog.Trigger />}`): a directive cannot replace its host, and render counts have no
 * meaning without one.
 */
export const menuRenderCallbacks = [
  'does not start an entry phase when initially open',
  'should support GroupLabel when RadioGroup is rendered as Group',
  'does not re-render an inactive trigger when the list mounts',
  'keeps the menu and dialog open when pressing Shift+Tab inside a nested dialog',
  'does not re-render the trigger while navigating the list',
  'perf: does not rerender menu items unnecessarily',
  'starts each opening once (controlled=',
  'passes the same state object while nothing it holds changes',
  'does not apply the trigger-change instant to a hover close after switching triggers',
  'does not restore the trigger-change instant when a controlled close commits late',
  'does not restore the trigger-change instant after a hover close has started',
  'keeps pending focus in a nested dialog when the pointer leaves the triggering menu item',
  'keeps focus in a nested alert dialog popup when the pointer leaves the triggering menu item',
]

/**
 * Menu tests of React's own machinery: `useMenuRootContext` and store subscription counts,
 * `useSyncExternalStore` through a store inspector, `ReactDOM.flushSync`, `vi.mock` of the React
 * hook, a child effect that runs before the root's, the first `mouseup` listener in React's effect
 * order, and React firing `onPointerLeave` from a `pointerout` event. The ones with a behavior to
 * check are in `test/menu.translated.test.ts`, with the same assertions.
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
  'opens from each trigger, an item, and both external buttons',
  'highlights the first item when the items render a microtask after a keyboard opening',
  'passes native mouse and pointer events for pointer highlights',
  'releases the subscriptions a submenu adds to its parent store when it unmounts',
  'releases them under StrictMode',
  'notifies submenu subscribers when shared parent state changes under StrictMode',
  'ignores a request made before the root has mounted',
  'preserves real trigger registration',
  'follows a submenu trigger id change',
  'removes the hover mouseup listener when unmounted before mouseup',
]

/**
 * A consumer's `(click)` on a directive's host is a native listener that the directive cannot gate,
 * so upstream's "a disabled item does not call `onClick`" does not hold. The item itself does not
 * activate: `test/menu.test.ts` and `test/menu.translated.test.ts` assert that.
 */
export const menuConsumerHandlers = [
  'can be focused but not interacted with when disabled',
  'can be focused but not interacted with when a radio group is disabled',
  'can be focused but not interacted with when individual items are disabled',
  'does not activate a disabled item',
  'does not close or activate items when controlled open',
  'focuses a disabled item on drag release without activating it',
  'does not activate a highlighted disabled item with Enter',
]

/** Menu filter tests that only React can run. */
export const menuFilterReactOnly = [
  // React 17's `useId` fallback (the `.react17` files), which has no Angular counterpart.
  'omits partial ids during SSR and wires relationships after hydration',
  'with the React 17 id fallback',
  // A Server Component render element (`react.lazy`).
  'points aria-controls at the id of a server-created render element',
  // Count render-callback calls and renders of the trigger.
  'does not rerender unaffected items when the highlight moves',
  'renders the trigger as often as a plain menu on mount',
  // `Menu.Empty` creates its content and hides it while items match, where React mounts it only
  // when the list is empty: the effect of the function component inside it runs.
  'never mounts the Empty children while items match',
  // Renders ScrollArea through a render callback.
  'always highlights the first item when mounted inside an opened dialog',
  // Spies on React's `useAnchorPositioning` through `vi.mock`; the positioner passes
  // `lazyFlip: 'placement'` to the dom positioning instead.
  'enables lazy flipping for a filter menu',
]

/**
 * A `disabled` attribute on an element with a directive is that directive's input, so a natively
 * disabled element needs `[attr.disabled]`. Translated in `test/menu.translated.test.ts`.
 */
export const menuNativeDisabled = [
  'skips a natively disabled item during keyboard navigation',
  'should warn when a disabled element is detected via render prop with JSX element',
  'skips natively disabled items in text navigation',
]

/** `aria-hidden={undefined}` removes a built-in attribute in React; a template has no way to write an absent attribute. */
export const menuAbsentAttribute = ['allows overriding aria-hidden']

/** Menu.LinkItem tests that render a React `react-router` tree, which has no Angular counterpart. */
export const menuReactRouter = [
  'react-router <Link> activates with Enter and Space',
  'does not navigate when Space is pressed during an active typeahead session',
]

/**
 * AlertDialog tests that need React: a render callback that counts renders (a directive cannot
 * replace its host) and a child that reads the root's store through `useDialogRootContext`.
 * The second is translated by hand in `test/alert-dialog.test.ts`, with the same assertions.
 */
export const alertDialogReactOnly = [
  'does not re-render inactive detached triggers when the popup opens and closes',
  'enforces alert dialog state for handle-backed roots',
]

/**
 * A Popconfirm test that cannot run as written: it gives Confirm a `render` function that reads
 * the pending state (a directive cannot replace its host). `test/popconfirm.test.ts` covers it
 * (Confirm's `data-pending`).
 */
export const popconfirmDivergences = ['gives a render function of Confirm the pending state']

/** The Trigger is the template's element, a `button`: a directive cannot replace its host. */
export const citationDivergences = [
  '<Citation /> > markup > renders a Trigger of an unknown source as a span',
]

/** Popover tests that render a Toolbar through a `render` element (translated in `test/toolbar.test.ts`). */
export const popoverUnportedComponents = [
  'does not relay composite keys from the popup to the toolbar',
  'keeps composite keys working inside the popup content',
]

/**
 * Popover tests built on a `render` callback: callbacks that record the state of every render
 * (`instant`, transition status), a component rendered inside the popup's render function (its
 * effect order relative to the root's is the subject), and render functions that keep the first
 * `ref` they were given, and a `Popover.Close` rendered as a `Tooltip.Trigger` through a render
 * callback (one element carrying two parts). A directive cannot replace its host. A Tour function
 * child that records the state of every render: with no exit animation to wait for (animations are
 * disabled in the tests, and jsdom has no `getAnimations`), the exit ends in the change detection
 * pass in which `open` turned false, and Angular runs every effect of that pass before the child
 * reads the Root's signals, so no read sees `open: false` with the step kept. React renders between.
 */
export const popoverRenderCallbacks = [
  'keeps the trigger when closing with a tooltip trigger close button',
  'remains anchored to the trigger when closing from a tooltip trigger close',
  'starts each opening once when the popup is kept mounted',
  'does not apply the trigger-change instant to a non-hover close after switching triggers',
  'does not apply the trigger-change instant after switching back to the original trigger',
  'does not restore the trigger-change instant after a reopen on the same trigger',
  'does not apply the trigger-change instant to a prop-driven close after a switch',
  'clears the active trigger when a popup part calls `unmount` as a controlled close renders',
  'hands off hover between detached triggers when the rendered component retains a stale ref',
  'keeps registration on the attached store when a stale-ref component swaps its host node',
  'turns open false when closing starts, keeps the step through the exit, then gives null',
]

/**
 * A `vitest/browser` real-input test that presses the next key straight after opening with Enter.
 * React renders the popup within the key press; the Angular popup mounts after it, so its initial
 * focus lands on the next frame, after the following Shift+Tab has already left the trigger.
 * The keyboard toggling itself is covered by the other `PopoverTrigger` keyboard tests.
 */
export const popoverRealInputTiming = [
  'should toggle closed with Enter or Space when rendering a <div>',
]

/** Tooltip tests that render `Toolbar.Button` as the trigger's `render` element: one host with two parts. Translated in `test/toolbar.test.ts`. */
export const tooltipUnportedComponents = [
  'opens on delayed hover when rendered as a disabled toolbar button',
]

/**
 * Server rendering of a detached trigger (`renderToString`). The parts match upstream: the root
 * attaches to its handle only once mounted, and the trigger reads the handle's closed
 * `serverStore` on the server and in the render that hydrates, so the server renders it closed
 * (the first three pass their assertions on the server markup). What fails is the layer: these
 * hold the server's trigger
 * across `hydrate`, where this layer renders new nodes; two suspend the trigger
 * (`React.Suspense`), and one renders a trigger with `ReactDOMServer` and hydrates it with
 * `hydrateRoot`. `test/ssr.test.ts` covers the hydration on templates, where Angular claims the
 * server's trigger (`hydrates a detached ... trigger from the stable fallback store`).
 */
export const detachedTriggerServerRendering = [
  'hydrates a detached trigger from the stable fallback store',
  'keeps the server snapshot stable when the root closes before a delayed trigger hydrates',
  'keeps a default-open root open until its detached trigger hydrates',
  'keeps an open root open when ownership moves to a trigger that has not hydrated',
]

/** A Tooltip test that mounts its own tree with `ReactDOMClient.createRoot` outside `act`. */
export const tooltipReactRoot = [
  'keeps a default-open root open while a detached trigger migrates after the initial commit',
]

/**
 * A `disabled` attribute on an element with a directive is that directive's input, so the render
 * element `<button disabled>` disables the tooltip trigger itself; a natively disabled trigger
 * needs `[attr.disabled]`. Translated in `test/tooltip.test.ts`.
 */
export const tooltipNativeDisabled = [
  'should switch to a rendered disabled button trigger when trigger hover is enabled',
]

/**
 * Tooltip tests of React's rendering order. React commits the open a `mouseenter` caused before
 * the event's later listeners run; Angular applies it in the next change detection pass. And the
 * pending hover reopen of an outer trigger is only cancelled because StrictMode replays the
 * mounting popup's effects (the replayed cleanup of `useHoverPopupInteraction` clears the timer);
 * without StrictMode React reports the reopen too.
 */
export const tooltipReactOnly = [
  'commits a hover open while the hover event is dispatched',
  'should not re-announce an open outer tooltip when the pending reopen fires',
]

/**
 * Avatar.Image tests that pass a `render` callback: a directive cannot replace its host. The
 * source attributes are written after the other props (`test/avatar.test.ts` checks the order the
 * host's attributes are set in).
 */
export const avatarRenderCallbacks = [
  'does not override source props in a render callback',
  'applies the source props after the ones configuring the request',
  'keeps the status reported by an element that does not forward a ref',
]

/**
 * Avatar.Fallback tests that stub upstream's `useImageLoadingStatus` hook with `vi.mock` to make
 * the image `loaded`: that module is React's own and the Angular image part does not use it.
 * Translated in `test/avatar.test.ts` with a mocked `window.Image`, same assertions.
 */
export const avatarMockedHook = [
  '<Avatar.Fallback /> > should not render the children if the image loaded',
  '<Avatar.Fallback /> > shows the fallback when a loaded image is unmounted',
  '<Avatar.Fallback /> > regression > keeps only one of image or fallback mounted when switching to image',
]

/**
 * Server rendering tests (`renderToString`) that expect hydration to keep the server's elements:
 * they hold one across `hydrate` (the Progress, Meter and Slider values, the QR Code's Frame),
 * focus it before (an `autoFocus` control, a focused Skip Nav Link), or count on it having painted (a cached Avatar image,
 * Chromium only, and the Image Cropper's Image, which the test loads before `hydrate`).
 * This layer creates its elements itself, so hydrating renders new ones; `test/ssr.test.ts`
 * hydrates templates, where Angular claims the server's nodes.
 */
export const hydrationKeepsNodes = [
  'hydrates directly inside Root without a mismatch, then uses the runtime locale',
  'hydrates inside a Suspense boundary without a mismatch, then uses the runtime locale',
  'should sync focused state when autoFocus is used with SSR',
  'does not replay the enter animation for a cached image on hydration',
  'hydrates the server markup without a change, a warning or an error, and equals a client render',
  'renders the Toggle with visibility hidden on the server and shows it after hydration',
  'hydrates without a mismatch, a warning or an error, keeping the Input element',
  'renders the Clear with visibility hidden on the server and shows it after hydration',
  '<ImageCropper.Root /> > server rendering > hydrates without a mismatch, a warning or an error, then mounts the Area',
  '<ImageCropper.Root /> > server rendering > counts an image already complete at hydration',
  'hydrates without an error or a warning, keeping the Frame and its path',
  '<SkipNavLink /> > hydration > is revealed at mount when it is already focused at hydration',
  '<DataTable /> > server rendering > keeps the server’s cells when it hydrates',
  '<Splitter.Root /> > server rendering > keeps the server’s Separators when it hydrates',
  '<SaveBar /> > server rendering and hydration > hydrates without a mismatch, then counts what was typed before',
  'is at its end: false, for a reader who scrolled before hydration',
]

/**
 * Collapsible.Panel tests that pass a `render` callback to remove or replace the panel element:
 * a directive cannot replace its host.
 */
export const collapsibleRenderCallbacks = [
  'unmounts a panel that mounts after the close has already entered the ending phase',
  'finishes closing when the render function removes the panel element',
  'keeps the measured size when an open animation finishes during a close commit',
  'animates on reopen after an initially open panel is removed by the render function',
]

/**
 * Collapsible.Panel tests of `React.Activity`, which hides a subtree and tears its effects down
 * while keeping state: Angular has no such component.
 */
export const collapsibleReactActivity = [
  'does not replay open transitions when revealing an initially open panel',
  'does not replay open transitions when revealing a panel opened by the user',
  'does not replay open keyframe animations when revealing an initially open panel',
  'does not replay open keyframe animations when revealing a panel opened by the user',
  'does not replay open keyframe animations from inline styles when revealing a panel opened by the user',
  'restores the inline transition duration when an instant open is interrupted',
]

/**
 * The useRender tests that pass a `render` function (`(props, state) => <span {...props} />`):
 * `useRender` applies props to the host element of a directive, which cannot be replaced.
 * Translated in `test/use-render.test.ts`, assertions kept for what is expressible: the class the
 * template wrote stays when `className` is unspecified, and every ref receives the element.
 */
export const useRenderRenderFunctions = [
  'render props does not overwrite className in a render function when unspecified',
  'refs are handled as expected',
]

/**
 * Checkbox tests the neutral layer cannot run. The Indicator's conformance tests wrap it in
 * `CheckboxRootContext.Provider`, a React context with no counterpart (the Angular indicator reads
 * its root through the element injector): translated in `test/checkbox.test.ts` with a real root,
 * same assertions.
 */
export const checkboxDivergences = [
  '<Checkbox.Indicator /> > Base UI component API',
  // Counts the commits of a `React.Profiler`. Translated: all indicators leave together.
  'removes all indicators in a single commit when multiple checkboxes are unchecked',
  // Chromium only. They read `event.nativeEvent.submitter` of a `<form onSubmit>`, and a native
  // listener gets the browser's event. The one with an ancestor's `keydown` also reads
  // `defaultPrevented` there: React's synthetic flag stays false when the checkbox cancels the
  // browser's Enter default, the native flag cannot. All translated in `test/checkbox.test.ts`.
  '<Checkbox.Root /> > Form > submits the form when Enter is pressed while focused',
  '<Checkbox.Root /> > Form > does not submit the form with Enter when an ancestor prevents default',
  '<Checkbox.Root /> > Form > submits the form with Enter when readOnly',
  '<Checkbox.Root /> > Form > submits the form once with Enter when rendered as a native button',
  '<Checkbox.Root /> > Form > submits to an external form with Enter when `form` is provided',
]

/**
 * CheckboxGroup tests the neutral layer cannot run. Three portal a checkbox or the group with `ReactDOM.createPortal` (translated with a template
 * moved to another container). One gives the root's element an `id` through the render element
 * (`render={<span id="rendered" />}`); on a part, `id` is the hidden input's id (as upstream's
 * `id` prop), and a static `id` attribute on the host is that input's value, so the root's own id
 * cannot be overridden from the template (README).
 */
export const checkboxGroupDivergences = [
  '<CheckboxGroup /> > Form values > includes a context-portaled checkbox without native form association',
  '<CheckboxGroup /> > Form values > includes a group fully portaled outside the form element',
  '<CheckboxGroup /> > Form values > includes a portaled checkbox explicitly associated with the Form',
  // Chromium only:
  '<CheckboxGroup /> > Form > validates and focuses required portaled checkboxes within the form',
  '<CheckboxGroup /> > Form > ignores a checkbox portaled into another form without a form attribute',
  'useCheckboxGroupParent > keeps a rendered child id in aria-controls (nativeButton=false)',
  // Clicks the checkboxes in a `forEach` callback and reads the parent straight after. The
  // neutral layer flushes asynchronously and only awaits statement-level `fireEvent` calls, so the
  // read comes before the render React's `act` would have made. Translated with the flush in
  // `test/checkbox-group.test.ts` ("starts each click from the value the previous one set").
  'useCheckboxGroupParent > should update the values array when a child checkbox is clicked',
]

/**
 * SegmentGroup tests the neutral layer cannot run as written. The renderer subscribes to every
 * output a part definition names, so a Root without `onValueChange` still has a `valueChange`
 * listener; translated in `test/segment-group.test.ts`. On the server Angular's RadioGroup gives
 * the checked radio the tab stop (`tabindex="0"`), and rows 32 and 52 follow the framework's
 * RadioGroup.
 */
export const segmentGroupDivergences = [
  // The renderer always subscribes to `valueChange`, so "no handler" cannot be expressed.
  '<SegmentGroup /> > warnings > warns when value is set without onValueChange',
  // Angular's RadioGroup server-renders the checked radio with `tabindex="0"`.
  '<SegmentGroup /> > server rendering and hydration > renders the Root, the Items with Week checked, the hidden inputs and a hidden Indicator without variables',
]

/**
 * TransferList tests the neutral layer cannot run as written. The renderer subscribes to every
 * output a part definition names, so a Root without `onValueChange` and a List without
 * `onSelectionChange` still have a listener; translated in `test/transfer-list.test.ts`.
 */
export const transferListDivergences = [
  '<TransferList /> > warnings > warns for value without onValueChange and for selection without onSelectionChange',
]

/**
 * MaskedInput tests the neutral layer cannot run as written. The renderer subscribes to every
 * output a part definition names, so a Root without `onValueChange` still has a listener; the
 * Guide's `render` callback cannot replace the host, and Angular draws the Guide from `typed()`
 * and `remaining()` instead; both translated in `test/masked-input.test.ts`. The layer renders a
 * new Input when hydrating, so a text set in the server's Input is gone; translated in
 * `test/ssr.test.ts` on the Input Angular hydrates.
 */
export const maskedInputDivergences = [
  '<MaskedInput /> > warnings > warns for value without onValueChange',
  '<MaskedInput /> > guide > lets render and plain children replace the two spans, render getting typed and remaining',
  '<MaskedInput /> > server and hydration > conforms a text set in the server-rendered Input before hydration and reports it once with input-change',
]

/** The same new Input when hydrating; translated in `test/ssr.test.ts`. */
export const paymentCardDivergences = [
  '<PaymentCard /> > server and hydration > takes text put in the number before hydration',
]

/**
 * CurrencyInput tests the neutral layer cannot run as written, for Masked Input's reasons. The
 * renderer subscribes to every output a part definition names, so a Root without `onValueChange`
 * still has a listener; the Symbol's `render` callback cannot replace the host, and Angular draws
 * the Symbol from `symbol()` and `side()` instead; both translated in `test/currency-input.test.ts`.
 * The layer renders a new Input when hydrating, so a text typed into the server's Input is gone;
 * translated in `test/ssr.test.ts` on the Input Angular hydrates.
 */
export const currencyInputDivergences = [
  '<CurrencyInput /> > warnings > warns for value without onValueChange, and for a Root with no Input one tick after mount',
  '<CurrencyInput /> > outside symbol > lets children replace the Symbol’s text and render get symbol and side',
  '<CurrencyInput /> > server and hydration > reads a text typed into the server-rendered Input before hydration and reports it once with input-change',
]

/**
 * Month and year tests the neutral layer cannot run as written. The renderer subscribes to every
 * output a part definition names, so a Root without `onValueChange` still has a `valueChange`
 * listener; translated in `test/month-year-picker.test.ts`.
 */
export const monthYearDivergences = [
  '<MonthCalendar /> > warnings > warns for value without onValueChange',
  '<MonthRangeCalendar /> > warnings > warns for value without onValueChange',
  '<YearCalendar /> > warnings > warns for value without onValueChange',
  '<YearRangeCalendar /> > warnings > warns for value without onValueChange',
  '<MonthField /> > warnings > warns for value without onValueChange',
  '<YearField /> > warnings > warns for value without onValueChange',
]

/**
 * TextareaAutosize tests the neutral layer cannot run as written. Angular gives `updateHeight()`
 * through `exportAs: 'hamurTextareaAutosize'`, not an `actionsRef` input (decision 69, row 26), so
 * the `actionsRef` the suite passes is never set; translated in `test/textarea-autosize.test.ts`
 * on the exported directive.
 */
export const textareaAutosizeDivergences = [
  '<TextareaAutosize /> > triggers > keeps the height after a scripted write until actionsRef.current.updateHeight()',
  '<TextareaAutosize /> > triggers > writes nothing on updateHeight() in the native path',
]

/**
 * WeekPicker tests the neutral layer cannot run as written. The hydration case holds the server's
 * Trigger across `hydrate`, where this layer renders new nodes (`hydrationKeepsNodes`); translated
 * in `test/week-picker.test.ts` on the composition Angular hydrates.
 */
export const weekPickerDivergences = [
  '<WeekPicker /> > server > hydrates without a warning or an error and names the Trigger by the label and the week',
]

/**
 * RadioGroup tests the neutral layer cannot run. Two pass a `render` callback or a part as the
 * render element (`render={<RadioGroup />}` on a Fieldset.Root, a `label` wrapping the radio's
 * button): a directive cannot replace its host. In Angular `hamurFieldsetRoot` and `hamurRadioGroup`
 * share one `fieldset`; translated in `test/radio-group.test.ts`. One toggles a static
 * `aria-labelledby` attribute (`{...explicitLabelProps}`); a part reads static attributes once
 * (README), so the precedence that follows is translated without the explicit label. One portals
 * a group with `ReactDOM.createPortal`; translated with a template moved to another container.
 */
export const radioGroupDivergences = [
  '<RadioGroup /> > points inputRef to the first radio input when nativeButton wraps a button',
  '<RadioGroup /> > Fieldset > labels the radio group from the fieldset legend',
  '<RadioGroup /> > Fieldset > updates label precedence without retaining replaced or unmounted IDs',
  '<RadioGroup /> > Form > includes a group fully portaled outside the form element in onFormSubmit',
  // Chromium only:
  '<RadioGroup /> > Form > includes a context-portaled radio without native form association in onFormSubmit',
]

/**
 * ToggleGroup and Toggle tests the neutral layer cannot run. `should pass composite props` passes
 * a `render` function to observe the props (a directive cannot replace its host); it is translated
 * in `test/toggle-group.test.ts`, with the same assertions.
 */
export const toggleGroupDivergences = ['<Toggle /> > prop: render > should pass composite props']

/**
 * NumberField tests the neutral run cannot execute. Each has a translation with the same
 * assertions in `test/number-field.translated.test.ts`.
 */
export const numberFieldDivergences = [
  // `fireEvent` resolves asynchronously here, and these read its boolean result inside a
  // synchronous `forEach` callback, where the loader cannot add an `await`.
  '<NumberField /> > should allow navigation keys and not prevent their default behavior',
  '<NumberField /> > does not prevent native caret movement for Home/End without min/max',
  '<NumberField /> > does not swallow non-printing keys it does not handle',
  // `React.Activity`.
  '<NumberField.ScrubArea /> > React.Activity > does not resume scrubbing when a hidden scrub area is revealed again',
  // React DOM's `Received NaN for the `value` attribute` warning (`toErrorDev`).
  '<NumberField.Input /> > does not report a change when blurring a NaN value',
  // The conformance suite wraps the cursor in `NumberFieldScrubAreaContext.Provider`, a React
  // context. The cursor is translated inside a scrubbing scrub area.
  '<NumberField.ScrubAreaCursor /> > Base UI component API > ref > attaches the ref',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards custom props to the default element',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards custom props to the customized element defined using JSX',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the component',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the render element',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop: className > should apply the className to the root element when passed as a string',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop: render > should merge the rendering element className with the custom component className',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop: render > should merge the rendering element resolved className with the custom component className',
]

/**
 * Slider tests the neutral run cannot execute. The ones with an Angular equivalent have a
 * translation with the same assertions in `test/slider.translated.test.ts`.
 */
export const sliderDivergences = [
  // A `render` function (or a render element that wraps the host) has no equivalent.
  '<Slider.Control /> > degrades safely when a custom render function drops the control ref',
  '<Slider.Thumb /> > settles when the rendered component recreates its merged ref',
  '<Slider.Thumb /> > prop: children > renders the nested input when using the long form render prop',
  // The consumer's listeners are on the host, which the input's events bubble to: `currentTarget` is the host (the part's doc comment).
  '<Slider.Thumb /> > events > focus and blur > forwards focus and blur to the input so `currentTarget` is the input',
  '<Slider.Thumb /> > prop: thumbAlignment > disconnects its ResizeObserver when the slider unmounts during the mount measurement',
  // `ReactDOM.createPortal` into a shadow root (translated).
  '<Slider.Label /> > focuses the thumb in its shadow root when the outer document has a matching ID',
  '<Slider.Label /> > focuses a thumb in the light DOM from a label in a shadow root',
]

/**
 * OTPField tests the neutral run cannot execute. The ones with an Angular equivalent have a
 * translation with the same assertions in `test/otp-field.translated.test.ts`.
 */
export const otpFieldDivergences = [
  // `ReactDOM.createPortal` of the slots (translated) and a root rendered through a `render` function.
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the inputs are portaled',
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the root is portaled through render',
]

/**
 * Toolbar tests the neutral run cannot execute; the ones with an Angular equivalent are translated
 * in `test/toolbar.test.ts` with the same assertions.
 */
export const toolbarDivergences = [
  // The popup is portaled, and React events bubble through a portal to the parent `div`, DOM events
  // do not. Translated with the portal container inside the `div`.
  '<Menu.Popup /> > stops toolbar navigation keys without blocking ordinary key events',
  // `render={<Switch.Root />}` and the like: another part as the `render` element of a
  // `Toolbar.Button` (or `Toolbar.Input`). A directive cannot replace its host, and the layer
  // cannot put two parts on one host; the Angular form is two directives on one element.
  '<Toolbar.Button /> > rendering other Base UI components > Switch >',
  '<Toolbar.Button /> > rendering other Base UI components > Menu >',
  '<Toolbar.Button /> > rendering other Base UI components > Select >',
  '<Toolbar.Button /> > rendering other Base UI components > Dialog >',
  '<Toolbar.Button /> > rendering other Base UI components > AlertDialog >',
  '<Toolbar.Button /> > rendering other Base UI components > Popover >',
  '<Toolbar.Button /> > rendering other Base UI components > Toggle and ToggleGroup > renders toggle and toggle group',
  '<Toolbar.Button /> > rendering other Base UI components > Toggle and ToggleGroup > handles interactions',
  '<Toolbar.Button /> > rendering other Base UI components > Toggle and ToggleGroup > disabled state',
  '<Toolbar.Input /> > rendering NumberField >',
]

/**
 * Tabs tests the neutral run cannot execute. The ones with an Angular equivalent are translated
 * in `test/tabs.test.ts` with the same assertions.
 */
export const tabsDivergences = [
  // A `render` callback that reads the state, or a rendered component that recreates its ref: a
  // directive cannot replace its host. The first is translated (the directive's `state`).
  '<Tabs.Indicator /> > exposes null active tab state when the selected value has no matching tab',
  '<Tabs.Tab /> > prop: nativeButton > settles when the rendered component recreates its merged ref',
  // React Router's `Link` is a React component.
  '<Tabs.Tab /> > prop: nativeButton > renders a react-router Link',
  // `render={<button disabled />}`: the layer passes the element's `disabled` to the directive's
  // input (a disabled but focusable tab), where React keeps it a native attribute. Translated
  // with `[attr.disabled]`.
  '<Tabs.List /> > keyboard navigation > skips a natively disabled tab in a single keypress',
  // A `React.Suspense` boundary around a suspending panel.
  '<Tabs.Panel /> > Suspense integration >',
  // The `toErrorDev` matcher, for React's warning about a changed `defaultValue`. Translated
  // without the warning, which Angular's inputs have no equivalent for.
  '<Tabs.Root /> > disabled tabs > continues honoring an initially disabled explicit defaultValue after defaultValue changes',
  // Chromium only. `render` callbacks that read the state a part renders with (a spy on the
  // panels, the tab, the indicator): a directive cannot replace its host. Translated with the
  // `data-activation-direction` attributes, which carry the same value, and a count of the
  // indicator's style writes.
  '<Tabs.Root /> > activation direction > should set the `data-activation-direction` attribute on the tabs root with orientation=',
  '<Tabs.Root /> > activation direction > should update `data-activation-direction` on programmatic value changes with orientation=',
  '<Tabs.Root /> > activation direction > should compute correct direction when adding and selecting a new tab in one controlled update',
  '<Tabs.Root /> > activation direction > should compute correct direction on final render when adding and selecting a new tab in one controlled update with out of order string values',
  '<Tabs.Tab /> > state > exposes tab activation direction through the render prop',
  '<Tabs.Indicator /> > rendering > perf: single tab resize does not fan out excessive indicator rerenders',
]

/**
 * Accordion tests the neutral run cannot execute. The ones with an Angular equivalent are
 * translated in `test/accordion.test.ts` with the same assertions.
 */
export const accordionDivergences = [
  // Chromium only. A `render` callback that records the state the item renders with: a directive
  // cannot replace its host. Translated with the item's `data-open` and `data-hidden` attributes.
  '<Accordion.Item /> > state > does not report hidden=true after the item has started opening',
]

/**
 * ScrollArea tests the neutral run cannot execute. The hovering one is translated in
 * `test/scroll-area.test.ts` with the native events.
 */
export const scrollAreaDivergences = [
  // A custom `render` callback that does not forward its ref: a directive owns its element.
  '<ScrollArea.Content /> > supports a custom content renderer that does not forward its ref',
  '<ScrollArea.Scrollbar /> > supports a custom scrollbar renderer that does not forward its ref',
  // React simulates `onPointerEnter` from a dispatched `pointerover` (and its composed path); the
  // native `pointerenter` is not fired by one.
  '<ScrollArea.Scrollbar /> > data-hovering attribute > adds [data-hovering] when the synthetic pointer target differs from the native path',
]

/**
 * Drawer tests the neutral run cannot execute. The behavior of each is checked in
 * `test/drawer.test.ts` where the Angular API can express it.
 */
export const drawerDivergences = [
  // React events bubble from a portaled popup to its React parent; DOM events do not (Menu and
  // Popover have the same difference).
  'stops composite navigation keys from escaping the popup',
  // A `render` callback that returns no element, or replaces the host: a directive owns its element.
  'does not throw when a popup render function produces no element',
  'cancels an active opening gesture when the swipe area becomes disabled',
  // `ReactDOM.createPortal` renders React nodes.
  'does not prevent native touch scrolling in portaled descendants',
  // Mocks `useId` to return `undefined` (React 17): ids come from a module counter here.
  'works before a generated swipe area id is available',
  // Mocks `isVirtualClick` of React's own module; the swipe area calls the dom function.
  'allows a later pointerless virtual click to dismiss when the release has no click',
  // They collect `fireEvent.touchMove(...)` results synchronously (`expect(swipe(...)).toEqual([true])`);
  // `fireEvent` is asynchronous here and returns promises.
  'touch swipes from elements with the drawer axis value',
  'hands cross-axis drags in',
  'does not swipe or settle snap points while a marked cross-axis target handles the drag',
  'does not swipe or settle snap points while a scrollable cross-axis target handles the drag',
  'still swipes down drawers from elements with the cross-axis value',
  'still swipes right drawers from elements with the cross-axis value',
  'keeps an ancestor that ignores all directions in effect over a nested axis value',
  // They order a layout effect against passive effects (`useIsoLayoutEffect` against `useEffect`
  // cleanups, Strict Mode double effects, a React 17 id fallback).
  'reports and unregisters a controlled drawer before passive effects',
  'reports and unregisters a default-open drawer in Strict Mode before passive effects',
  'reports and unregisters the React 17 id fallback before passive effects',
  'clears provider and backdrop swipe state during layout teardown',
  // It orders the child's height report against React's passive-effect phase, which Angular has no equivalent for.
  'reports nested presence and frontmost height before passive effects',
]

/**
 * Toast tests the neutral run cannot execute. The first group has no Angular equivalent; the
 * promise tests are translated in `test/toast.test.ts` with a promise the test resolves itself.
 */
export const toastDivergences = [
  // React's `Suspense` renders a child that throws a promise and abandons the render.
  '<Toast.Provider /> > does not sync provider props from an abandoned render',
  // React's `Activity` hides a subtree without unmounting it.
  '<Toast.Provider /> > React.Activity',
  // A `render` callback replaces the element of a Title or Description; a directive cannot.
  'useToastLabelPart > <Toast.Title /> > prop: render',
  'useToastLabelPart > <Toast.Description /> > prop: render',
  // `ReactDOM.createPortal` renders React nodes into another container.
  '<Toast.Root /> > ignores Escape when focus is in portaled content',
  '<Toast.Viewport /> > rebinds owner-document listeners once across empty store cycles',
  // The error names the Angular function (`injectToastManager`), not React's hook.
  '<Toast.Positioner /> > throws a descriptive error when rendered outside <Toast.Provider>',
  '<Toast.Viewport /> > throws a descriptive error when rendered outside <Toast.Provider>',
  // `fireEvent.click(...)` is not awaited upstream, so a promise that is already resolved settles
  // after the assertion on the loading state; the neutral layer awaits the click, which runs the
  // promise callbacks first.
  'useToast > promise > passes data when success is a function',
  'useToast > promise > passes data when error is a function',
  'useToast > promise > accepts a function that returns full options for the success state',
  'useToast > promise > supports custom options',
  // `simulateSwipe` is a plain function that fires its pointer events without awaiting, so the
  // assertion right after it runs before Angular renders; translated with awaited events in
  // `test/toast.test.ts` (Chromium only, as upstream's).
  '<Toast.Root /> > swipe behavior > dismisses toast when swiped',
  '<Toast.Root /> > swipe behavior > allows swiping in multiple directions when specified',
  '<Toast.Root /> > clears swipe state when re-adding a swipe-dismissed toast',
  // The neutral renderer re-inserts keyed siblings when a toast is added in front of them, which
  // blurs the focused toast; Angular's `@for` moves nothing here (checked in `test/toast.test.ts`).
  '<Toast.Viewport /> > real browser input > moves focus to the next toast when the closed toast adds one in onClose',
  // The part snapshots the attributes written on its element when it is created; the neutral
  // renderer writes a changed `data-testid` of the same element to the DOM, and the part writes
  // the snapshot back when the toast changes.
  'useToast > prop: limit > preserves limited state when upserting a limited toast',
]

/**
 * NavigationMenu tests the neutral run cannot execute.
 */
export const navigationMenuDivergences = [
  // Spies on React's `useAnchorPositioning` through `vi.mock` and reads the parameters of its last
  // call; the Angular positioner passes `shift: { rootBoundary: 'layoutViewport' }` to the dom
  // positioning (`createAnchorMiddleware`) through its own `useAnchorPositioning`.
  '<NavigationMenu.Positioner /> > uses the layout viewport',
  // Scripts consecutive `offsetHeight` reads of the popup (120, then 220) and expects every fixed
  // height set afterwards to be 220px. The sizing effect of the Angular trigger runs again when
  // the transition status clears and takes the first scripted read as the starting height of the
  // size transition (120px), so the sequence of reads differs from the one React's commits
  // produce; the sizing itself (auto popup, fixed positioner) ends as expected.
  'does not animate popup sizing when kept nested default content first moves into the portal',
]

/**
 * Select tests the neutral run cannot execute. The first two are translated in
 * `test/select.translated.test.ts` with the same assertions.
 */
export const selectDivergences = [
  // The popup closes on a `blur` whose `relatedTarget` is outside. The focus manager ignores a
  // focus-out that follows a `focusout` inside the popup within the same task, and the test fires
  // its events without awaiting, so the first one's microtask consumes that mark. `fireEvent` is
  // asynchronous here, so each event settles before the next and the mark stays.
  '<Select.Root /> > Field > validates when the popup is blurred',
  // They read the result of a `fireEvent.mouseMove` right after a plain (not awaited) helper
  // function; the render of the arrow's visibility runs after the assertion.
  '<Select.ScrollArrow /> > reflects scrollability on the up arrow when the popup has no registered items',
  '<Select.ScrollArrow /> > reflects scrollability on the down arrow when the popup has no registered items',
  // The root writes its props to the store in an effect, as React does in a layout effect, but a
  // ref callback of a descendant runs in the patch of the part and the effect has run by then.
  'select store synchronization > synchronizes an updated disabled prop after descendant ref callbacks',
  // The test asserts `.not.toBeVisible()` for a Positioner without a Popup, which stays mounted
  // (hidden is never set) once the select closes. Upstream's matcher is vacuous under `.not`; the
  // neutral layer's is jest-dom's, which checks the element. React's output is the same.
  '<Select.Item /> > should select the item and close popup when clicked',
  // `render={<Select.Trigger />}` on a Toolbar.Button: another part as the render element.
  '<Select.Popup /> > keeps arrow keys inside the popup when the trigger lives in a toolbar',
  // `ReactDOM.createPortal` renders React nodes.
  '<Select.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
]

/**
 * Combobox tests the neutral run cannot execute. `test/combobox.translated.test.ts` runs the blur
 * validation with the same assertions.
 */
export const comboboxDivergences = [
  // A ref callback of a part runs while the part is created. Angular attaches the listeners of a
  // part in the first change detection pass, so an event dispatched from the callback finds none.
  'combobox store synchronization > exposes real commands to a descendant ref callback on the first commit',
  // `Combobox.Value` renders a `span` (upstream renders text without an element); both tests assert
  // that the container holds nothing else.
  'Combobox.createItems > integration > does not stringify null when no value is selected',
  'Combobox.createItems > integration > does not treat source value fields as derived selections',
  // The label comes from an accessor that reads a variable the test changes before it sets another
  // prop. React derives the label in every render; the Angular label is computed from the inputs
  // it reads, and the accessor's own variable is none of them.
  'Combobox.createItems > integration > updates a selected label when a stable accessor returns a new result',
  // `createRoot` / `ReactDOM.createPortal` render React nodes.
  '<Combobox.Positioner /> > should not lock body scroll when controlled value={[]} triggers a re-render',
  '<Combobox.Root /> > does not dismiss when pressing portalled content inside the popup but outside the list',
  '<Combobox.Root /> > does not navigate the list with arrow keys from portalled controls inside the popup',
  // A sibling that renders before the root's inputs are bound sees `mounted` as false; Angular
  // binds the inputs in `ngOnInit`, after the sibling's first render.
  '<Combobox.Root /> > prop: defaultOpen > mounts the popup on the first render',
  // `render={<Input />}` (a part as the render element of another): a directive cannot replace its host.
  '<Combobox.Root /> > Form > focuses trigger and surfaces errors when input is inside popup',
  '<Combobox.Root /> > Form > submits when input renders a field-aware input',
  '<Combobox.Root /> > Form > submits when input inside popup renders a field-aware input',
  // The popup closes on a `blur` whose `relatedTarget` is outside. The focus manager ignores a
  // focus-out that follows a `focusout` inside the popup in the same task, and the test fires its
  // events without awaiting, so the first one's microtask consumes that mark. `fireEvent` is
  // asynchronous here, so each event settles before the next and the mark stays.
  '<Combobox.Root /> > Field > validates when the popup is blurred',
  // React's `CompositeRoot` and `CompositeItem` components.
  '<Combobox.Root /> > within Composite > should navigate between combobox and composite items',
  // Counts the renders of an item through a `render` callback.
  '<Combobox.Item /> > item re-renders on keystroke > does not re-render still-mounted items when filtering keeps the same membership',
  // The neutral renderer removes each child node of a destroyed element, so the text node the
  // marker restores is gone from the element the test reads.
  '<Combobox.Status /> > a11y > restores the marker before unmounting during the reset delay',
]

/**
 * Autocomplete tests the neutral run cannot execute. The inline completion tests read the input
 * right after a synchronous `fireEvent`, before the completion that follows the update.
 */
export const autocompleteDivergences = [
  '<Autocomplete.Root /> > prop: mode > mode="both": external controlled updates replace the temporary inline value',
  '<Autocomplete.Root /> > prop: mode > mode="both": a completion queued after a pointer highlight does not replace an external controlled update',
  // `render={<Input />}` as the render element of another part.
  '<Autocomplete.Root /> > Form > submits the popup input value through native FormData when rendering a field-aware input',
  '<Autocomplete.Root /> > Form > submits a default popup input value through native FormData before the popup opens',
  '<Autocomplete.Root /> > Form > server-renders the default popup input value without a form name before hydration',
]
/**
 * ColorPicker tests the neutral run cannot execute. One adds an `aria-label` to the Trigger with
 * `setProps` after it mounted; a part reads the attributes written statically on its element
 * once (README, "Attributes written statically in the template are read once"), so it keeps
 * writing its own name. Translated in `test/color-picker.test.ts` with the name given from the
 * start.
 */
export const colorPickerDivergences = [
  '<ColorPicker.Trigger /> and the popup > roles and names > keeps the name of a Trigger that has text or aria-label',
]

/**
 * A Grid List test that renders a row as `ContextMenu.Trigger` (`render={<ContextMenu.Trigger />}`):
 * a directive cannot replace its host. Translated in `test/grid-list.test.ts` with both directives
 * on the row's element, same assertions.
 */
export const gridListDivergences = [
  "<GridList /> > composition > a row rendered as ContextMenu.Trigger opens its menu on contextmenu, and the menu's arrow keys do not move rows",
]

/**
 * A Data Table test that renders a row as `ContextMenu.Trigger`
 * (`render={<ContextMenu.Trigger render={<tr />} />}`): a directive cannot replace its host.
 * Translated in `test/data-table.test.ts` with both directives on the row's `tr`, same assertions.
 */
export const dataTableDivergences = [
  "<DataTable /> > composition > a row rendered as ContextMenu.Trigger opens its menu on contextmenu, and the menu's arrow keys do not move cells",
]

/**
 * Tags Input tests that render the Input as Autocomplete's Input
 * (`<Autocomplete.Input render={<TagsInput.Input />} />`): a directive cannot replace its host.
 * Translated in `test/tags-input.test.ts` with both directives on one `input`, same assertions.
 */
export const tagsInputDivergences = ['<TagsInput /> > composition with Autocomplete > ']

/**
 * Composite tests the layer cannot run:
 * - a `render` callback, which cannot replace the host of a directive;
 * - a natively disabled render element (`<button disabled />`): a `disabled` attribute on an
 *   element with a directive is that directive's input, so a natively disabled Item needs
 *   `[attr.disabled]` (as `menuNativeDisabled`);
 * - a `textarea` render element with `defaultValue`: the layer writes the value before it creates
 *   the directive, and Angular empties a host element it creates a component on, so the field is
 *   empty (a template's `<textarea hamurCompositeItem>abc</textarea>` keeps its text);
 * - server rendering: hydrating renders new elements here (`hydrationKeepsNodes`), and Angular
 *   runs the list's flush in the server render, so an out-of-range `defaultHighlightedIndex` is
 *   already corrected in the server markup instead of after hydration.
 */
export const compositeDivergences = [
  '<Composite.Root /> > markup > passes the orientation to a className function and a render function',
  '<Composite.Item /> > state and data attributes > passes disabled, focusable and orientation to a render function',
  '<Composite.Item /> > disabled items > skips an item rendered with the native disabled attribute',
  '<Composite.Item /> > disabled items > skips a natively disabled item even when disabledIndices leaves it out',
  '<Composite.Root /> > fields > lets the arrows move the caret inside a textarea',
  '<Composite.Root /> > fields > leaves a textarea at the boundary in the key’s direction',
  '<Composite.Root /> > server rendering > hydrates without a mismatch, a warning or an error, keeping the elements',
  '<Composite.Root /> > server rendering > corrects an out-of-range default index after hydration',
]

/**
 * Cascader tests that read what `Cascader.Columns`' function child renders at one moment. The
 * layer renders that child as a function component, which reads the columns through an effect: it
 * renders the next column after the change detection that moved focus, and before the Root's
 * inputs are bound, where a server render runs none of its effects. A template's `@for` renders in
 * the same change detection, after binding. Translated in `test/cascader.test.ts` with templates,
 * same assertions.
 */
export const cascaderDivergences = [
  '<Cascader /> > order of updates > when Down moves from one parent to the next',
  '<Cascader /> > server rendering > renders the open path of defaultValue in an inline column view on the server',
]

/**
 * Signature Pad tests that measure a rendered `path` with `getBBox()` (Chromium). This layer
 * creates every element with `document.createElement`, so `SignaturePad.Strokes`' `svg` is an HTML
 * element and the paths inside it are not rendered; a template's `<svg>` is in the SVG namespace.
 * Translated in `test/signature-pad.test.ts` with templates, same assertions.
 */
export const signaturePadDivergences = [
  '<SignaturePad /> > drawing > renders a one-point stroke as a filled circle of its width',
  '<SignaturePad /> > pressure and width > renders a pressure-1 pen dot maxStrokeWidth wide and a pressure-0 dot minStrokeWidth wide',
]

/**
 * Virtualizer tests that scroll right after `render`. This layer's `render` resolves in the
 * `requestAnimationFrame` callbacks of the first frame after the mount, so the scroll the test sets
 * next is read by the scroller's first `ResizeObserver` delivery, later in that frame (dom holds the
 * range on a resize), and the `scroll` event that follows sees no movement: the range is reported
 * at the next scroll instead of this one. React's `render` returns before that frame, as the
 * template helpers do. Translated in `test/virtualizer.test.ts` with templates, same assertions.
 */
export const virtualizerDivergences = [
  "<Virtualizer /> > the active and the focused row > keeps the activeIndex row with no DOM focus mounted after the window when the range's exclusive end equals its index",
  "<Virtualizer /> > the active and the focused row > keeps a keepMounted row mounted after the window when the range's exclusive end equals its index",
  '<Virtualizer /> > prop: onRangeChange > does not fire for a scroll inside the same range',
]

/**
 * The Live Announcer renders no children of the app's. A directive cannot remove the nodes of its
 * host's template: they stay, after the two regions the directive adds. Covered in
 * `test/live-announcer.test.ts`.
 */
export const liveAnnouncerDivergences = [
  '<LiveAnnouncer /> > markup > does not render the children the app passes',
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
 * The bridge renders `Spotlight.Collection` with Combobox's host function, not the
 * `hamurSpotlightCollection` directive, so the error outside the Popup is the bridge's. Covered in
 * `test/spotlight-idioms.test.ts`.
 */
export const spotlightDivergences = [
  '<Spotlight /> > outside a Root > throws naming Spotlight for the Collection',
]

/**
 * The server HTML names the Slider's input by its Label, which upstream leaves until hydration: a
 * deliberate difference, so the input has a name before the page hydrates.
 */
export const sliderServerLabel = [
  '<Slider.Root /> > server-side rendering > does not link Slider.Label before hydration',
]

/**
 * A directive does not read the text its template writes, which is Angular's to update:
 * `truncate="middle"` takes the string as `text`.
 */
export const truncatedTextDivergences = [
  '<TruncatedText /> > truncate="middle" > reads a string child without the `text` prop',
]

export const knownDivergences = [
  ...truncatedTextDivergences,
  ...sliderServerLabel,
  ...decision91TopLayer,
  ...spotlightDivergences,
  ...virtualizerDivergences,
  ...signaturePadDivergences,
  ...compositeDivergences,
  ...cascaderDivergences,
  ...tagsInputDivergences,
  ...dataTableDivergences,
  ...gridListDivergences,
  ...colorPickerDivergences,
  ...comboboxDivergences,
  ...autocompleteDivergences,
  ...selectDivergences,
  ...drawerDivergences,
  ...toastDivergences,
  ...navigationMenuDivergences,
  ...scrollAreaDivergences,
  ...accordionDivergences,
  ...tabsDivergences,
  ...toolbarDivergences,
  ...otpFieldDivergences,
  ...sliderDivergences,
  ...numberFieldDivergences,
  ...toggleGroupDivergences,
  ...radioGroupDivergences,
  ...segmentGroupDivergences,
  ...transferListDivergences,
  ...maskedInputDivergences,
  ...paymentCardDivergences,
  ...currencyInputDivergences,
  ...monthYearDivergences,
  ...textareaAutosizeDivergences,
  ...weekPickerDivergences,
  ...checkboxGroupDivergences,
  ...checkboxDivergences,
  ...useRenderRenderFunctions,
  ...collapsibleRenderCallbacks,
  ...collapsibleReactActivity,
  ...hydrationKeepsNodes,
  ...avatarRenderCallbacks,
  ...avatarMockedHook,
  ...tooltipUnportedComponents,
  ...detachedTriggerServerRendering,
  ...tooltipReactRoot,
  ...tooltipNativeDisabled,
  ...tooltipReactOnly,
  ...popoverRealInputTiming,
  ...popoverUnportedComponents,
  ...popoverRenderCallbacks,
  ...alertDialogReactOnly,
  ...popconfirmDivergences,
  ...citationDivergences,
  ...menuRenderCallbacks,
  ...menuReactOnly,
  ...menuReactRouter,
  ...menuConsumerHandlers,
  ...menuFilterReactOnly,
  ...menuNativeDisabled,
  ...menuAbsentAttribute,
  ...menubarDivergences,
  ...dialogRenderElements,
  ...dialogReactOnly,
  ...dialogHandwritten,
  ...reactActivity,
  ...renderCallbacks,
  ...reactOnly,
  ...warningText,
  ...liveAnnouncerDivergences,
]
