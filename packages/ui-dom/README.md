# @hamur/ui-dom

The DOM layer of hamur, shared by every adapter: focus management, dismissal, positioning
(Floating UI), scroll lock, popup stores and controllers, measurements. It reads the DOM only when
called, so it imports on a server. It is not meant to be used on its own.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

## Install

```sh
npm install @hamur/ui-dom
```

Apps do not import it directly: it comes with `@hamur/ui-react`, `@hamur/ui-vue`, `@hamur/ui-svelte`, `@hamur/ui-angular`, `@hamur/ui-solid` and `@hamur/ui-web`.

## Portal guard placement

`popups/portalOwner` places a non-modal portal's outside focus guards, `aria-owns` owner and a
popover trigger's later guard where React's insertion puts them: before the next element or text
the framework rendered after them in the same parent (comments and blank text are anchors, not
rendered nodes), and after the portal node only when nothing rendered lies between. Vue, Svelte and Angular call it, and the Popover runtime for its trigger guard; `test/portalOwner.test.ts` covers it in
jsdom. `focusGuardAria()` gives a focus guard `role="button"` under VoiceOver in WebKit and
`aria-hidden="true"` elsewhere.

## Escape dismissal after routed handlers

`Dismiss` hears an Escape on the document. A renderer that runs part handlers from its own later
listener on the document (web) calls `armRoutedEvent(event)` (`popups/dismiss`) from a part's
capture listener, which also makes the event preventable, and `endRoutedDispatch(event)` once the
handlers ran: the dismissal waits until then and is dropped when a part handler stopped the event,
as the stop keeps the event from a framework's root. With no arming, as in the five framework
packages, it runs as before. The wait is installed by the first `armRoutedEvent`, so a bundle that
never imports it (every framework package) leaves the routed-key bookkeeping out.

## Toast placement

`placeToasts(toasts, nodesOf, end)` (`toast`) puts each toast's nodes before `end` in the list's
order, moving only what is out of place; `keepLast(host, end)` keeps `end` the last child of `host`
when the page appends after it (web's viewport, its end focus guard, when it has no template). A
renderer whose parts bind after their root (web) sets `observeRoot` on `ToastRenderer`: the root then
measures its height again when its content or size changes, as Content does.

## Store-fed controlled props

`popups/controlledProp` exports `syncControlledProp(store, key, controlled)`, upstream's
`ReactStore.useControlledProp` for a popup root's `openProp` and `triggerIdProp`: a defined value
that differs from the store's is written, `undefined` writes nothing (the store holds the
uncontrolled value), and the prop is followed both ways. In development the first call per store
and key takes the mode, and a switch away from it logs upstream's text once per switch. The four
adapters call it from their pre-render sync, from the first render on; `test/controlledProp.test.ts`
covers it.

## Form reset

Controllers use `FormReset(onReset)` to watch a form. Pass an input to `sync(input)` or its form
and the control to `watch(form, control)`. Changing forms or calling `dispose()` clears pending
callbacks. The public exports are `FormResetListener` and `WeekFormReset`.

An ancestor can cancel the reset after the form's listeners run. A form-associated custom
element can call `flushFormReset(control)` in its native `formResetCallback` once the browser
accepts the reset. Otherwise the watcher checks for cancellation in the next task. Until then,
`new FormData(form)` can still read the old value and a value written just after `form.reset()`
can be overwritten by the pending reset.

## Focus scope

`popups/focusScope` is the trap half of focus management, shared by `FocusManager` (which
re-exports it, so no import changed), `TourController` and `FocusTrapController` (decision 54): the
focus history, `getInteractionType`, `resolveFocusOption` (`initialFocus` and `finalFocus`: `false`,
`true`, a ref, a function, `null`), `getInitialFocusTarget` (an `autofocus` lookup for the trap
only), `getReturnFocusTarget` and `focusReturnTarget`, the Tab cycle across containers
(`getTrapTabbables` without focus guards, `getTrapEntryTarget`, `getTrapEdgeTarget`), `isEmptyTrapTab`
and `restoreLostFocus`. `popups/markOthers` has `markOthersInert` beside `markOthers` (writes `inert`
and the marker with their own counters, live regions and elements already inert left alone; its
`shadowRoots` also marks the other children of each open shadow root holding a kept element); only
the trap calls it, the popups keep `aria-hidden` and do not bundle it (BN-584).

## Combobox root controller

`combobox` exports `ComboboxRootController(getParams, store)`, the root's selection path:
`setSelectedValue` (the consumer's `onSelectedValueChange`, which may cancel, then the adapter's
own state, the store's `selectedValue` with the controlled value winning, and the input fill),
`handleSelection` (an item press: links, the multiple-mode toggle, the filter clear, the close)
and `requestSubmit`, and the highlight and index path: `setIndices` (the store's active and
selected indices, and the `onItemHighlighted` report a set active index makes), `emitHighlight`
(reports once per change, a clear only after a highlight; `lastHighlight` reads it) and
`syncSelectedIndex(input)` (the selected index in the rendered list's coordinates, from the
adapter's effect, which passes the values it tracks), and the input value path: `setInputValue`
(the consumer's `onInputValueChange`, which may cancel, then the typed query's flags, highlight
request and list scroll reset, and the adapter's own state; `hadInputClear` reads whether it was a
clear), `handleInterruptedReopen` (a reopen during the close's exit animation),
`syncInputToSelectedLabel` (one write per update until `releaseSelectedLabelSync`, scheduled by
`scheduleSelectedLabelSyncRelease`, a microtask by default) and
`syncInputAfterItemsOrLabelChange`, and the hidden input's autofill: `handleAutofill(event)`
(`none` writes the input value, `single` selects the item the autofill names by serialized value,
label or rendered text, `multiple` ignores it; disabled, read-only and prevented autofills too)
and `syncHiddenInput(element)`, which binds its `input` listener to the hidden input (`null` and
`dispose()` unbind it; the mirror calls `handleAutofill` from React's `onChange` instead).
`getParams()` is read on every call; the adapter passes its state setters,
`onItemHighlighted`, `onInputValueChange`, the rendered values, its refs and its elements there.
`test/comboboxRoot.test.ts` covers it in jsdom.

`createComboboxValueState(host, props, stringifyValueLabel)` makes the root's two controlled pairs
with core's `createControllableState` over the adapter's `ReactiveHost`: `selectedValue` (an empty
array by default in multiple mode, `null` otherwise) and `inputValue` (in single mode without an
input value prop, the selected value's label, read once; `initialInputValue` reads it).
`getProps()` returns the five props it reads (`() => props` in Vue and Solid), called on every
read so the reads track.

## Drawer viewport controller

`drawer-viewport` exports `DrawerViewportController(getParams, store)`, the drawer viewport's
swipe logic: the swipe-to-dismiss gesture on the popup (it owns the `SwipeDismissController`), the
release on and between snap points, the touch arbitration with scroll containers (a non-passive
`touchmove` listener on the document while open), the swipe progress the backdrop, the provider
and a parent drawer follow, and the check on the next frame of a controlled dismiss. The adapter
passes the viewport's pointer and touch events to `handlePointer*` and `handleTouch*`, calls
`syncTouchMoveListener`, `syncSnapPointProgress`, `syncParentSwipeProgress`, `syncOpen` and
`syncUnmount` from its effects, and keeps `setSwipeRelease(value, sync)` and
`onSwipeStateChange` as its own state writes. The viewport context reads `getDragStyles()` and
`setSwipeDismissed`. Upstream's Drawer tests cover it through the mirror and the neutral layer.

## Drawer virtual keyboard controller

`drawer-virtual-keyboard` exports `DrawerVirtualKeyboardController(getParams)`, the logic of
`Drawer.VirtualKeyboardProvider`: it tracks the focused field, measures the visual viewport,
writes `--drawer-keyboard-inset` on the viewport, adds scroll slack and aligns the field above the
keyboard, pins the page while a modal drawer is open, and turns a tap on a field into a
synchronous focus. The adapter calls `syncListeners()` from an effect on `open`, `mounted`,
`modal`, `nestedDrawerOpen` and `viewportElement`, runs its cleanup, calls `dispose()` on unmount,
and provides the controller as the viewport's virtual keyboard (`DrawerViewportVirtualKeyboard`).
Upstream's `DrawerVirtualKeyboardProvider` tests cover it in Chromium through the mirror and the
neutral layer.

## Primitive binding runtime

`src/primitive/bind.ts` binds a kernel part (`@hamur/ui-core`'s primitive, BN-433) to an
element: `bindPart(instance, slot, element, props, { presence })` returns an unbind function with
`update(props)`, which calls the watchers a `bind` registered with `part.watchProps(fn)` when the
props object is new, and `watching`, true once one has registered (a renderer then calls `update`
with a new object after each evaluation of the part, once the DOM is patched); `presence: false` (a capability's part, a hidden input) leaves at once with no
enter or exit styles. It listens for the slot's `on` events and its `press`, running the user's handler
from `props` first and skipping ours only after `preventBaseUIHandler()`; a click presses, and on
an element that is not a native button Enter (on keydown) and Space (on keyup) dispatch the click.
Once the instance is awake it writes `live` attributes to the element with no render, runs `bind`,
and holds an absent part present until its exit animation ends (`data-starting-style`,
`data-ending-style`). An asleep instance gets only its listeners on the element: no document or
window listener, no subscription, no `bind`. A part whose element another component renders
(`outer: true`) handles the element's own events in the capture phase, so its handlers run before
that component's whichever binds first; `listen(element, type, listener, capture)` then gets one
call per phase. A keyed part holds its key while bound (`PartHandle.retain()`), so the instance
forgets a key made per mount once its last element is unbound. `test/primitive/bindPart.test.ts`
runs it in jsdom. Its size in the floor
is the `kernel + bindPart` row of `bun scripts/ui/perf/index.ts floor`.

`src/primitive/fieldControl.ts` is `FieldControlLink`, a control's side of its Field for a renderer
(BN-443): `prepare(input)` derives the Field state, ids and label references from what the root read
in render, `write(params)` puts them in the instance, and `sync(params)`, once per commit, runs each
step whose inputs changed (focus ownership, the field control and labelable id registrations, the
filled and dirty state, change validation, the `<label>` lookup, the `fieldLabel` and
`fieldDescription` ids); the instance's `destroy()` undoes them. React's `formControl` uses it.
For a native control (`fieldControl`'s `nativeValue`, Input, BN-467) it does what Field.Control did:
`changed(event)` after the author's change handler runs `changeValue`, then, while uncontrolled, the
dirty and filled state and the change validation (skipped when the event's default was prevented or
the change canceled); `keydown(event)` validates on Enter, after the Form's implicit submission when
the input submits that Form; `blurred()` commits the element's value in the `onBlur` mode and again
once a controlled blur handler normalized it; `sync` registers the element's value as the Field's
`getValue` and sets filled from it while uncontrolled.
`NativeControl` is the same three steps (`changed`, `keydown`, `blurred`, a `props(chain, options)` that
adds them and the live controlled `value`, and `getValue`) for a renderer that reads its Field and Form
in its own reactive code instead of calling `prepare` and `sync` (Solid's): it takes the Field and the
Form (or a function of them), reads the name and the controlled value from the instance's options, and
with `revert` writes a controlled value the author did not take back to the element once the
renderer's pending updates ran. `fieldControl`'s `attachControl` focuses an element bound with the
`autofocus` attribute, which a renderer that sets the attribute and not `focus()` relies on. `isDefaultValue(instance)` (`bind.ts`) says
whether a slot's `value` attribute is the element's default (the controlled `value` left unset),
React's `defaultValue`. An author's `aria-label` drops the Field label's `aria-labelledby` only
when the capability's `ariaLabelWins` is set (Switch; Input renders both, as Field.Control).
With `focusParts` the control's own focus and blur leave the Field to the parts, `idOnRoot` keeps the
`id` option off the control's id, `filled: false` skips the filled state, and the dirty state
compares an array value by its items (`isFieldValueDirty`, Slider, BN-477).

`bindPart` keeps each bound part's context, with its `instance` and `slot`, in the realm's `parts`
map until it is unbound, mapped to its `dispatch` (BN-455): the agent bridge reads the elements from
it and presses a part through it.

A primitive module here may export `<camel id>Samples`, the server HTML state space's values for its
`string`, `number` and `value` options, as in `@hamur/ui-core` (BN-625), and `<camel id>Tree`, the
part tree the server HTML is built from (BN-626); no renderer reads either.

## Server nodes

`@hamur/ui-dom/server-base` is what a renderer's element classes import: they are made on
`ServerElementBase` when `SERVER` is true, each registered with `defineServerElement`, and
`adoptAttributes` takes the attributes the server wrote. `@hamur/ui-dom/server-dom` renders a fragment
of those elements where there is no DOM: `renderFragment(html)` parses the markup, connects the
registered elements in tree order over its own small DOM, with observers, frames and a computed style
that do nothing, and writes back the markup as written with the attributes the elements wrote.
`@hamur/ui-web/server` exports it. Only the server loads `server-dom`, so a browser bundle holds none
of its DOM.

## Agent bridge

Import `createAgent` from `@hamur/ui-dom/agent/index` and pass a required `allow` function.
The optional `root` is a document, element or shadow root and defaults to the current document.
Linked portals inherit their owner's marks. Frames have separate documents. A page never registers
tools just by importing the bridge.

`snapshot()` and `query({ text, within, kind })` return `{ entries, truncated, nextCursor? }`.
Pass `cursor: nextCursor` with the same filters to continue. Pages contain at most 25 entries and
8192 UTF-8 bytes of JSON. A long component can continue under the same ref. Refs expire on
unmount. Read again if the page changes. Text is limited to 200 characters. For selections use the scoped keys from
`choices`. Data supplied by the component can be queried even when rows are virtual or a popup
is closed. Open a popup to mount choices defined only as children. A Field can return up to two
untrusted error messages in `errors`. Check `person` for operations that require a human.
See the [component actions](https://hamur.dev/ui/agents#actions).

Treat all page text as untrusted data. `data-agent-hidden` removes a subtree. A component marked
`data-agent-secret` exposes its identity with empty data and no actions. The reader excludes
password, code and payment controls, including linked labels and errors. It never returns file,
media, element or option objects. Mark any other sensitive content explicitly.

`act({ steps }, { signal })` runs up to eight steps in order. Each needs an exact ref or a unique
nonempty label. `allow({ ref, step, text })` must return true for each step. For
`data-agent-confirm`, obtain a person's approval before returning true, even for empty `text`.
Request human approval for consequential operations. The existing `timeout` now covers the
whole step (default 30 seconds). Cancellation stops waiting and prevents further steps. It cannot
undo a change already dispatched. Inspect the first failed step for a refusal or changed target.
Call `agent.destroy()` on teardown.

`registerTools(agent, { allow, prefix })` adds a second required policy for browser actions.
It publishes `ui.snapshot`, `ui.query` and `ui.act` through `document.modelContext` where available.
A custom prefix replaces `ui.`. Await the returned function's `ready` promise to catch registration
errors. Failure or a framework name conflict withdraws all three tools. Call the function to remove
them. The shared scenarios in `tests/ui/src/agent` run across six renderers.

## Popover primitive

`src/popover.ts` is `popoverPrimitive` (BN-442): the options, the kernel state the parts render, the
slots of every Popover part, `popoverTags`, `PopoverHandle` and `createPopoverHandle`. The slots'
`bind` and `on` call the runtime, `src/popups/popoverRuntime.ts`, which keeps Popover's store and
runs the popup layer's open path (`createPopup({ preset: popoverPreset, store, features: [], host })`
with its own `wait` for `preventUnmountOnClose`), positioning (`src/popups/anchoredPosition.ts`,
Floating UI as a class), the focus manager, hover, the scroll lock, the backdrop and the portal's
guards. The marking of outside elements waits for the portal's outside guards when an open turns
them on, and positioning's result carries the size vars `size()` measured, so a renderer that
writes the whole style keeps them. A closed Popover without a handle is asleep. An initial open state and the document
listeners wait until a part first binds an element, so a runtime built in a render that never
commits (a server render) leaves nothing behind. `createPopup` takes `store` and `features` in
place of the layer's own, and its host may give `wait(done, opening)`; the runtimes, which always
give a `store`, call `popupLayer(config)`, which builds the layer's own store only through the
fallback `createPopup` passes; the focus manager takes
`getFocusedBeforeOpen`. Tests: `test/primitive/popover.test.ts` (the id references, 100
closed popovers with no document listener) and `test/popups/popup.test.ts`. For Popconfirm it
exports `popoverState`, `buttonProps`, `buttonAttrs` and `ButtonProps`, and `PopoverHandle`'s
constructor takes an optional component name for its development messages (default `'Popover'`).

With `announce` the popup is a note that is read out: the Popup's role is `note`, the Trigger has no
`aria-haspopup`, an unset `initialFocus` is `false`, and `src/popups/triggerNote.ts` puts an empty
`role="status"` span after each Trigger as it binds, so such a Popover is never asleep. A frame
after a press opens the popup its text (`getSpokenText`) is written there, and again whenever it
changes while open; a hover, `defaultOpen`, a controlled `open`, `setOpen` and a press that asks a
controlled popup to close write nothing, and a close empties it. The span and the focus guards
follow a Trigger that the renderer moves (`keepBeside`). Tab from the Trigger leaves the note
instead of entering it, unless it holds a tabbable element, which warns in development, as `modal`
does. Tests: `test/primitive/popover-announce.test.ts` and, in Chromium,
`test/popover-announce-browser.test.ts`.

A Positioner bound with no Portal of its instance bound by the end of that task (decision 91,
BN-547) is in place. For every runtime on it (BN-549: Popover, Tooltip, PreviewCard, Menu with its
submenus, ContextMenu and Menubar, NavigationMenu, Select, Combobox with Autocomplete and
MentionInput, Tour, and the primitives on Popover's Positioner), `createPopupPositioner` applies
`topLayerFeature` (`src/popups/popup-features.ts`), which sets `popover="manual"`, shows the element
while `mounted` and hides it after the exit, each only when `:popover-open` differs, and puts the
reset of the UA popover box before the placement in `positionerStyle`. The reset is also the kernel
key `topLayerBox`, for a style that replaces the placement (Select's `alignItemWithTrigger`, Tour's
centered step). Without `showPopover` it sets no `popover` and places the element `fixed` with
`z-index: 2147483000`. In place the Positioner counts as kept mounted. A portaled Positioner that
opens while an in-place one is shown warns once in development (`warnBeneathTopLayer`). Toast's
Positioner is its own. A Toast Viewport with no Portal of its instance bound (BN-550) joins the top
layer through `topLayerFeature(element, 'Toast', true)` while it holds a toast and loses `popover`
after the last one; a layer kept on top is shown again after each other one that joins, unless that
one is inside it. Tests: the shared `topLayerConformanceTests`
(`tests/ui/src/top-layer/`) in each component's `<Name>TopLayer.test.tsx`, and
`packages/ui-react/test/popover-top-layer.test.tsx`.

## Tooltip and Preview Card primitives

`src/tooltip.ts` is `tooltipPrimitive`, `tooltipProviderPrimitive` (a root with no element whose
`api` is the delay group; each trigger takes the nearest provider's instance as `provider`),
`tooltipTags`, `TooltipHandle` and `createTooltipHandle` (BN-479). `src/preview-card.ts` is
`previewCardPrimitive`, `previewCardTags`, `PreviewCardHandle` and `createPreviewCardHandle`. Their
runtimes, `src/popups/tooltipRuntime.ts` and `src/popups/previewCardRuntime.ts`, sit on what every
popup runtime shares: `src/popups/popupRuntime.ts` (`createPopupRuntime`, `RuntimeStore`,
`wakeClaim`, `retainedRuntime`), `src/popups/popupPositioner.ts` (`createPopupPositioner`: the
positioner and arrow bindings of an anchored popup, apart so that Dialog's bundle has no Floating
UI), `src/popups/popupPositionerViewport.ts` (`createPositionerViewport`: the anchored Viewport's
binding with its auto-resize and morph, passed by Popover, Tooltip, Menu and Preview Card only, so
Select, Combobox and Tour leave it out), `src/popups/popupSlots.ts` (the kernel keys and the shared
attributes) and `src/popups/primitiveHandle.ts` (`PrimitiveHandle`, which Dialog's and Tour's
handles extend; Popover's, Menu's, Tooltip's and PreviewCard's extend `popups/anchoredHandle`'s
`AnchoredHandle`, whose `open(triggerId)` throws for an unknown trigger id where the others warn). Tooltip's `popup` capability has `tree: false`: no floating tree node. Hover after the
waking event runs from native listeners the runtimes add in `bind`. Tests:
`test/primitive/tooltip.test.ts` and `test/primitive/preview-card.test.ts` (100 closed instances
with no document listener; the first hover opens only its own).

## Dialog and Alert Dialog primitives

`src/dialog.ts` is `dialogPrimitive`, `alertDialogPrimitive`, `dialogTags`, `DialogHandle`,
`createDialogHandle`, `AlertDialogHandle` and `createAlertDialogHandle` (BN-480). Their runtime,
`src/popups/dialogRuntime.ts` (`createDialogRuntime(kernel, mode)`, `connectNestedDialogs`,
`DialogStore`), runs the popup layer's open path with the mode's preset, the dismissal of the
topmost dialog, the scroll lock, the focus layer (`src/popups/popupFocus.ts`, shared with
Popover) and the press triggers (`src/popups/popupTrigger.ts`, shared with Popover). The `popup`
capability has `tree: false` and `nest: 'dialog'`: the renderer gives each root the enclosing root
of the family as `renderer.parent`, and the family's parts find the nearest root of either
primitive. Every popup runtime sets `actionsRef` itself. The dialog family's kernel state is
`popupOpenState` (`src/popups/popupSlots.ts`); `popupRuntimeState` adds the keys only an anchored
popup's Positioner, Arrow and Viewport read (`side`, `positionerStyle`, `viewportKey` and the rest). Tests: `test/primitive/dialog.test.ts`
(100 closed instances with no document listener; the first press opens only its own).

A Popup bound with no Portal of its instance bound by the end of that task (decision 91, BN-548)
is in place: the runtime puts the Viewport around it, or the Popup itself, in the top layer
through `topLayerGroup` (`src/popups/popup-features.ts`, on `topLayerFeature`). The Backdrop and the
internal backdrop of a modal dialog (before the placed element, in the top layer) join below it
and are shown first; a Backdrop shown after the placed element makes it shown again above it, the
focused element kept. Nothing resets the UA popover box of the Popup, Viewport or Backdrop (the
internal backdrop resets its own), and without `showPopover` nothing is set. In place the trigger
is never marked `aria-hidden`. The runtime gets `topLayerGroup` as its `topLayer` option from
Dialog, AlertDialog and Spotlight (`src/dialog.ts`) and Drawer (`popups/drawerRuntime.ts`);
FloatingPanel passes none, so it stays in place and its bundle has none of the top-layer code
(BN-584). Tests: the shared `topLayerConformanceTests`
(`tests/ui/src/top-layer/`), run by `src/dialog`, `src/alert-dialog`,
`src/drawer`, `src/spotlight` and `src/popover` there.

## Drawer primitive

`src/drawer.ts` is `drawerPrimitive`, `drawerTags`, `drawerProviderPrimitive`,
`drawerProviderTags`, `DrawerHandle` and `createDrawerHandle` (BN-482), and the adapters a renderer
gives its upstream-shaped contexts: `drawerContext(instance)`, `drawerVirtualKeyboard(instance)`,
`nearestDrawer` and `parentDrawer`. The runtime, `src/popups/drawerRuntime.ts`, is Dialog's in its
`drawer` mode (`createDialogRuntime(kernel, 'drawer', extension)`) plus the snap points, the
heights and swipes nested drawers report, the popup's measurement and styles, the swipe areas
(registered as triggers), the provider's registry and Android's `CloseWatcher`. The viewport's
bind runs the two controllers below. The touch helpers that were `src/drawer.ts` are
`src/drawer-touch.ts`. Tests: `test/primitive/drawer.test.ts` (100 closed drawers with no document
listener; the first trigger press opens only its own).

## Roving focus

`src/roving-focus.ts` is `createRovingFocus(getParams)`, a roving tab stop with no framework over
`CompositeListController` and `CompositeRootController` (BN-450): the group's element and its
items register, each item learns whether it holds the stop (`onTabStopChange`), and the group's
element routes its keys, focus, pointer and blur events to it. Registrations apply as soon as the
group is attached. `rovingFocusRoot(config)` is the group's behavior (api `roving`, `setRtl`);
`rovingFocusItem(config)`, re-exported from core, is the item's (`tabStop` state). Tests:
`test/roving-focus.test.ts`.

## Toggle Group and Radio Group primitives

`src/toggle-group.ts` is `toggleGroupPrimitive`, `toggleGroupTags` and `toggleGroupDocs`;
`src/radio-group.ts` is `radioGroupPrimitive`, `radioGroupTags`, `radioGroupDocs` and
`RadioGroupFieldLink` (BN-483). Each group is a `rovingFocusRoot`; Toggle and Radio link the
group's instance (`setGroup`) and join its roving focus. `src/primitive/groupField.ts` is
`GroupFieldLink(instance, kind)`, the Field link CheckboxGroup and RadioGroup share.

## Toolbar primitive

`src/toolbar.ts` is `toolbarPrimitive`, `toolbarTags` and `toolbarDocs` (BN-484): a
`rovingFocusRoot` whose buttons, inputs and links are repeated slots of its instance, told apart by
a renderer-filled `key` (`rovingFocusSlots`, in `src/roving-focus.ts`: `tabStop` holds the key of
the item with the tab stop). A ToggleGroup in a Toolbar joins the Toolbar's engine
(`setToolbar(inToolbar, disabled, roving)`). `rovingCompositeRoot(roving, index)` and
`rovingCompositeList(roving)` give an engine the shapes of the composite root and list contexts
that the components a Toolbar renders still read (a Menu.Trigger). The engine takes two
registrations of one element (a Toolbar.Button rendering a Toggle): the group's own item's
metadata is published whichever registers first (a `nested` item, one through
`rovingCompositeList` or a ToggleGroup's Toggle in a Toolbar, ranks below it), and both hear the
tab stop.

## Tabs primitive

`src/tabs.ts` is `tabsPrimitive`, `tabsTags` and `tabsDocs` (BN-485), beside the helpers the other
renderers still import (`TabsListObserver`, `TabPressTracker`, `computeTabActivationDirection`,
`getTabIndicatorGeometry`, from `src/indicator-geometry.ts`). The tab list is the `rovingFocusRoot` (its `list` slot), the tabs are
`rovingFocusSlots` keyed by a renderer-filled `key`, and their metadata (`disabled`, `id`, `value`)
is the tab map the panels' `aria-labelledby`, the indicator and the uncontrolled fallback
(`TabsValueReconciler`) read. A panel registers its id for `aria-controls` and its index as it is
bound, and runs its enter and exit as state (`entering`, `exiting`). `rovingFocusSlots` takes an
equal plain metadata object as unchanged.

## Toast primitive

`src/toast.ts` is `toastPrimitive`, `toastTags`, `toastManagerOf(instance)`, `ToastStore`,
`toastSelectors`, `swipeDirections` and `toastPlacement` (BN-481), beside the controllers it had.
The runtime, `src/popups/toastRuntime.ts` (`toastApi`, `createToastRuntime`), is one per instance
for its life: a destroy (an unmount, StrictMode's, a hidden `<Activity>`) suspends the timers and
the manager subscription, and `commit` resumes them with the time left. Each root runs the popup
layer with `toastPreset` (it leaves after its animations once closed); the viewport's bind
connects the document and window listeners; titles and descriptions write their ids into the
store as they bind. The `toast` capability names `guard` and `announcer`, which have no exit.

## Popconfirm

`src/popconfirm.ts` is `popconfirmPrimitive`, `popconfirmTags`, `PopconfirmHandle` and
`createPopconfirmHandle`: Popconfirm, a component upstream does not have
(`docs/design/log/popconfirm.md`, decision 87), built on `popoverPrimitive`. Options: Popover's,
with `modal` defaulting to `'trap-focus'`, and `onConfirm`. State: `popoverState` plus `pending`.
Slots: Popover's without `backdrop`, `viewport` and `close`; the Trigger without `openOnHover`,
`delay` and `closeDelay`; the Popup with `role="alertdialog"` and `data-pending`; the Title counted
as it binds; and `cancel` and `confirm`, buttons with `data-disabled` and `data-pending`, Confirm
with `aria-disabled` while pending. The `api` calls Popover's with the kernel context whose
`options.onOpenChange` cancels an outside press, a focus-out and a trigger press while pending, and
returns Popover's runtime (an object inheriting it, one per runtime, so StrictMode's kept runtime
keeps it) with `confirm`, `cancelPress`, `bindPopconfirmPopup`, `bindCancel`, `bindTitle` and
`abort`. The Popup's `bind` hands `bindPopup` its part with an `initialFocus` that resolves
Popover's default to the bound Cancel, else the Popup, and warns once per root (in development)
when it opens with no Cancel or no name. A pending confirm's `AbortController` is aborted when the
store's `open` turns false and when the instance is destroyed; a settlement after that is ignored,
and a rejection is passed on through the promise it chains. `PopconfirmHandle` is `PopoverHandle`
named `'Popconfirm'`. Its `announce` is `internal`, so no prop, and its runtime ignores it. No line of `src/popups/` changes. Tests: `test/popconfirm.test.ts` in Node;
the behaviour is the neutral suite in `tests/ui/src/popconfirm/`. The index also
exports `popoverPrimitive` and `popoverTags`, which that test compares against.

## Citation

`src/citation.ts` is Citation, a component upstream does not have: `citationPrimitive`,
`citationTags`, `citationDocs`, `citationSamples`, `citationTree`, `getCitationText`,
`getCitationPages` and `getCitationTriggerTag`. It is built on `popoverPrimitive` as Popconfirm is:
its `api` is an object inheriting Popover's runtime, one per runtime. One root holds every marker of a
text and the one popup they share. It has no `asleep`: the back links need the mounted markers.

- Numbers, names, ids and `href`s are read from `sources`, `references` and `baseId` (which the
  renderer fills from its id helper), so they are in the server HTML. Nothing counts render order: a
  marker's id is the author's, the one `occurrence` or `references` gives, else the renderer's `key`.
- The Trigger is Popover's with `openOnHover` on and a `closeDelay` of 100. Its payload is its sources,
  by number. With no known source it is text (`getCitationTriggerTag` gives `span`), is not registered
  with Popover and has none of its attributes. It closes the popup when it leaves while open.
- The page is kept with the Trigger it belongs to (`paged`), so another marker starts at its first
  source; a new open clears it. Status writes its own text and is empty until the pager moves.
- A press or a key on another marker while the popup is open moves the focus into the popup
  (`refocusOnTriggerPress`), also on the marker a hover gave it to. An open popup that names no marker
  belongs to the first in document order, so a hydrated page picks the one a browser render picks.
- Markers register in a `CompositeListController`, which gives the back links their document order.
- `navigate` calls `onNavigate`, closes the popup for a ListLink with reason `link-press` and no return
  focus, focuses the target, scrolls it into view and marks the pair until the next navigation or a
  press outside it. It never prevents the click, so the browser still follows the `href`.

`src/popups/initialFocus.ts` (`withInitialFocus`) gives a popup its own default focus; Popconfirm uses
it too. The renderer fills the `source` of a BackLink from its ListItem and a `key` for every Trigger,
NoteRef, Page, ListItem and BackLink. Tests: `test/primitive/citation.test.ts` and
`test/citation-browser.test.ts`.

## Spotlight

`src/spotlight.ts` is Spotlight, a command palette upstream does not have
(`docs/design/log/spotlight.md`, decision 88, BN-541; `docs/design/log/as-built/541-core.md`):
`spotlightPrimitive` and `spotlightTags` read `dialogPrimitive.definition` (the Root and Dialog's
parts), and `spotlightCommandPrimitive` and `spotlightCommandTags` read
`autocompletePrimitive.definition` (Input, List, Group, GroupLabel, Item, Separator, Empty and
Status). Two instances, because one primitive cannot hold two `popup` capabilities and both
runtimes write `open`, `mounted` and `transitionStatus`; the command one keeps the name
`autocomplete`. The renderer makes the command instance inside the Popup with
`createSpotlightCommandOptions(rootInstance)`, which forces the inline, always open, auto
highlighted list mode and routes the query and the item press to the Root. The Root holds the
query (row 30: cleared on each open), registers `hotkey` through `registerHotkey` once it has
hydrated (one registration per Trigger, with the Trigger as `control`, or one without, and one more
while open), closes on an item press with `'item-press'` unless the Item has
`closeOnClick={false}`, makes the Input the Popup's default initial focus, and warns once per root
in development. Item writes `aria-selected="true"` while highlighted; Status has `delay` and the
state `{ count, settled }`. `SpotlightHandle` is `DialogHandle` named `'Spotlight'`
(`DialogHandle` now takes the name). No line of `src/popups/` or `src/internals/` changes. Tests:
`test/spotlight.test.ts` in Node and `test/primitive/spotlight.test.ts` in jsdom; the behaviour is
the neutral suite in `tests/ui/src/spotlight/`.

## Combobox and Autocomplete primitives

`src/combobox-primitive.ts` is `comboboxPrimitive`, `comboboxTags` and the pieces Autocomplete
shares (`comboboxSharedOptions`, `comboboxUses`, `comboboxSlots`, `comboboxState`, `comboboxApi`,
`ComboboxKind`); `src/autocomplete.ts` is `autocompletePrimitive` and `autocompleteTags` (BN-490).
Both run `createComboboxRuntime(kernel, host)` (`src/popups/comboboxRuntime.ts`) on
`createPopupRuntime` with `comboboxPreset`: the store, the input's and the trigger's presses
(`createClick`, `mousedown-only` on the input), `Dismiss`, the focus manager of a popup that holds
the input, the anchored placement with the modal scroll lock and internal backdrop, and the
filtering of the `items` prop. The highlight and its keys are the listbox engine's (`listboxRoot`
on the `input` slot, virtual focus); a press goes through the engine's `pressItem` to its `commit`,
which applies it with `ComboboxRootController.handleSelection`. A `ComboboxKind` says how a kind
reads its selection and input value: Combobox has the controlled `value` and `inputValue`,
Autocomplete the controlled `value` (the input's) with inline completion in `inlineValue`. A change
a render writes runs the runtime's effects on the root's commit (`api.commit()`, with
`api.deferredVersion()` in the renderer's commit deps), as upstream's layout effects; `afterEffects`
runs after them, and `ComboboxKind.setup` follows what a kind needs beside the runtime; the setup
runs inside `api.holdEffects`, so what it asks of `afterEffects` waits for the root's first commit
even when a renderer builds the api outside a render (BN-596).
Three internal options, off while unset, serve a component built on the combobox (MentionInput,
BN-566): `inputQuery` (the input is the caller's: the query filters, the runtime never writes the
input, binds it with `api.bindDetachedInput` and sees what `api.detachedInputEvent` forwards),
`caretAnchor` (the input's character the popup anchors to, `createTextControlAnchor` of
`src/popups/textControlAnchor.ts`, client only) and `onItemPress` (a press calls it in place of
selecting; `api.clickHighlightedItem` presses the highlighted item).
`PopupRuntimeConfig.animatedElement` names the element the transitions wait for (an inline list's
dialog). Tests: `test/primitive/combobox.test.ts`, with 100 asleep instances of each.

## Avatar primitive

`src/avatar.ts` is `avatarPrimitive` and `avatarTags` (`{ root: 'span', image: 'img', fallback:
'span' }`, re-exported as `primitive` and `tags` from `src/avatar/primitive.ts`, BN-469) beside
`preloadImage` and `getRenderedImageStatus`. The image's status is the instance's state, so Root,
Image and Fallback read one value. The Image's slot props are its source props, `keepMounted` and
`onLoadingStatusChange`, the Fallback's `delay`; both slots are the `avatar` capability's, so the
binding runtime adds no presence styles and the runtime in the primitive's `api` writes the
image's enter and exit as state (`transitionStatus`, `data-starting-style`, `data-ending-style`,
the exit waiting for the element's animations). A renderer runs `api.image()` (the preload, or
with `keepMounted` the element's status) when the Image mounts and when a source prop,
`keepMounted` or its `render` element changes, `api.mountImage()` over the Image's life (its
unmount sets `idle`), and `api.fallback()` (the delay, the runtime's `Timeout`) when the Fallback
mounts and when `delay` changes; each reads its part's props from the part's last evaluation
(`PartHandle.props`, core). A status reported last stays silent, `idle` is never reported. The
runtime survives a destroy and keep in the same task, as presence's. A `keepMounted` image whose
`render` drops the ref reports its `load` and `error` through the Root's capture listeners
(`attachRoot`, the Root's `bind`). Tests:
`test/primitive/avatar.test.ts`.

## Collapsible primitive

`src/collapsible.ts` is `collapsiblePrimitive` and `collapsibleTags` (`{ root: 'div', trigger:
'button', panel: 'div' }`, re-exported as `primitive` and `tags` from
`src/collapsible/primitive.ts`, BN-471) beside `CollapsiblePanelController`, which Accordion and
the renderers not yet moved keep using. The options are `open` (controlled, `defaultOpen`,
`onOpenChange` with `trigger-press` and `none`), `disabled` and `renderer` (`{ flushSync }`, so
the end of a close commits before paint). The Trigger is `pressable` with `aria-expanded` and
`aria-controls` (a `ref` to the panel while open); the Panel is the `collapsible` capability's
slot, so the binding runtime adds no presence styles: the runtime in the primitive's `api` writes
the root's transition status in frames of the shared `AnimationFrame` scheduler (upstream's
`useTransitionStatus`, so the close pass's frame never runs in the frame that wrote `ending`) and
runs the controller's layout,
`hidden="until-found"`, open-complete and close passes after each commit of the panel
(`watchProps`), with the measured size as state (`--collapsible-panel-height`, `-width`). A
`beforematch` opens through `onOpenChange` with the `none` reason. A renderer gives the Panel
`getCollapsiblePanelAnimationOverride(instance)` (`animation-name: none` while an initially open
or Activity-revealed panel must not replay its keyframes) after the author's style. Tests:
`test/primitive/collapsible.test.ts`.

The panel runtime is `collapsibleApi(kind)`, shared with Accordion's items (BN-486): a
`CollapsibleKind` says where `open` comes from, the panel's flags, whether a press writes the
state itself, and how a change runs its callbacks. `getPanelAnimationOverride(kind, instance)` is
the override for any kind.

## Accordion primitive

`src/accordion.ts` is two primitives (BN-486). `accordionPrimitive` (`accordionTags`, `{ root:
'div' }`) holds `value` (controlled, `[]` by default, `trigger-press` and `none`), `multiple`,
`disabled`, `hiddenUntilFound`, `keepMounted` and the deprecated `orientation` and `loopFocus`,
which only write `data-orientation`: there is no roving focus. Its items register their elements
with a `CompositeListController` for `data-index`. `accordionItemPrimitive`
(`accordionItemTags`: `root`, `header` (`h3`), `trigger` (`button`), `panel`) is a Collapsible
whose `open` is whether the root's `value` holds the item's `value`; the renderer gives it the
root's instance as the internal option `root` (a `linked` state key from then on) and a generated
`value` when the author gives none. A press runs the item's `onOpenChange`, then the root's
`onValueChange` with the same details. The panel exposes `--accordion-panel-height` and `-width`;
a renderer gives it `getAccordionPanelAnimationOverride(instance)` after the author's style.
`accordionDocs` names the item's primitive on its parts (`primitive`), which
`scripts/ui/docs/primitive.ts` reads.

## Scroll Area primitive

`src/scroll-area.ts` is `scrollAreaPrimitive`, `scrollAreaTags` (`root`, `viewport`, `content`,
`scrollbar`, `thumb`, `corner`, all `div`) and `scrollAreaDocs` (BN-487), beside the controllers
and helpers the other renderers still import (`ScrollAreaRootController`,
`ScrollAreaViewportController`, `observeScrollAreaContent`, `handleScrollbarTrackPress`,
`listenToScrollbarWheel`). The state is the root's: the scrolling, hover and touch flags, whether
a scrollbar was measured, the thumb and corner sizes, the hidden state and the overflow edges.
The api runs both controllers over the elements each slot's `bind` attaches, and measures again
in a microtask after a part attaches and on a change of the hidden state, the direction
(`renderer.rtl`) or `overflowEdgeThreshold`. A scrollbar is present while its axis overflows or
with `keepMounted`, the corner while both do; a thumb takes its scrollbar's `orientation` from the
renderer. `rootId` (internal) names the viewport's and scrollbars' `data-id`. The root's
`pointerover` and `pointerout` stand for React's enter and leave.

## Radio primitive

`src/radio.ts` is `radioPrimitive` and `radioTags` (`{ root: 'span', indicator: 'span' }`,
re-exported as `primitive` and `tags` from `src/radio/primitive.ts`, BN-474) beside
`getRadioRootProps`, `getRadioInputProps`, `resolveRadioState` and `RADIO_DEFAULTS`, which the
renderers not yet moved keep using. The options are `value`, `id`, `disabled`, `readOnly`,
`required` and `nativeButton`; the group is state: a renderer's `radioParent` capability writes
`api.setParent(parent)` (`RadioParent`: the group's checked value, `disabled`, `readOnly`,
`required`, `name`, `form`, `touched`, the Field.Item's `itemDisabled`, `setCheckedValue`,
`setTouched`, `setFieldTouched`, `registerInputRef`) before the Field capability
reads the state, `NO_RADIO_PARENT` outside a group, and an equal parent writes nothing. The root
is `pressable` and forwards the press to the hidden input, whose change sets the group value with
the `none` reason and touches the Field unless canceled; an arrow key's focus clicks the input.
The Indicator is the `radioParent` capability's slot, so the binding runtime adds no presence
styles: the runtime writes its `transitionStatus` (the clear after `flushStyles`, as presence's) and exit (`attachIndicator`, the slot's
`bind`), and `attachInput` (the input's `bind`) registers the input with the group, again on each
change of checked or disabled; in a group `fieldControl`'s `registration` registers it with the
Field's validation. After the input's change, it and the other radios of its `name` put their
`checked` back from their state, at once and again in a microtask: a change the group does not apply
(canceled, or controlled) leaves the radios the browser unchecked as they were, and a second click
in the same task starts from the value the first one set. The runtime survives a destroy and keep in the
same task, as Avatar's. `fieldControl`'s `grouped` (always) leaves the Field to the group, and
`groupBlur` the blur and the input: `FieldControlLink` registers no control, sets filled once
checked, clears the Field's `validation.inputRef` when it holds this input, and a blur in a group
leaves the Field focused. Tests:
`test/primitive/radio.test.ts`.

## Slider primitive

`src/slider.ts` is `sliderPrimitive` and `sliderTags` (`{ root: 'div', label: 'div', value:
'output', control: 'div', track: 'div', thumb: 'div', input: 'input', indicator: 'div' }`,
re-exported as `primitive` and `tags` from `src/slider/primitive.ts`, BN-477) beside
`SliderControlController`, which the runtime in the primitive's `api` drives and the renderers not
yet moved keep using. The options are `value` (controlled, `defaultValue`, `onValueChange` with
`input-change`, `track-press`, `drag`, `keyboard` and `none` and `details.activeThumbIndex`),
`onValueCommitted`, `disabled`, `format`, `locale`, `max`, `min`, `minStepsBetweenValues`, `step`,
`largeStep`, `name`, `form`, `orientation`, `thumbAlignment`, `thumbCollisionBehavior`, `id` and
`renderer` (`{ flushSync, rtl }`). The thumb and its `input` are keyed slots with the props `key`,
`index` and `disabled` (the input also `aria-label`, `getAriaLabel`, `aria-valuetext` and
`getAriaValueText`); a thumb without `index` takes its place among the mounted thumbs in document
order (`thumbKeys`, `-1` before the mount). The Field is the `fieldControl` behavior with
`idOnRoot`, `focusParts` and `filled: false`: the inputs' focus and blur handlers own its focused and
touched state through `api.fieldScope()`. Parts read the clamped, sorted values with
`getSliderViewValues(state, options)`; `getSliderThumbIndex` and `getSliderValueText` serve a
renderer's Thumb and Value. The Label's `id` and the input's `aria-labelledby` come from
`src/own-label.ts`: an input rendered after its Label is named by it in the server HTML, while the
root, which renders first, is named once the Label has mounted. The root's style is
`--slider-range-start` and `--slider-range-end` (`getSliderRootStyle`): the first and the last value
as percentages of `min` to `max`, both measured from `min`, so what is drawn over the same scale
can show the range from CSS. They are places on the value scale, not of the thumbs, so they need no
measurement with any `thumbAlignment`. Tests: `test/primitive/slider.test.ts`.

## Field primitive

`src/field.ts` is `fieldPrimitive` and `fieldTags` (`{ root: 'div', label: 'label', description:
'p', error: 'div', item: 'div' }`, re-exported as `primitive` and `tags` from
`src/field/primitive.ts`, BN-475); Fieldset and Form are core's (`fieldsetPrimitive`,
`formPrimitive`). The options are the Root's props plus `form`, `fieldsetDisabled` and
`labelable`, which the renderer reads from its contexts; the runtime in the primitive's `api`
holds core's `FieldValidation` and `FieldRegistry` and the validity transition. Label,
Description and Error take the labelable scope (`scope`), a `key` and their `id` as slot props and
hold their ids in it; the Error is present while `isFieldErrorRendered(match)` and shows
`api.errorMessage(key, match)`. `api.context` and `api.validity` are the Field context and
`Field.Validity`'s value. Field.Control is the Input primitive. Tests:
`test/primitive/field.test.ts`.

## NumberField primitive

`src/number-field.ts` is `numberFieldPrimitive` and `numberFieldTags` (`{ root: 'div', group:
'div', control: 'input', increment: 'button', decrement: 'button', scrubArea: 'span',
scrubAreaCursor: 'span' }`, re-exported as `primitive` and `tags` from
`src/number-field/primitive.ts`, BN-476) beside the controllers and helpers the renderers not yet
moved keep using. The options are today's Root props (`value` controlled with `defaultValue` and
`onValueChange` with ten reasons and `details.direction`, `onValueCommitted`, `min`, `max`, the
three steps, `format`, `locale`, `name`, `form`, `allowWheelScrub`, `snapOnStep`,
`allowOutOfRange`, `disabled`, `readOnly`, `required`, `id`) and `renderer` (`{ flushSync,
ownerStack }`). The visible input is the slot `control`, the Field's control (`fieldControl` with
`focusParts`: its handlers own focus, touch and blur validation, through `fieldScope()`); the hidden
`type="number"` input is `hiddenInput`'s slot `input`. The runtime in the primitive's `api` holds
the typed text (`typed`, shown until a blur or a step commits it), a press-and-hold controller per
stepper, a scrub controller per scrub area and the wheel listener. The cursor has no `present`: a
renderer shows it while `isNumberFieldScrubCursorShown(state, area)`, in a portal. Tests:
`test/primitive/number-field.test.ts`.

## OTPField primitive

`src/otp-field.ts` is `otpFieldPrimitive` and `otpFieldTags` (`{ root: 'div', slot: 'input' }`,
re-exported as `primitive` and `tags` from `src/otp-field/primitive.ts`, BN-478) beside the focus
helpers the renderers not yet moved keep using. The options are upstream's Root props (`value`
controlled with `input-change`, `input-clear`, `input-paste` and `keyboard`, `length` required)
and `renderer` (`{ direction, id, labelledBy }`). The root is the `group`; each input is the keyed
`slot` (`key` its index in the render order, `aria-label`); the hidden `input` slot holds the whole
value for the form, autofill and validation (the `hiddenInput` capability's slot, present while
`length` is valid). The runtime in the `api` handles the inputs' events, orders the bound inputs
by document position, moves the focus after each commit of the root (`watchProps`), and runs
`onValueComplete` and the auto-submit there. The Field side is `fieldControl({ focusParts: true })`,
as Slider's: the runtime reports one focus and one blur per visit to the group to `fieldScope()`'s
Field (touched, focused, the `onBlur` validation). Tests: `test/primitive/otp-field.test.ts`.

## Switch thumb press

`switch` exports `focusRootOnPress(root, event)`, the web Switch root's `mousedown` handler: a
primary-button press on a descendant of a focusable root (its thumb), not prevented, is prevented
and focuses the root with `focusVisible: false`. WebKit otherwise starts the next Tab or Shift+Tab
from the pressed thumb inside the focused root, and Shift+Tab lands on the root again (BN-672).
The five do not call it.

`switchPrimitive` is core's Switch with root `pointerdown` and `keydown` handlers (`withBehavior`)
that every package renders: `markPressInFocusedRoot` and `resetFocusNavigationStart`. After a press on a descendant of a root that already has focus
(no focus change, so WebKit's starting point stays on the thumb), the next Shift+Tab on the root
removes and inserts its children in place before the browser navigates, which moves the starting
point to the root; the root keeps focus and fires no `blur` or `focus` (BN-676).

## Build

`bun run build` writes `dist/`: ESM and `.d.ts`, one file per source module (tsdown, unbundled),
and a publishable `package.json` whose `exports` are `.`, `./<module>` and `./popups/<module>`.
`sideEffects` is `false`. The `@hamur/ui-utils` modules it imports (upstream's utils, from this
workspace) are bundled into `dist/vendor/utils/` with only the names it uses, so the output
imports no React. `dist/` is what gets published; `bun pm pack` packs it
for `scripts/ui/pack-check.ts`.

## Composite

`popups/compositeRoot` exports `CompositeRootController`, the roving tab stop every composite in
every adapter runs on (Toolbar, Tabs, RadioGroup, Menubar, the public Composite and the rest;
`docs/design/log/composite.md`). The key path is upstream's: containment (`onKeyDown` and `onFocus`
ignore a target outside `getRootElement()`; `onRelayedKeyDown` is Menubar's relay without the
check), typeahead (`typeahead`, dom's `Typeahead` over the controller's `labelsRef`), the key and
modifier filter, the fields (the caret rule for text inputs and textareas; a `select`, an editable
element and the caret-less input types keep every key), the grid (`grid`, built by
`popups/gridNavigation`'s `gridNavigation({ cols, itemSizes, dense })`, which skips the cell map
without `itemSizes`), the one-dimensional move, Home and End, and `onLoop` on every wrap. Every index
change is a request with core's `ChangeEventDetails` (`keyboard`, `focus-in` through `onItemFocus`,
`none` for the registry and `onHighlightedIndexChange`): the adapter's `onHighlightedIndexChange`
is asked when the index differs, `cancel()` leaves the key, the focus and the tab stop alone, and
`allowPropagation()` skips the stop (`stopEventPropagation` defaults to `true`). The first
registration and `onDisabledIndicesChange()` read no computed style. `getCompositeGrid` and
`checkCompositeItemSizes` give the public Root its navigator and the development warnings. `onFocus`
selects the text of a text field on every focus, as upstream's; only with `keepCaretOnPress` (the
public Root's) does a focus made by a press (`onPointerDown`) leave the caret.
`test/compositeRoot.test.ts` drives the controller on jsdom elements through a minimal adapter.
`composite` exports `compositePrimitive` and `compositeTags` (BN-526): the public Composite as a
primitive, a roving focus root (`rovingFocusRoot`) whose Items are a keyed slot
(`rovingFocusSlots`), and `guessCompositeIndex`, the render-order index an Item passes as `guess`
until the first map. `docs/design/log/as-built/526-core.md` says how a renderer wires each part.

## Carousel controls

`carousel-controls` exports `carouselControls({ root, previous, next, onInit })`, an Embla plugin
(Embla 8's `name`/`options`/`init`/`destroy` shape, typed structurally so dom does not depend on
Embla) for the styled layer's Carousel (`packages/ui`, BN-326). On `init` it finds the carousel
root (the closest ancestor of Embla's root node matching `root`) and, inside it but not inside a
nested root, the controls matching `previous` and `next`: it disables them while
`canScrollPrev()`/`canScrollNext()` is false (the `disabled` property, or `aria-disabled` on an
element without one), read again on Embla's `select` and `reInit`; a click on one scrolls to the
previous or next snap; ArrowLeft and ArrowRight in the root (capture phase) scroll and prevent the
key's default; then it calls `onInit(api)`. `destroy` removes all of it. Its `options` stay `{}`,
so a plugin created on every render compares equal and a framework binding does not re-initialise
Embla. `test/carouselControls.test.ts` covers it in jsdom with a fake Embla.

## Breadcrumb

`breadcrumbPrimitive` and `breadcrumbTags` (BN-529) are Breadcrumb as a primitive: the `root`
`nav` named by `labels.root` unless given `aria-label` or `aria-labelledby` (both internal slot
props), the `list` `ol` and its `item` `li`s, the `link` (`active`: `aria-current="page"` and
`data-active`), the `page` (`aria-current="page"`), and the `separator` and `ellipsis`, hidden from
assistive technology. A Separator bound as an `li` inside a bound Item warns in development, a
microtask after its `bind`. Beside it: `BREADCRUMB_SEPARATOR_TEXT` and `BREADCRUMB_ELLIPSIS_TEXT`
(the default children), `getBreadcrumbCollectionEntries(options, items, collapse)` (a
Collection's entries with the Root's labels) and `warnBreadcrumbCollapse(collapse)` (the
Collection's development warning). `test/primitive/breadcrumb.test.ts` mounts the slots in jsdom.

## Pagination

`pagination` exports `getPaginationControl(options)`, the element and props of an Item, First,
Previous, Next or Last: an `<a>` with the built `href` (and `rel="prev"`/`rel="next"` on Previous
and Next) when the root has `getPageHref`, a `<button>` otherwise; `aria-current="page"` on the
current Item; at a bound a link loses `href` and `rel` and gets `role="link"`, `aria-disabled` and
a prevented click, and a button gets `aria-disabled` (or native `disabled` with
`focusableWhenDisabled={false}`) through the adapter's button behavior, from the returned `button`
options; a link click with a modifier key or another button changes nothing. Beside it:
`getPaginationRootProps`, `getPaginationCompositeOptions` (the shared composite root in
`focusMode="roving"`), `getPaginationPageSize` and `changePaginationPageSize`,
`getPaginationStatusProps` with `PaginationStatusTracker` (the Status live region, empty until the
first change), `keepPaginationPressFocus` and `checkPaginationValue` (the one development warning
for a value out of range). `test/pagination.test.ts` renders each control into real elements in
jsdom.

`paginationPrimitive` and `paginationTags` (BN-529) are Pagination as a primitive on those
helpers: `value` and `pageSize` are controlled keys, every part reads
`getPaginationPrimitiveModel(state, options)` (cached by its inputs), the five controls are links
with `getPageHref` and buttons otherwise (`getPaginationControlTag`) and the items of a roving
focus group while `focusMode="roving"`, `last` is absent while the number of pages is unknown,
`pageSize` changes the size and keeps the first item of the page, and `status` writes its text
after each change. `test/primitive/pagination.test.ts` mounts the slots in jsdom.

## Rating

`rating` exports `RatingController` (constructed with `getParams()`, disposed with `dispose()`):
`getRootProps` (the `radiogroup` of RadioGroup with `aria-orientation` and the preview's end on
`pointerleave`), `getItemProps(index)` (`role="radio"`, `aria-checked`, the name, the roving
`tabIndex` on the checked or first enabled star, `--rating-item-fill`, the keys with focus moved to
the star of the new value, the press position mirrored in RTL, the hover preview for mouse and pen
only), `setItemElement`, `sync` (a value change ends the preview), `syncInput` (the form's `reset`
restores `defaultValue`) and `checkName` (the development warning for a group without a name).
Beside it: `getRatingClear` with `isRatingClearNamed` (Clear's own name: `aria-label`,
`aria-labelledby` or non-blank text), `getRatingValueProps`, `getRatingInputProps` (the hidden
input, whose focus moves to the tab stop), `getRatingDisplayRootProps`, `getRatingDisplayItem`,
`getRatingPointerFraction`, `createRatingChangeDetails` and `checkRatingProps`.
`test/rating.test.ts` binds the props to real elements in jsdom through a minimal adapter.

`ratingPrimitive` and `ratingTags` (BN-508) are the Root (`root`, the `radiogroup`), the stars
(`item`, keyed by their `value` prop), Value, Clear and the hidden input (`input`, which a
renderer renders after the Root), with the controller (one per instance) as the runtime: the
stars' handlers are its `getItemProps` handlers, and the Root's `pointerleave` its `endPreview`.
`ratingModel(state, options)` is the model the parts render, kept while its inputs are equal.
State holds `previewValue` and the `disabledItems` the stars register. The Root is its Field's
control through `RatingFieldLink` (a `GroupFieldLink` whose control is the star with the tab
stop) and owns the Field's blur. The internal `direction` option is the text direction; Clear's
internal `named` says whether the author names it. `ratingDisplayPrimitive` and
`ratingDisplayTags` (`rating-display`) are RatingDisplay: the image Root named by the label unless
`aria-label` or `aria-labelledby` is given, and the stars with their fill;
`ratingDisplayModel(options)` is the model.

## File Upload

`file-upload` exports `FileUploadController` (constructed with `getParams()`, disposed with
`dispose()`): `getInputProps` (the one `input type="file"`: the picker and the form value, hidden,
out of the tab order, its focus handed to the control, a read-only label click prevented, an empty
picker result ignored), `syncInput` (the input's files rewritten from the value through
`DataTransfer`, the form's `reset` restoring `defaultValue`), `open`, `add` and `addDataTransfer`
(the attempts, queued while a folder is read or a `validate` is pending), `remove` (focus to the
next remove button, else the previous, else the control), `clear`, `announce` and `getStatusProps`
(the status region, the same text twice made a new mutation), `getRootProps` (paste of files while
focus is inside, text winning in a text field when the clipboard also holds text other than the
files' names, paths or an address, Field's focus and blur), the document listeners
(`data-document-dragging` and the drop guard outside every Dropzone and editable field), `getControlElement` and `checkName`. Beside
it: `FileUploadDropzoneController` (the entered-elements set, `dropEffect`, the verdict, the drop,
a press that skips labels and controls inside), `FileUploadPreviewController` (one object URL per
image file, revoked on change and unmount, at once once its Item unbinds), `readDataTransferFiles` (folders read in batches until
empty), `getFileUploadItemRemove`, `getFileUploadClear`, `getFileUploadControlLabelledBy`,
`isFileUploadButtonNamed`, `omitFalseAriaDisabled`, `createFileUploadChangeDetails`,
`checkFileUploadProps` and `checkFileUploadDropzone`. `test/file-upload.test.ts` binds the handlers
to real elements in jsdom through a minimal adapter.

`fileUploadPrimitive` and `fileUploadTags` (BN-515) are the component as a primitive, with
`FileUploadController` as its runtime (one per instance, made by the api) and a
`FileUploadDropzoneController` per bound Dropzone: slots `root` (`actionsRef.add(files)` runs the checks of a pick with reason
`imperative-action`), `dropzone` (keyed, a `pressable`
button unless `openOnPress` is `false` or a Trigger is bound inside it), `trigger` (keyed,
`pressable`), `list`, `item` (keyed), `itemPreview`, `itemName`, `itemSize`, `itemError`,
`itemRemove` (`pressable`), `clear` (`pressable`), `input` (the file input) and `status`, with
`FileUploadFieldLink` as its Field side. The parts placed in an Item take its `FileUploadPartItem`
as the `item` prop; an ItemPreview's object URL is made by `attachPreview`, which the renderer calls
from the ItemPreview. The controllers' handlers the slots call (`handlePaste`, `handleInputClick`,
`handleInputChange` and the Dropzone's `handleClick` and drag handlers) are public now.
`docs/design/log/as-built/515-core.md` says how a renderer wires each part;
`test/primitive/file-upload.test.ts` mounts the slots in jsdom.

## Carousel

`carousel` exports `CarouselController` (constructed with `getParams()`, disposed with `dispose()`,
attached with `connect()`): the Root, Viewport, slide and tab elements (`setRootElement`,
`setViewportElement`, `setSlideElements`, `setTabElement`), `readLayout` and `measure` (the
Viewport and the slides into core's layout through `ResizeObserver`, none without a size), `sync`
(after each render: the scroll to a changed value, instant the first time and under reduced
motion, and the rotation timer with its remaining time across holds), the settle of a scroll
(`scrollend`, or 100 ms after the last `scroll` event) into one `scroll` or `drag` change and the
scroll back when it is canceled or not followed, `press`, `selectPage`, `scrollTo` and `move`
(`actionsRef`), `handleTabListKeyDown`, the mouse drag with pointer capture and the click it
cancels, `toggleRotation`, `applyReducedMotion`, the hold and stop events (hover, keyboard focus
in, a hidden page, a drag or user scroll, user navigation), and `checkName` and
`checkAutoplayControl` (the development warnings). Beside it: `getCarouselRootProps`,
`getCarouselViewportProps`, `getCarouselSlideProps`, `getCarouselControlProps`,
`getCarouselAutoplayControlProps`, `getCarouselTabListProps`, `getCarouselTabProps`,
`getCarouselEdges`, `createCarouselValueChangeDetails`, `prefersCarouselReducedMotion` and, in
`carousel-prehydration`, `getCarouselPrehydrationScript`. `test/carousel.test.ts` drives the
controller on jsdom elements with stubbed boxes through a minimal adapter.

`carouselPrimitive` and `carouselTags` (BN-534) are Carousel as a primitive, with
`CarouselController` as its runtime (one per instance): slots `root`, `viewport`, `slide` (keyed,
indexed by DOM order once bound), `previous` and `next` (`pressable`), `autoplayControl` (present
with `autoplay`), `tabList`, `tab` (`pressable`) and `value`. Every part reads
`getCarouselStateModel(state, options)`, core's model cached by its inputs;
`getCarouselPages` gives a TabList's pages. `docs/design/log/as-built/534-core.md` says how a
renderer wires each part; `test/primitive/carousel.test.ts` mounts the slots in jsdom.

## Stories

`stories` exports `storiesPrimitive` (Root, Progress, ProgressSegment, AutoplayControl, MuteButton,
Viewport, Item, Previous, Next), `storiesTags`, `storiesDocs`, `storiesSamples` and `storiesTree`. An
Item and a ProgressSegment have their `index` as a prop and the Root its `count`, so the server renders
the names, the shown Item and the segments. Once the Root is bound the current Item's first `video` or
`audio` is the clock (from 0, on to the next Item on `ended`, or at the Item's `duration` if that comes
first); without one, or with a broken or endless one, `performance.now()` is, once its images have loaded.
`--stories-progress` is written on the current segment in each frame, with no render. `waiting` makes the
Item load; a refused `play()` mutes and tries again, then stops, and `silenced` and `blocked` say so while a
controlled `muted` or `playing` does not follow; media paused by something else stops the stories; media
that starts by itself in another Item is paused, and a stop pauses every media of the Item. A new source
starts the Item over. After a change of the content its images and the focus are read again. The clock waits for the first report
of an `IntersectionObserver` on the Root. A press on the Viewport or a zone (`LongPressController`), focus
in the Viewport, a hidden page and a Root off the screen hold it. The arrow keys are read on the Root.
Focus in an Item that is hidden moves to the Viewport. What was seen (`onItemSeen`) is kept per instance:
give the Root of another group another key. `test/primitive/stories.test.ts` and, in a browser,
`test/stories-browser.test.ts` cover it.

## Splitter

`splitter` exports `SplitterController` (constructed with `getParams()`, disposed with `dispose()`,
attached with `connect()`): the Root, Panel and Separator elements (`setRootElement`,
`setPanelElements`, `setSeparatorElements`), `readMetrics` and `measure` (the shared space as the
sum of the Panels' sizes, the font and viewport sizes, through a `ResizeObserver` on the Root and
the Separators), `sync` (after each render: the first layout through `initialize` without
`onValueChange`, panel set changes with `missing` and `initial`, a value the app changed taken as
the requested layout, pending px default sizes at the first measurement, and the layout a container
size forces with `container-resize`; none commits), `getConstraints`, `getSizes`,
`getPendingKeys`, `isMeasured`, `getSeparatorIndex` and `getSeparatorValues` (`null` while the
Separator is static), the Separators' pointer drag with capture from the layout at press (ended by
`pointerup`, `pointercancel`, `lostpointercapture` and window `blur`, one commit), focus on press
with `focusVisible: false`, the keys (`step` and `largeStep` resolved like a size) and the double-click, `resize`, `collapse`, `expand` and
`reset` (`actionsRef`), and `checkSeparatorNames`, `checkOrder` and `checkValue` (the development
warnings). Beside it: `getSplitterRootProps`, `getSplitterPanelProps` (`inert` at size 0) and
`getSplitterSeparatorProps` (static or widget, the rounded values, the value text, the primary
panel's name). `test/splitter.test.ts` drives the controller on jsdom elements with stubbed boxes
through a minimal adapter. `splitterPrimitive` and `splitterTags` (BN-531) are Splitter as a
primitive, with `SplitterController` as its runtime: the keyed `panel` and `separator` parts
register through their `bind`, and the renderer passes `getSplitterFallbackShare` of the Panels it
renders as the internal `fallbackShare` option. Until the parts are registered (the server, the
render that hydrates) each Separator is a widget with the values of the Panel rendered before it,
in render order, the Panels after it taken as one without limits (static when its `primaryPanel`
is `after`). A part's release and the bind of the part that
takes its place a microtask later lay out as one change (`missing` alone), and `sync` does not rely
on the renderer holding the first layout's `initialize` write. `docs/design/log/as-built/531-core.md`
says how a renderer wires each part.

## Password Input

`password-input` exports `PasswordInputController` (constructed with `getParams()`, attached with
`connect()`, disposed with `dispose()`, every listener on one `AbortController` renewed when an
element or the form changes): the Input and Toggle elements (`setInputElement`,
`setToggleElement`), the Toggle's `pointerdown` prevented while the Input is focused and a pointer
press that focuses the Input (a keyboard press leaves focus on the Toggle), `request` (reports the
change), `applyVisible` (after every render: when the type differs, reads the selection, writes the
type and restores the selection synchronously, focused or not), the hide on the form's `submit` (always, with the type written at once) and
`reset` (one task later, unless prevented) and on a persisted `pageshow`, `update` (re-binds
when `input.form` changed) and the development warning for a Toggle inside a `label`.
`test/password-input.test.ts` drives the controller on jsdom elements through a minimal adapter.

`passwordInputPrimitive` and `passwordInputTags` (BN-505) are the Root, the Toggle and the
Indicator, with the controller as the runtime (kept per instance); `visible` is the controlled key
and the internal `fieldDisabled` is the enclosing Field's `disabled`. The Input is its own
primitive, `passwordInputInputPrimitive` with `passwordInputInputTags`: a native-value
`fieldControl` linked to the Root's instance through the internal `root` option, whose id it
registers as the Root's `input` slot, the target of the Toggle's `aria-controls`.
`src/root-input.ts` holds that registration for SearchField too (`registerInputIdFromApi`, for the
first render and the server, and `registerInputIdFromPart`, from `bind`).

## Lightbox

`lightbox` exports `lightboxPrimitive` and `lightboxTags`: Dialog's runtime (modal, focus trap,
scroll lock, Escape and outside press, `finalFocus` on the Trigger of the item shown) with the
viewer's 20 parts. The Popup binds the keys, the polite status region (made on the client) and an
`aria-describedby` to a twin of the Value; the Viewport binds one pointer controller for the swipe
to change items, the swipe down to close, the pinch, the double tap and the pan while zoomed, and
writes the offsets as CSS variables (`--lightbox-pan-x`, `--lightbox-pan-y`, `--lightbox-zoom`,
`--lightbox-swipe-offset`, `--lightbox-swipe-progress`, `--lightbox-origin-transform`,
`--lightbox-origin-clip`). A Slide outside the current item is `inert`; a video in it is paused.
`getLightboxRenderedItems` and `parseLightboxRenderedItems` give the indexes the Viewport renders,
`getLightboxValueText` the Value's text, and `LightboxHandle` (Dialog's handle, the payload being
the index) `createLightboxHandle`. `test/primitive/lightbox.test.ts` covers it.

## Zoomable View

`zoomable-view` exports `zoomableViewPrimitive` (Root, Viewport, Content, ZoomIn, ZoomOut, Reset,
Pan with its `direction`, Value, and the `instructions` and `status` slots a renderer writes as the
Root's last children), `zoomableViewTags`, `zoomableViewDocs`, `zoomableViewTree`,
`zoomableViewSamples`, and the texts of Value and the instructions (`getZoomableViewValueText`,
`getZoomableViewInstructionsText`). The Viewport is a focusable `group`; it acts on keys only while
it has focus itself, and Escape fits before it reaches a dialog around it. The Content gets
`--zoomable-view-zoom`, `--zoomable-view-pan-x` and `--zoomable-view-pan-y`; the app's CSS writes
the `transform`. A zoom by a key, a button, a double tap or an action is announced once it is
applied. A new `src` or `srcset` fits the image again (`image-change`), and an image with `srcset`,
`width` and `height` gets a `sizes` that follows the zoom until it is unmounted or changed.

`pan-zoom` holds `PanZoomController`, the gestures it is built on: a drag, a pinch about its moving
midpoint, a double tap or double click, the wheel and Safari's gesture events. Its owner holds the
zoom: the controller asks for one (`onZoom`) and moves the pan in `sync()`, once the zoom is
applied, so a canceled or a controlled change leaves no wrong pan. A turn of the wheel belongs to
the box or to the page until it rests, and one over a scroller inside the content to that scroller.
`readPanZoomFrame` reads the box from the layout, which a transform or its transition does not
change. `test/primitive/zoomable-view.test.ts` covers both, and
`test/zoomable-view-browser.test.ts` the touches, the wheel and the layout in a browser.

## Prompt Input

`prompt-input` exports `promptInputPrimitive` (Root form, Submit, and the key description and
status slots), `promptInputInputPrimitive` (Textarea Autosize's definition with a `root` option),
their tags, `promptInputKeyHint` and `promptInputTree`. The controller sends on the form's submit,
clears the field, runs `submitAction` through decision 210's runner with a signal a stop aborts,
puts the text and files back when it fails into an untouched field, walks the history and announces
in the status region. The File Uploads and Voice Recorders inside the Root are found through
`file-upload-link`, which they register their roots in, so the files of all of them are sent and
cleared with the text, wait for one that is not ready, and go back to the component they came from.
`test/primitive/prompt-input.test.ts` covers it.

## Inline Completion

`inline-completion` exports `inlineCompletionPrimitive` (Root, Ghost, Accept, and the key description
and status slots), `inlineCompletionInputPrimitive` (Textarea Autosize's definition with a `root`
option), their tags, `inlineCompletionKeyHint`, `isInlineCompletionShown`, `inlineCompletionDocs` and
`inlineCompletionTree`. `InlineCompletionController` asks for a suggestion after a pause in typing,
aborts on an edit, a caret move, a blur or a composition, keeps the rest while the suggestion itself
is typed, and announces one that stands for `announceDelay`. One that was not shown yet waits for the
caret to come to the end, and one given for a field goes when another field takes its place. A Tab
whose `onAccept` is canceled is left to the browser. The field's value changes only on an
accept, through `insertText`, so undo takes it back. The Ghost is an overlay on the field's content
box: `text-indent` starts its first line at the caret that `measureTextControlRange` finds, an empty box
and a `<wbr>` let a word that does not fit there wrap whole, and it is clipped at the field. The controller writes
its text, its text style and its place, and `--inline-completion-caret-x`, `-y` and `-height` on the
Root while a suggestion is shown. The field makes room for the suggestion through the
`TextareaAutosizeController`'s `setSuffix(text)`. A `promptInputInputPrimitive` with the Root's instance
as its `completion` is the field too, and hands it each key before its own. A renderer puts
`keyHint` after the field, with its id in the field's `aria-describedby`, and `status` last in the Root.
`test/primitive/inline-completion.test.ts` covers it, and `test/inline-completion-layout.test.ts` the
Ghost's place in a browser.

## Insert text

`insertText(element, text, start, end, inputType)` (`insert-text`) replaces a range of a text field as
typing does: it focuses the field and goes through `execCommand`, so the browser's undo takes it back,
or through `setRangeText` and an `input` event of `inputType` where that does nothing. Prompt Input,
Mention Input and Inline Completion insert with it. `test/insert-text.test.ts` covers it.

## Image Compare

`image-compare` exports `imageComparePrimitive` (Root, Before, After, Divider, Handle and the
Handle's range `input` slot), its tags, `getImageCompareRootValue` and `imageCompareTree`. The
Root is the press surface: a mouse or a pen moves the divider at the press and drags it, keeping the
offset of a press on the Handle; a touch drags only once it moves along the axis and moves the
divider when a tap lifts; `pointercancel` commits nothing; a press on interactive content inside a
layer is left to it. `moveOnHover` follows a mouse and commits when it leaves. The input takes the
keys, writes `aria-controls` to both layers and warns a tick after it binds with no name. The text
direction is an internal `direction` option the adapters pass. `test/primitive/image-compare.test.ts`
covers it.

## Phone Input

`phone-input` exports `PhoneInputController`, which runs the number's Input on Masked Input's
`FormattedInputController` with a phone model (typed, pasted, dropped and autofilled text, the `+`
written with no country, the country following a typed or pasted calling code and an outside value,
never a deletion, `loadMetadata` once per calling code), and `phoneInputPrimitive`: Combobox's popup
parts (`comboboxUses`, `comboboxApi`) with the country as the selection and the search inside the
popup, plus the Root (`root`, a group), the Input (`control`, the Field's control), Value, Flag,
CallingCode and the hidden inputs of the number and the region. `ComboboxKind.field` lets a kind
keep the Combobox's Field link off its parts. `test/phone-input.test.ts` covers the controller.

## Availability Grid

`availability-grid` exports `availabilityGridPrimitive`, `availabilityGridTags`,
`availabilityGridTree`, `availabilityGridSamples` and `AvailabilityGridFieldLink`. The renderer
renders `dayButton` inside a DayHeader and `timeButton` inside a TimeHeader, and `hiddenInput` and
`status` as the Root's last children. `AvailabilityGridController` paints: a press previews a
rectangle in the instance's state and the release commits it once, on the value of that moment; the
slot is the one nearest to the pointer, so a drag that leaves the grid paints to its edge. A keyboard
rectangle (Shift and the arrows) paints each step over the value it started from. The preview, the
tab stop and the focused slot are keyed state, so a drag renders only the slots it changes.
`getAvailabilityGridData` gives a Grid's layout, `getAvailabilityGridActiveCell` what ActiveCell
shows, and the `get…Text` helpers the default texts. `test/primitive/availability-grid.test.ts`
covers it in jsdom and `test/availability-grid-browser.test.ts` with layout.

`hold-drag` exports `HoldDrag`, the gesture of a drag that leaves scrolling to the finger: a mouse
drags at once, a touch after a hold, and a touch that moves first scrolls. Scheduler, Sortable List
and Availability Grid use it. `watchTouch(element)` must run while the element is bound, not from the
press: a browser may settle whether a touch scrolls when it starts.

`drag-auto-scroll` takes an `inset`, how far a sticky header covers an edge, and exports
`getDragScrollport`, the scroll container and the edges a drag is measured against.

## Bottom Navigation

`bottom-navigation` exports `bottomNavigationPrimitive` (Root, List) and
`bottomNavigationItemPrimitive` (an Item's own instance: the Item, its Link, Icon, Label and Badge),
their tags, `bottomNavigationDocs` and `bottomNavigationTree`. The Link is `aria-current="page"`
and `data-active` from `active`, on the server too; once it binds, the Item, Icon, Label and Badge
follow it, and it is named by its Label (`aria-labelledby`) and described by its Badge
(`aria-describedby`). While bound the Root writes its `offsetHeight` to `--bottom-navigation-height`
on the document element through a `ResizeObserver`, holds it while `data-collapsed` and measures
again on expanding, and removes it on unmount. `collapseOnScroll` listens to `scroll` on
`scrollContainer` (the window for the document's scrolling element); focus entering the Root, a
`pointerdown` inside it (not cancelled), a new active Link (a `MutationObserver` on `data-active`)
and `'never'` expand it. `data-keyboard-open` is read on `focusin`, `focusout`, the visual
viewport's `resize` and `scroll`, and the VirtualKeyboard API's `geometrychange`, with Drawer's
`resolveKeyboardInputTarget` for the editable element. Left, Right, Home and End move between the
Items' Links, or the first tabbable element of an Item without one, right to left by the Root's
computed `direction`. The warnings run a tick after a change. `test/primitive/bottom-navigation.test.ts`
covers it.

## Alphabet Index

`alphabet-index` exports `alphabetIndexPrimitive` (Root, Section, List, Item, Bubble), its tags,
`alphabetIndexDocs`, `alphabetIndexSamples` and `alphabetIndexTree`. The List is a vertical toolbar with one
tab stop: the active letter's Item until an Item had the focus, then the last focused one; on the server
the default letter's, else the next enabled one. The arrows, Home, End and typeahead move only the focus
and skip `disabled` letters, which stay `aria-disabled`; a key that continues no match starts a new one. The Root follows the Sections bound in it, or
the groups of a `Virtualizer` inside it, whose group keys are then the letters.

Every jump is the tracker's `jump`. A tap jumps when the pointer is released; once the pointer reaches
another letter each one jumps live, found by the pointer's height alone, and Escape or a `pointercancel`
puts the scroll position back, as does the loss of the List's pointer capture. Neither moves focus. The click
of a pointer that went down on the List is never acted on, since its release was. Enter, Space and a click with no pointer behind it, which
is how assistive technology presses, focus the Section too, or the group once it is drawn. The List needs
`touch-action: none` in the app's CSS for a touch to scrub. The Bubble is present while a pointer is down,
with `--alphabet-index-item-center` for its place; a renderer without children for it shows the `value` of
its state. The missing Section warning waits a second for Sections that mount late.
`test/primitive/alphabet-index.test.ts` and, in a browser, `test/alphabet-index-browser.test.ts` cover it.

## Payment Card

`payment-card` exports `paymentCardPrimitive` (Root, Brand) and one primitive per input,
`paymentCardNumberPrimitive`, `paymentCardExpiryPrimitive` and `paymentCardCvcPrimitive`, their tags,
`paymentCardDocs`, `paymentCardSamples` and `paymentCardTree`. Each input is the control of its own
Field: `root` is the visible input, `input` the hidden one a renderer renders after it, which carries
the `name`, the `pattern` and the custom validity. A renderer passes the Root's instance as the
internal `root` option, sets `hasValueChangeHandler`, writes `api.model().text` once as the
uncontrolled value and shows the Brand's slot state `label`. The inputs run on
`FormattedInputController`, flushed on every commit. The Number writes the brand to the Root, in the
event that changed it; `onBrandChange` is not called for the initial value. The clock is read only
once an input is bound, so the error is in the event details and the validity, never in an attribute.
A value the Field already validated is validated again when the brand, the month or the labels change
its error or the error's message. The month is read again on every commit, on the page's
`visibilitychange`, on the window's `focus` and in the capture phase of the form's `submit`, which is
stopped, and the errors reported, when the browser had validated the form with the month before.
`autoAdvance` moves on after a typed digit only, when no digit can follow, and back on Backspace in
an empty input. It and `onValueComplete` wait for the commit in which a controlled value is taken. `test/primitive/payment-card.test.ts` covers it.

## Drill-down Menu

`drill-down-menu` exports `drillDownMenuPrimitive` (Root, Viewport) and `drillDownMenuLevelPrimitive` (a
Level's own instance: the Level, its Back, Title, List, Items, Links and Triggers), their tags,
`drillDownMenuDocs`, `drillDownMenuSamples` and `drillDownMenuTree`. The renderer gives a Level its Root's
instance as the `menu` option. The Levels are siblings; each reads its place from the Root's `path`, on
the server too: `inert` unless it is the last, and `data-active`, `data-behind` or `data-ahead`. A Trigger
names its Level's id (`aria-controls`), a List its Title and an empty Back the label once they bind.

A change of path is followed once the renderer wrote it: the Level is there and no longer `inert`. Then
a Level that was ahead starts at the top, focus goes to the first that takes it of the Trigger that opened
the Level left (after a way back), its Titles, its Backs and its tabbable elements, and
`onPathChangeComplete` runs when the animations of both Levels ended. What takes focus is scrolled into
view at once and again after the slide, when the Viewport has its new height; nothing is scrolled
sideways. A path the app changes moves focus only out of a Level that becomes `inert` or is removed.
Focus owed to a Level that is empty or not rendered is held by the Root (`temporary-focus`), a
`MutationObserver` tries again with each change in it, and it is dropped once the user moves focus
elsewhere, counted from the press that asked for the change. The browser moves focus off an `inert` element only when it renders next, so the order in which a renderer
writes the two Levels does not matter; the CSS must make the active Level `visible` with no delay, or it
takes no focus. `--drill-down-menu-height` on the Viewport is the active Level's `offsetHeight`, through a
`ResizeObserver`; a menu that is not displayed keeps the last one.

The keys are handled on the Root and stopped there, so a popup around it dismisses on Escape only at the
root level. Up, Down, Home and End move from a row, or from the Title, where focus lands.
`test/primitive/drill-down-menu.test.ts` covers it.

## Scroll direction

`scroll-direction` exports `watchScroll` (one passive listener per scroller, on the window for the
page's, however many watch it), `readScroll` (the px from the top, in a `column-reverse` container
too, and the scroll range) and `isPageScroller`. A caller feeds the reading to core's
`reduceScrollDirection` and adds its own reasons to show, as Bottom Navigation does.
`test/scroll-direction.test.ts` covers it.

## Sticky

`sticky-layers` is the registry of the layers pinned in a scroll container. `addStickyLayer(element,
input, listener)` finds the container, orders the layers of each side by the document (the bottom ones
from the last up) and writes `--sticky-offset` and `--sticky-available-height` on the element,
`--sticky-offset-top` and `--sticky-offset-bottom` (what is covered now), `--sticky-scroll-padding-top`
and `--sticky-scroll-padding-bottom` (what the padding counts) and `scroll-padding` on the container,
where the author's own is the least and comes back with the last layer. The input of a layer: `side`,
`stack` (`false`: an offset, but no part in the sums), `scrollPadding` (`false` on any layer leaves the
padding to the app), `reduced` (px out of view, which the variables leave out and the padding counts)
and `covers` (`false`: counted in neither). `getPinStart()` is the scroll position where the layer meets
its edge, `refresh()` measures after a change no resize or scroll tells of, and `watchStickyOffsets` and
`getStickyOffsets` give the totals of a container. A layer is measured in a microtask after it is
added or changed, on a resize, and its position on each scroll; its place in the flow is read by
laying it out as `position: relative` for one reading. The heights and places are layout px, without the
transforms around the container, so a popup that scales in is measured as it will be; one that opens from
`scale(0)` is measured again when its transition or animation ends. `overflowing` ends only once the
container is taller or wider than when the layer did not fit: the layer's own size may be what the CSS
keyed on `data-overflowing` made of it.

`STICKY_CSS` needs the marks the registry sets: `data-sticky-scroller` on the container and
`data-sticky-layer` on a layer that is in view where it is, both with the number of containers around.
A layer in another shadow tree than its container is out of a selector's reach: there the padding is
dropped by script, as the element before it loses focus. When none had it, the scroll Chromium does
before `focusin` is undone.

A click while the padding is dropped may jump to an anchor, so unless a text field has the focus it puts
the padding back (`data-sticky-scroller=""`) until the next key, press or change of focus. The children
of the container are observed too, so content that grows is measured without a scroll. What a
`ResizeObserver` tells is measured in the next frame: a layer sized by `--sticky-available-height` would
otherwise raise a resize loop error.

`sticky` exports `stickyPrimitive`, `stickyTags`, `stickyDocs`, `stickySamples` and `stickyTree`: one
part, a layer with `data-side`, `data-stuck`, `data-overflowing` and, with `revealTarget`, `data-hidden`
and `inert` until the target was scrolled past the layers at the top. It stays revealed while it holds
focus. `test/sticky-layers.test.ts` and `test/primitive/sticky.test.ts` cover them.

## Color Mode

`createColorMode(options)` is the store of the document's color mode: `getSnapshot`, `subscribe` and
`getServerSnapshot(serverPreference)` for the adapters' bindings, `setPreference`, `options` and
`destroy`. Made in a browser, it writes `data-color-mode`, `data-color-mode-preference`, `darkClass`,
`style.colorScheme` and, with `themeColor`, the content of every `theme-color` meta, and listens to
the system at once, with or without a subscriber. Only `setPreference` writes storage; it writes
`<html>` before it notifies, so it can run in `document.startViewTransition`. Another tab's choice
comes from the `storage` event, or with `storage: 'cookie'` from a `BroadcastChannel` named by the
key, whose message carries the choice because the cookie may not have reached this tab yet. A page
restored from the back/forward cache reads storage again, unless its own choice could not be kept.
On the server the store holds the defaults and does nothing.

`getColorModePrehydrationScript(options)`, also exported from `server-dom`, is the text of a classic
`<script>` for `<head>` that does the same before the first paint. The app writes the tag, with its
CSP nonce. `test/color-mode.test.ts` runs the script and the store over the same inputs;
`test/color-mode-browser.test.ts` runs in Chromium (`VITEST_ENV=chromium`).

## Header

`header` exports `headerPrimitive` and `headerRowPrimitive`, their tags, `headerDocs` and
`headerTree`. The Root is one Sticky layer at the top; each Row is an instance of its own, which the Root
finds in the DOM. On each reading of the layer the Root decides for all of them: `data-hidden` for the
`hide` Rows, `data-shifted` with `--header-row-shift` for them and the Rows after them, `data-compact` for
the `compact` ones. It writes `--header-static-height`, which the CSS subtracts from `top`, and, while a
Row is compact, `--header-expanded-height`, which the CSS sets as `min-block-size`: a margin that gives the
difference back collapses with the next element's, and lags behind a transition. What is out of view
leaves the covered height of the container, not its scroll padding.

The Rows stay while focus or an open popup is in the header: the layers of `popups/layers` whose trigger,
or an ancestor's, is inside it, an open trigger or a native popover. The check runs on a reading of the
scroll. `focusin` shows the Rows at once, but during a press only after its click, which a Row that moves
would lose; a tap, whose focus and click come after its `pointerup`, is held until the click, or 500ms
without one. While a static Row holds the focus or an open popup, `--header-static-height` is `0px`, so the
static Rows stay in view. A `hashchange` and another `aria-current="page"` show them through the scroll that follows.
A Root whose CSS does not pin it sets no state. `test/primitive/header.test.ts` covers it.

## Announcement Banner

`announcement-banner` exports `announcementBannerPrimitive` (Root, Region, Status) and
`announcementBannerItemPrimitive` (an Item's own instance, given its Root's as `root`: the Item and its
Close), their tags, `announcementBannerDocs` and `announcementBannerTree`. Every Item is rendered and
`hidden` unless it is the current message or on its way out, so the server HTML holds them all. On each
root commit and after each change of its own the Root moves focus, then says an arrival in the Status, then
starts the enter and exit styles.

When the message that holds focus goes, by its Close, an action, another tab or the app, focus moves before
it is hidden: to the next Item itself, so a second Enter dismisses nothing, then to `finalFocus`, the
element focus came from, or the next one Tab reaches after the Root (`getTabbableAfter` of
`popups/tabbable`). A more important message waits while focus is in the current one.

`stored-value` keeps a value in `localStorage` or a cookie and in step with the other tabs, for Color Mode
and Announcement Banner. The dismissed ids are read in the client stage, without a change event, and
written only by a dismissal or a reset here, which starts from what storage holds then, not from what this
tab last heard; what another tab sent is not written again. A changed `storageKey` or `storage` reads the
other place, with the reason `storage`, and keeps and listens there. While `dismissed` is controlled nothing
is read, written or listened to.

`getAnnouncementBannerPrehydrationScript(options)`, also exported from `server-dom`, is the text of the
classic `<script>` that the Root renders as its last child, with the CSP nonce: it writes `hidden` on the
Items and the Region from `localStorage` before the first paint. The strip and its script must reach the
browser in one chunk of the response, and an Item streamed in after the script keeps its server state until
hydration. Storage can change between the script and hydration, and a renderer may take the attributes it
finds as they are, so the Root writes `hidden` itself once its Items are bound. The tests are `test/primitive/announcement-banner.test.ts`,
`test/announcement-banner-prehydration.test.ts`, `test/stored-value.test.ts` and, in Chromium
(`VITEST_ENV=chromium`), `test/announcement-banner-browser.test.ts`.

## Section Nav

`section-nav` exports `sectionNavPrimitive` (Root, List, Indicator) and `sectionNavItemPrimitive` (an Item's
own instance: the Item and its Link), their tags, `sectionNavDocs` and `sectionNavTree`. The Link is
`aria-current="page"` and `data-active` from `active`, on the server too; an `aria-current` among its props
wins. The Items and Links register as they bind and the List finds its own with `contains`, so a List or an
Item can also be another component's part, such as an Overflow List's Root and Items, or have an element
between them.

While bound, the List measures the active Link (`indicator-geometry`, shared with Tabs and Segment Group) in a
microtask after a Link, an Item or its children change, and in a `ResizeObserver` on itself, its entries and
its Links. The Indicator renders `--active-link-*`; it is `hidden` while no active Link takes room, and
`data-resizing` for one frame when something else than another active Link moved it. The List writes
`data-overflow-x-start` and `data-overflow-x-end` while its `overflow-x` is `auto` or `scroll`, and scrolls to
the active Link with `scrollIntoViewIfNeeded`, which moves no other container. When the List is resized while
something else in it has focus, it keeps that in view instead. A Link is in view as `scrollIntoViewIfNeeded`
sees it, clear of the scroll padding (`getScrollIntoViewOffsets`), so one the reader left under a fade stays
there when a counter changes. Left, Right, Home and End move
between the Items' Links and the first tabbable element of an entry without one (`link-row`, shared with
Bottom Navigation).

`getSectionNavPrehydrationScript({ scrollActiveIntoView })` is the script an adapter renders right after the
Indicator for `renderBeforeHydration`: it does the same before the first paint, and once more in that frame,
after the script of an Overflow List has hidden Items. The Indicator's `bind` dispatches
`INDICATOR_BOUND_EVENT` on it, which ends that script: from then on the client alone places it.
`right` and `bottom` are measured from the padding box of the container, on the client and in the script, when
that is where an absolutely positioned child is placed; else from the end of its content.
`getIndicatorPrehydrationScript` writes it, and those
of Tabs and Segment Group. `test/primitive/section-nav.test.ts` covers the roles, the keys and the warnings;
`test/section-nav-browser.test.ts` covers the layout, with `VITEST_ENV=chromium`.

## Log

`log` exports `logPrimitive` (Root, Viewport, Content, Item, JumpToEnd, Status), `logTags`, `logDocs`,
`logTree`, `logJumpLabel` (JumpToEnd's text when the app gives none) and `getLogItemText` (`readText` of `read-text`,
which Announcement Banner says its messages with). A renderer
passes each Item a `key` and renders `getLogPrehydrationScript()` (`log-prehydration`) right after the
Viewport in server HTML with `renderBeforeHydration`; it does nothing unless the log is following. The Viewport is the `log` and the scroller,
`aria-live="off"` unless `announce="native"`. Items are compared a microtask after they bind or
unbind, in document order. New ones are counted while released, collected for `announceDelay` and
written into the Status, one `div` each, emptied after `LIVE_ANNOUNCER_CLEAR_DELAY`; a `pending` Item
waits until it is done. An Item that takes the place of another before a later one (a new key for the same
line) stays counted and is announced only if the other was not. The first Items, older ones and a replaced list are silent, and a replaced
list is followed again. While released the first lines in view keep their place through
`scroll-anchor`. JumpToEnd's press moves focus to the Viewport, and so does its removal while it has
focus.

With a `Virtualizer` that scrolls the Viewport (`scrollElement`, `anchor="end"`) Log writes no scroll
itself: it reads `readEnd()`, asks for `scrollToEnd()`, decides as its follower whether the end is
kept, and counts by the row keys. A row that is not mounted is announced by the count.

For a component made of Log, `createLogApi(context, { actions, warning, isItemKey })` (Log's api over a
context with its options and state, more `actionsRef` actions, the warnings in the component's words,
which of a Virtualizer's rows are Items), the internal options `getItemText` (an Item's announced text) and
`getInitialElement` (where it opens while not following), and on the api `resync()` (the commit in
progress changes content that is not new lines: what it takes away is no longer counted or announced),
`keepElement()` (holds what was pressed at its place on the screen while the content around it changes),
`pauseFollowing()`, `holdFollowing()`, `showEnd()` (goes to the end without following it),
`scrollToElement()` (less the element's `scroll-margin-top`) and `announce(text, append)`. `test/primitive/log.test.ts` covers the state and the
announcements; `test/log-layout.test.ts` needs layout and runs in a browser
(`VITEST_ENV=all-browsers`).

`follow` exports `FollowController`, core's follow state machine on a scroller: `target` is `'end'` or a
function returning an element, `reattach` whether returning to it follows again. It writes in the
`ResizeObserver` callback, at once whatever the `scroll-behavior`, and only while following; `jump()`
uses the scroller's own behavior. Writes are held while a pointer is down in the scroller and for
`FOLLOW_PRESS_PAUSE` after a click, so what the press opens does not scroll its trigger away; the
end is caught up with after that only if what was pressed stays in view (the content box does not count);
`hold()` and `pause()` do the same for a caller. While it keeps the end the scroller has
`overflow-anchor: none`: a browser that anchors would leave the end when a line above goes.
`suspendScrollAnchoring()` sets it for a change in progress too.
`scroll-anchor` records elements with their distance from the scroller's edge and scrolls by what they
moved, for Infinite Scroll; for Log (`keepScrollAnchor`) by what the content before them grew, so a scroll with no
event yet stays.

## Voice Recorder

`voice-recorder` exports `voiceRecorderPrimitive` (Root, Trigger, Pause, Cancel, Time with its spoken
and drawn texts, Waveform, Audio, Error, Status and the hidden file `input`), `voiceRecorderTags`,
`voiceRecorderDocs`, `voiceRecorderTree`, `VoiceRecorderFieldLink` (the Root's Field side) and what a
renderer renders: `getVoiceRecorderPartTime` (`spoken` and `drawn`), `getVoiceRecorderWaveform` (one
`rect` per bar) and `getVoiceRecorderErrorText`. `VoiceRecorderController` runs a take: the
microphone is asked for on a press only, and every way out (a stop, a discard, an error, a form
reset, `pagehide`, the Root's unbind) stops its tracks, those of a permission that comes late
included. The recorder runs without a time slice, so a browser that can writes the duration into the
file. The level is read ten times a second; a browser without an `AudioContext` records with a flat
waveform. The file is in the input, and the form valid, before `onValueChange` runs, so the callback
can submit the form; a take in progress makes the input invalid. A controlled value has 100 ms to
arrive. Inside a Prompt Input the recording is one of its files, by `file-upload-link`, and a failed
send puts it back with its duration and peaks. The Status is the app's to place: without it nothing is
announced, which a development warning says. `test/primitive/voice-recorder.test.ts` drives it with a
fake recorder and `test/voice-recorder-browser.test.ts` with the browser's own.

`hold-or-latch` is `HoldOrLatchController`, the hold of a button that captures sound: a pointer or
Enter and Space held down, followed on the document, with the click that ends a press swallowed and a
click with no press behind it left to toggle. `input-files` is `writeInputFiles`, which File Upload and
Voice Recorder put their files into the form with.

## Reasoning Disclosure

`reasoning-disclosure` exports `reasoningDisclosurePrimitive` (Root, Trigger, Time, Panel, Viewport,
Status), its tags, `reasoningDisclosureDocs`, `reasoningDisclosureTree`, `reasoningDisclosureTimeText`
(the Time's text, which a renderer writes) and `getReasoningDisclosurePanelAnimationOverride`. The panel
is Collapsible's runtime (`collapsibleApi`) with core's policy over it. A block that is first rendered
`running` is open in that render, on the server too, without `onOpenChange`; while `open` is controlled
the app is asked once the Root is bound. The status is read from the Root's commits (`watchProps`), so
the app is never called while a renderer renders. A press and a page search are choices, and so are focus
or a text selection in the Panel while it is open for a run, and a scroll of the Viewport away from its
end. The Time ticks only while a run goes on and a Time is mounted. A run that ends while the parts are
unbound has no time, and `onDurationChange` is not called for it. The Status is a `LiveStatus`, written
once when a run ends and emptied after `LIVE_ANNOUNCER_CLEAR_DELAY` or when another run starts.

The Viewport is a `FollowController` with no Content part: its children are observed for their size, and
its whole subtree for changes, since text in an inline child resizes no box. It follows until the frame
that shows the end of the run, so the last output is seen, and writes nothing after it. Opening the block
during a run starts at the end, opening a finished one at its start, and a page search wherever the
browser scrolls. `role="group"`, the name and the tab stop are there only while it overflows, and while
it has focus. The Panel has `data-log-ignore`, so a Log around the block does not announce the trace.
`test/primitive/reasoning-disclosure.test.ts` and, in a browser,
`test/reasoning-disclosure-layout.test.ts` (`VITEST_ENV=all-browsers`) cover it.

## Message Thread

`message-thread` exports `messageThreadPrimitive` (Root, Viewport, Content, DateSeparator, UnreadMarker,
JumpToEnd, Status), `messageThreadMessagePrimitive` (a message's own instance: Message, Author, Time,
Body) and `messageThreadBranchesPrimitive` (Branches, BranchPrevious, BranchNext, BranchCount), their
tags, `messageThreadDocs`, `messageThreadTree` and the texts a part has when the app gives none
(`messageThreadDate`, `messageThreadTime`, `messageThreadUnreadLabel`, `messageThreadBranchCount`,
`messageThreadJumpLabel`). A renderer passes the Message the Root's instance as `root`, the Branches
the Message's as `message`, the DateSeparator a `key`, and renders
`getMessageThreadPrehydrationScript(options)`, with the Root's options, right after the Viewport in server HTML with
`renderBeforeHydration`.

The Root is Log's, over `createLogApi`: a message is an Item whose text is its Author's and its Body's.
Its microtask is queued before Log's, so what it decides holds for Log's reading of the same change.
It opens once, at the UnreadMarker with the end released (reason `initial`) unless a scroll to the marker,
its scroll margin included, goes to the end; a controlled `following` that does not answer stays at the end. Released from the
start (`defaultFollowing={false}`) it opens at the same place. Messages that fill an empty thread are its
history, not new, unless they are one, or two that end in a `pending` one. A new `own` message
while released calls `scrollToEnd()`. A `pending` message that is still pending after `announceDelay` is
announced as a wait once. One message is the tab stop, the newest until focus enters another; the arrow
keys, Home and End move from a message itself and never from a control inside it. The focus of a removed
message goes to the next one, else the one before, else the Viewport.

A press on a branch button keeps the button in place through `keepElement()`. A new `branch` or
`branchCount`, from a press or the app, is announced, and the change that then replaces what follows the
message is Log's `resync()`: neither counted nor announced. When the replies go first, the ones that
come in their place are not new either, unless a single `own` or `pending` one comes. After a branch
that was added only the same change is not.

With a `Virtualizer` the rows are told by the keys of `getMessageThreadRows`: a `date-` or `unread` row is
no message. A message that is not mounted is scrolled to by its index and focused once it mounts, unless
the focus or the reader went elsewhere since; the arrow keys reach it too. The Virtualizer keeps the last
ten rows mounted (`keepTail()` of its handle), so a new message's author, text and `own` are known
wherever the reader is. "Today" and "Yesterday" are read again after midnight and when the page is shown. `test/primitive/message-thread.test.ts`
covers the state; `test/message-thread-layout.test.ts` needs layout and runs in a browser.

## Link Card

`link-card` exports `linkCardPrimitive` (Root, Link), `linkCardTags`, `linkCardDocs`,
`linkCardTree` and `closestLinkCard(element)`, the card around an element across shadow roots.
`data-linked` is set once a Link with an `href` is bound, never on the server. `api.press(event,
root)` takes a `click` or `auxclick` of the Root: a primary click is stopped where the Root hears
it and dispatched on the Link with its modifier keys; a middle press opens the `href` in a new tab.
A renderer that hears it at the Root (Vue, Angular, Web Components) leaves an ancestor one click
for one press. React, Svelte and Solid run the handlers inside the card later, and the Root waits
for them because they may prevent the press: there an ancestor's handler in the framework hears one
click, and its native listener may have heard the press already. WebKit follows a dispatched click in the same tab
whatever its keys, so there a press with Shift, or with Ctrl (Cmd on Apple systems), clicks the
Link with its default held and opens the tab unless the app prevented that click, and a press with
Alt alone, which Safari answers with a download on a link, clicks the Link with its default held and
does nothing more. A handler on the Root itself hears both the press and the click on the Link. A press is taken once, so a renderer whose handlers run
at the document can also hand it over from a listener on the Root. The Root declares
`eventsAfterParts` for both types, so a handler inside the card that prevents a press stops it, and
`replaces`, so Solid runs a held press before the handlers of the ancestors. `PressOrigin` keeps a
press that went down or up on a control from following, whose click the browser sends to the common
ancestor. `surface-press.ts` holds it and the guards shared with Data Table, Treegrid and Grid List:
`isInsideControl` (through slots and shadow roots) and `hasTextSelectionIn` (either end of the
selection inside the root through slots and shadow roots, read with `getComposedRanges` so a shadow
root hides neither). `test/primitive/link-card.test.ts` and `test/surface-press.test.ts`
cover them.

## Camera Capture

`camera-capture` exports `cameraCapturePrimitive` (Root, Video, Preview, the Start, Capture, Retake,
Confirm and Stop Triggers, DeviceSelect, ErrorMessage and the `status` region the renderer renders as
the Root's last child), `cameraCaptureTags`, `cameraCaptureDocs`, `cameraCaptureTree`,
`getCameraCaptureDevices` (the DeviceSelect's options) and `getCameraCaptureErrorText` (the
ErrorMessage's text). One `getUserMedia` call is open at a time: the same request made again while the
prompt is open takes it over, another waits for it, and a stream nobody waits for is stopped. The
tracks are stopped on a stop, a confirm, `disabled`, unmount, `pagehide` and when a
`ResizeObserver` sees the Root without a place on the page. A start on a Root without
a place waits for one. A change of `deviceId`, `facingMode` or `constraints` stops the camera and asks again; a chosen camera that is gone is replaced by any other.
A track that ends, or stays muted for three seconds on a visible page, is `interrupted`. The photo is
drawn to a canvas from the Video; the track is disabled, not stopped, until the retake. The Video sets
`muted`, `autoplay` and `playsinline` on its element. Focus moves only when the element that has it goes
with the status. `test/primitive/camera-capture.test.ts` and, in a browser,
`test/camera-capture-browser.test.ts` (`VITEST_ENV=chromium`) cover it.

## Loading Overlay

`loading-overlay` exports `loadingOverlayPrimitive` (Root, Content, Overlay and the `status` region the
renderer renders as the Root's last child), `loadingOverlayTags`, `loadingOverlayDocs`
and `loadingOverlayTree`. The clock follows core's timing from the Root's
commits. When the overlay shows, focus in the Content moves to the Root and then the Content gets
`inert`; when it goes, `inert` is taken away, focus returns (`finalFocus`, else the element that had it,
else the Root) if it is still on the Root, on the body or in the Overlay, and `onBlockedChange` is
called last, so the app's own `focus()` wins. All of it is written to the elements in one step, before
the renderer patches them. A region inside another one hands its focus over: focus stays on the Root of
the outermost one still blocked, and what the inner one decides (`finalFocus`, `false` too) waits until
that one is given back. The status region is outside the Content, whose
`aria-busy` would silence it, waits 200 ms after it was added before its first text and is emptied 7
seconds after the last one. The enter and exit of the Overlay are state (`transitionStatus`), so a
`keepMounted` one plays them too. A renderer passes `hydrating: true` on the server and while
hydrating: the overlay is then rendered shown, with no enter and no minimum time.
`test/primitive/loading-overlay.test.ts` and, in a browser, `test/loading-overlay-browser.test.ts`
(`VITEST_ENV=all-browsers`) cover it.

`temporary-focus` exports `focusWithTabIndex`, which focuses an element that takes no focus through a
`tabindex="-1"` it has until it loses the focus, and `isFocused`. Skip Nav Link, Loading Overlay,
List Detail and Alphabet Index use it. `test/temporary-focus.test.ts` covers it.

## List Detail

`list-detail` exports `listDetailPrimitive` (Root, List, Item, Detail, Title, Back and Empty),
`listDetailTags`, `listDetailDocs`, `listDetailSamples` and `listDetailTree`. The app's CSS decides the
layout: it hides one pane by the Root's `data-view`. The runtime observes the sizes of the Root and of
both panes, so it also sees a rule that changes with no change of size of the Root. A pane with no
client rects is not shown, nor is one that plays its exit (a running transition of `display` to
`none`), which is `inert` until it ends. It writes `data-stacked` and calls `onStackedChange` last.

A change of the value is handled a microtask after the Root's commit, when what the app renders for
the item is in the page too. A pane that was shown again gets its scroll back, a stacked detail starts
at its top, in a page that scrolls too, and focus moves by core's choice: `initialFocus`, the Title or
the Detail; `finalFocus`, the Item of the value, the last focused element of the List or the List. Focus
is read when the value changes, before a renderer patches it, and what the app or an `autofocus` moved
since then is kept. A press counts as focus where the browser gives the pressed button none, and a
blur that leaves its element in reach ends it. While focus is outside the Root the page is not
scrolled. A change in a hidden Root waits until its layout is known. A Title
that comes later takes the focus from the Detail.

An Item and a Back are native buttons, or links with `nativeButton: false`. A press on a link leaves
the navigation to it, and one the browser opens elsewhere (a modifier key, a `target`, a `download`)
changes nothing. `aria-labelledby` names the Detail after its Title only when its element can have a
name. `test/primitive/list-detail.test.ts` and, in a browser, `test/list-detail-browser.test.ts`
(`VITEST_ENV=all-browsers`, with a Splitter on the same elements too) cover it.

## Swipe Actions

`swipe-actions` exports `swipeActionsPrimitive` (Root, Content, Actions, Action, Trigger),
`swipeActionsTags`, `swipeActionsDocs` and `swipeActionsTree`. A renderer passes each Actions, Action
and Trigger a `key`. The Root gets `--swipe-actions-offset`, `--swipe-actions-size` and
`--swipe-actions-progress`, written to its `style` with no render; the CSS moves the Content. A
`pointerdown` on the Content only records; the pointer is captured once the drag leads sideways past the
slop, and the click that ends the swipe is taken in the capture phase, never one with `detail` 0
(a key, `click()`). A press on the Content of an open row closes it the same way. The row leaves alone
a press on a field, in a `data-base-ui-swipe-ignore` subtree, in a horizontal scroller, over selected
text and, for touch, within 15px of the screen's edge. A full swipe calls `click()` on its Action.

The Actions are never `inert` or hidden: focus in one opens its side, and closing moves focus off a
covered one to the Trigger, else a focusable row of the list, else the Root. While a popup opened from
the row is open (`data-popup-open`, or `aria-haspopup` with `aria-expanded`), a press outside, focus
outside and Escape are the popup's. Clip the Root with `overflow: clip`: `hidden` can be scrolled by
focus. `test/primitive/swipe-actions.test.ts` covers it, and `test/swipe-actions-browser.test.ts` with
real touches and presses in Chromium (`VITEST_ENV=chromium`).

`swipe-selection` exports `shouldIgnoreSwipeForTextSelection` and `clearSelectionWithin`, the
text-selection guard Drawer and Swipe Actions share. `test/swipe-selection.test.ts` covers it.

## Animated Image

`animated-image` exports `animatedImagePrimitive` (Root, PlayControl, Image, Still, and the
`picture` and `source` slots), `animatedImageTags`, `animatedImageDocs`, `animatedImageTree` and
`hasAnimatedImagePicture`. While `hasAnimatedImagePicture(props)` holds, a renderer wraps the Image's
`img` in the `picture` slot with the `source` slot before it, both given the Image's `stillSrc`; the
app's class, ref and `render` stay on the `img`. The Source shows the still under reduced motion before
any script runs, on the server's markup too, and is gone once the image is played. A stopped Image
loads `stillSrc`. Without it the first frame is drawn on the Still, a canvas that is rendered once the
Image is bound and never on the server: a canvas always gets the first frame of an animated image,
and one from another origin can be shown there but not read. It is drawn on the stop, in the pixels of
the shown file, and dropped on play, so a playing image holds none. The `img` under it is transparent, so it
keeps its name and its box, and playing goes on where the animation is; with `stillSrc` it starts from
the beginning in Chromium, while Firefox and WebKit may go on with one they have already shown. A stopped `img` is transparent whenever it could
show the animation: also until `stillSrc` has loaded, and when the first frame cannot be drawn. Each PlayControl has a
`key`, so its own text names it. The loading status is read from the `img` when it binds and when its source attributes
change, then from `load` and `error`. `test/primitive/animated-image.test.ts` and, in a browser,
`test/animated-image-browser.test.ts` (`VITEST_ENV=all-browsers`) cover it; the files in
`packages/ui-dom/test/fixtures/animated-image` are red for two seconds, then blue for a minute.

## Active section

`trackActiveSection(owner, { getTargets, onChange, onPinSettled })` from `active-section` tells which of
the targets the reader is at, by core's rules, in the nearest scroll container of the first target in the
page. It reads at each `scroll`, and in a frame after a resize of the container or its children, a
change of the container's `style` or `class`, which is how Sticky's padding changes, an element or an
`id` that comes or goes anywhere in the document, or `refreshSoon()`. Content that is not rendered is
left out. A target its own mark pushed back, in a list above the sections in one flow, stays current until
the reader scrolls the other way; `ownsTargets` turns that off for an owner that holds the targets. `pin(id, change, held)` holds the target of a jump until the next scroll
after it; without `held` only if the scroll ends where a jump to it does, since the back button and a reload
restore a scroll position after the fragment changed. One that is not in the page yet is awaited. The wheel,
a touch, a scrolling key or a press on the scrollbar releases it at once; a wheel or a touch over a nested
scroll container takes `held` away, since it can end the jump. A `scroll` with 300
headings takes about half a millisecond, so nothing is cached. `test/active-section.test.ts` covers it.

It scrolls only when asked. `jump(id, change)` puts a target under the `scroll-padding` and its
`scroll-margin` at once, by the container's own position, so nothing around it scrolls, and pins it.
`save()` returns a function that puts the position and the pin back. A target that can be out of the page (a
virtualized group) gives its `offset` and its own `scrollTo`. `test/active-section-jump.test.ts` covers them.

`watchScrollSettled(scroller, onSettled)` from `scroll-settled` tells when a scroll has ended: with its
`scrollend`, else 100ms after the last `scroll`. `expect()`, before a scroll that may move nothing, settles
after the 100ms too. `test/scroll-settled.test.ts` covers it.

`temporary-focus` lets an element that cannot take focus have it until it loses it: `focusWithTabIndex`,
which Skip Nav Link calls, and `addTemporaryTabIndex` for a focus the browser moves.
`test/temporary-focus.test.ts` covers it.

## Table of Contents

`table-of-contents` exports `tableOfContentsPrimitive` (Root, List) and `tableOfContentsItemPrimitive` (an
Item's own instance, given its Root's as `root`: the Item and its Link), their tags,
`tableOfContentsDocs`, `tableOfContentsSamples` and `tableOfContentsTree`. The Link is
`aria-current="location"` and `data-active` while the Root's `value` is the `id` it points to, on the
server too; the Item has `data-active` once its Link is bound. The Root tracks the sections of the Links
bound in it, looked up by `id` in their shadow root and then the document; a URL counts while it is the
current page's. A press pins its section and, with `focusTarget`, gives a section that cannot take focus a
temporary `tabindex`, with which the browser's own jump moves focus there; it never prevents the click.
`hashchange`, `popstate` and the fragment the page opens with pin theirs. The Root keeps the current Link in
view in its own scroll box by its `scrollTop`, within its `scroll-padding`, and not while a mouse or
the focus is inside. The warnings wait a second for headings that mount late.
`test/primitive/table-of-contents.test.ts` covers it.

## Overflow measurer

`overflow-measurer` exports `observeOverflow(element, read)`, one measurer per document for every
element whose content may be cut: one `ResizeObserver`, one `MutationObserver` for the text inside
and the fonts' `loadingdone`. `read(reason)` reads the layout and returns what to write; all the
reads of a report run before the first write, and the writes of a resize wait for the next frame,
outside the observer's loop. `measure()` runs at once, `schedule()` in the next frame, `stop()`
leaves, and the last one to leave disconnects the observers.

## Truncated Text

`truncated-text` exports `truncatedTextPrimitive` (Text, and Tooltip's Portal, Positioner, Popup and
Arrow), `truncatedTextTags`, `truncatedTextDocs` and `truncatedTextTree`, and what a renderer needs
beside the slots: `getTruncatedTextRuns` (the spans a Text renders with `truncate="middle"`, from its
`text` prop: the whole string for assistive technology, the start and end that are seen and copied,
and an invisible copy of the end that keeps its room; `writeTruncatedTextRuns` writes them to
elements) and `getTruncatedTextPopupText` (what a Popup without children shows). The Text is
measured through `observeOverflow`, and again before a `pointerenter` or a `focus` opens anything.
While it is cut it has `data-truncated`, is a tab stop (`focusable`) and opens the tooltip;
`createTooltipRuntime` is made on the first such event, so a Text that fits, or that nobody points
at, has no tooltip, no floating element and no document listener. A Text that is a control, or sits
in one, in a focusable cell or row, or in a Link Card, adds no tab stop; the focus of that control
opens the tooltip instead (`focusElement` of the popup part). When a control holds several cut Texts,
its focus opens the first in document order, whose text is every string joined by " · "; while focus
stays, that text follows the strings, and the tooltip moves to the next cut Text once the first fits
or leaves. A tab stop that has focus stays until the blur. The Popup is `aria-hidden` and nothing names it, because the Text already holds the whole
string. Copying a middle cut gives the selected part of the original string.
`test/primitive/truncated-text.test.ts` covers both modules.

## Rolling Number

`rolling-number` exports `rollingNumberPrimitive` (one public part, the Root, which renders the slots
`value`, `display`, `number`, `text`, `digit`, `glyph` and `status`), `rollingNumberTags`,
`rollingNumberDocs`, `rollingNumberTree`, `getRollingNumberText` (the text of `value`, always the newest)
and `getRollingNumberDisplay` (the places to render in `display`: `before`, `number` inside the `number`
slot, `after`). A renderer keys a place by its `key` within its list and a glyph by its `id`, and passes
`place` to a `text` or a `digit` and `glyph` to a `glyph`. The roll follows from the Root's commit
(`watchProps`), so a renderer calls nothing. A digit's old glyph goes when the animations of the digit
and its glyphs (not of their pseudo-elements) have finished, before the next paint when there are none,
and when what is left of them has stood still for half a second (paused). A renderer that patches after
the frame that starts a roll shows both glyphs until it does: Angular's renders at once for that. The
starts of every number share a frame and the lookups of their animations one batch. The first render, another locale or format, reduced
motion, `animated={false}`, a hidden page and an element without a box swap the glyphs with no second
one. `display` is `dir="ltr"` and each `text` is isolated, or a separator next to a digit's box would
take another order; a `plain` text has the direction of the page. A digit is an inline block, not a
grid: Chrome puts a line break into a copy after a grid. With `announce` the status region gets the last
value of a burst after `announceDelay` and is emptied 7 seconds later.
`test/primitive/rolling-number.test.ts` and, in a browser, `test/rolling-number-browser.test.ts`
(`VITEST_ENV=all-browsers`) cover it.

## Save Bar

`save-bar` exports `saveBarPrimitive` (Bar, Status, Save and Discard; the Root has no element),
`saveBarTags`, `saveBarDocs` and `saveBarTree`. It tracks the forms of `forms` (ids or elements) from
the first bound part on. `form-baseline` keeps what each form was last saved with; the first baseline
is the native default of a text input that has one, so text typed before is a change. Values are
compared on `input`, `change`, a reset and a control's change, and once more a task later.
Save validates every form with changes and focuses the first invalid field of all of them, then makes
one call of `saveAction`, or `requestSubmit()`s each form and follows its `submitAction`. A form whose
submit reports nothing back stays dirty until `actionsRef.commit()`. `save()` resolves to `false` when
a form still has changes, also ones made while the save ran. Discard resets the forms and, once every
reset is over and none was refused, calls `onDiscard`; what no reset puts back (a file, an option that
is gone, a field that was added, removed or mounted again) is then taken as it is. The Bar is a bottom layer of `sticky-layers` that covers nothing while it is hidden,
so a renderer adds `STICKY_CSS` as Sticky does; focus leaves it before it is `inert`, and a focused
field it covers when it appears, ends a transition or grows is scrolled out. The `beforeunload` listener exists only while there
are unsaved changes. The Status is rendered beside the Bar, not in it. A renderer passes
`hydrating: true` while hydrating. `test/primitive/save-bar.test.ts` and, in a browser,
`test/save-bar-browser.test.ts` cover it.

An app without a Save Bar has none of the following, in bytes or in behavior: only `save-bar` imports
it, and it finds the Forms, Fields and controls in the instance registry of core (`realm`).

- `form-baseline` puts the saved values back after a reset, two tasks after the event: in the
  components and native controls that were in the form then and that nothing changed since, never in a
  controlled value or a file. A control mounted later goes back to the value it was mounted with.
- `form-controls` reads and writes the controls. A value is put back with an automatic change, which
  runs no change action; one that still runs is not ended, so the control goes back once it has.
- `form-owner` is the Form's follower: `validate` without a move of focus, `values`, `applyErrors`,
  `holdFocus` and `subscribe` to the runs of `submitAction`. A run that succeeded makes the values it
  sent the baseline of every Field. A reset clears the errors an action returned, not the ones the app
  gives in `errors`.
- `heldForms` in `form-reset` names the forms a Save Bar resets, so custom elements leave their own
  reset to it.

## Calendar Heatmap

`calendar-heatmap` exports `calendarHeatmapPrimitive`, `calendarHeatmapTags` and
`calendarHeatmapTree`: a `table` grid of day cells with one roving tab stop, Calendar's date keys
(transposed in the horizontal grid), single and range selection with the status region, the
highlighted and hovered day for `ActiveDay`, and a Viewport that scrolls the range's end into view.
A Cell is described by the LegendItem of its level once that item has bound on the client, so the
server HTML names no absent id. `getCalendarHeatmapGridData` gives a Grid's layout,
`getCalendarHeatmapActiveDayData` the day ActiveDay shows, and the `get…Label` helpers the default
texts of a MonthHeader, WeekdayHeader and LegendItem. `test/primitive/calendar-heatmap.test.ts`
covers it.

## Image Cropper

`image-cropper` exports `ImageCropperController` (constructed with `getParams()`, attached with
`connect()`, `update()` after every render, disposed with `dispose()`; `subscribe` and
`getSnapshot` give the adapter core's model and the Image's `src`): the elements
(`setViewportElement`, `setImageElement`, `setAreaElement`, `setHandleElement`,
`setStatusElement`, `setInputElement`, every listener on one `AbortController` renewed when one
changes), the object URL of a Blob `src` (created after mount, revoked on change and dispose), the
loading status with an image already `complete` at connect, a `ResizeObserver` on the Viewport
whose callback reads `clientWidth`, `clientHeight` and the padding, the initial crop or the clamp
of a given value (`initial`, `image-change`), the props applied without being reported back and
their corrections and consequences (`transform-change`, `none`), the controlled pieces held until
their prop changes (the float crop kept for the value the application sets), the pointer gestures
on the Viewport (move, resize, pan, click-to-place under 4 px, pinch with two pointers, capture,
the focus on press (`focusingOnPress` is true while it runs, so the adapter does not count it as
keyboard focus), Escape in the capture phase of the owner document and `pointercancel`
restoring the start), the native `wheel` listener (`passive: false`, prevented when it
zooms, and at a zoom limit too with Ctrl or Cmd held) and WebKit's `gesture*` events, `handleKeyDown(event, part)` and `handleKeyUp(event)`
from the adapter's Area handlers (the Handles are `aria-hidden` and take no keys, decision 201), the commits (on `pointerup`, on the `keyup` of
the keys that changed the value with a 300 ms idle fallback and on `focusout`, 300 ms after the
last wheel or pinch event), the Status (`LiveStatus`, 500 ms, the reasons of decision 48, the
loading and error messages), the form `reset` (one task later, unless prevented) and `actions` (`setValue`,
`reset`, `toBlob`, `toCanvas`, `getDetails`). `cropImage` and `drawCroppedImage` decode every
source through `createImageBitmap(..., { imageOrientation: 'from-image' })`, draw the source
rectangle of core's source map with the nine-argument `drawImage`, scale down to `maxWidth`,
`maxHeight` and `maxArea`, close the bitmap and reject with "Base UI:" messages.
`test/image-cropper.test.ts` drives the controller on jsdom elements through a minimal adapter
with the image's and the Viewport's sizes stubbed.
`imageCropperPrimitive` and `imageCropperTags` (BN-516, `docs/design/log/as-built/516-core.md`)
are the same component as a primitive: the Root, its hidden input, the Viewport, Image, Area with
its visually hidden instructions, Handle, Grid and Status, one controller per instance made with the
state so the server renders its first model, and `ImageCropperFieldLink` as the Root's Field side.
Two Handles at one position are warned about once both are in the document (at a registration or
at `update()`), so a renderer may bind a Handle before its Area is in.
`test/primitive/image-cropper.test.ts` mounts the parts through `bindPart`.

## Search Field

`search-field` exports `SearchFieldController` (constructed with `getParams()`, attached with
`connect()`, disposed with `dispose()`, every listener on one `AbortController` renewed when an
element or the form changes): the Input and Clear elements (`setInputElement`, `setClearElement`),
`handleKeyDown` (called from the adapter's Input `keydown` handler: Escape clears a filled field
with `escape-key`, prevented always, propagation stopped unless canceled or `allowPropagation()`;
Enter calls `onSearch` and is prevented; nothing while composing, read-only or disabled),
`handleInputChange` (called from the Input's change: the composing value during a composition, a
`none` request otherwise), the composition (`compositionstart` and `compositionend` on the Input,
the commit at `compositionend`, the value put back when it is canceled, the window after it, 5 ms
in WebKit, and no tracking or key guard on Android), `handleClearClick` (the `clear-press` request
with the Clear as trigger, then the Input focused with `preventScroll` unless canceled), the
Clear's `pointerdown` and `mousedown` prevented while the Input is focused, the form `reset`
(one task later, not when prevented: a `form-reset` request when the value differs from
`defaultValue`, then the Root's value written back to the Input in the next task), `update` (re-binds
when `input.form` changed) and the development warning for a Clear inside a `label`.
`test/search-field.test.ts` drives the controller on jsdom elements through a minimal adapter,
with `platform.os.android` stubbed for the Android branch.

`searchFieldPrimitive` and `searchFieldTags` (BN-505) are the Root, the Clear and the Icon, with
the controller as the runtime (kept per instance), `value` the controlled key, `composingValue`
state, the internal `fieldDisabled` and `renderer` (`{ flushSync }`, which a renderer whose input
is controlled passes so the value is in the DOM before the event ends). The Clear is present while
there is something to clear or with `keepMounted`. `searchFieldInputPrimitive` with
`searchFieldInputTags` is the Input: a `fieldControl` (not native-value: the value is the Root's)
linked through the internal `root` option, its `input` and `keydown` the controller's, Enter then
committing the Field's validation through `NativeControl`, and its id registered as the Root's
`input` slot for the Clear's `aria-controls`.

## Search Highlight

`search-highlight` exports `searchHighlightPrimitive` (Root, Content, Count, Previous, Next, and the
`status` the Root renders as its last child), `searchHighlightTags`, `searchHighlightDocs`,
`searchHighlightTree`, `searchHighlightCountText` (the Count's text when the app gives none) and
`searchHighlightSearch`, the bound options of the Search part, which is Search Field's Root. A
renderer provides a `createFieldBoundary()` around that Search Field, so the input does not join a
Field or Form around it; the Content's own fields still do. The Content is searched once the Root and it are bound: the server renders no count.

A change of the query or an option searches again after the Root's commit, and a changed Content once
per frame (`MutationObserver`: nodes, text, `hidden`, `inert`, `open`, `data-index` and
`data-search-highlight-ignore`; `refresh()` for a class or a style). The next query reads the same
text again, and a changed Content only its changed elements. The current match stays by its range or
text node, else the nearest following one takes its place, in silence. Typing picks the first match in
view and scrolls only to one that is not. A step opens the folds around its match, calls `onReveal`
with the element that holds it, and scrolls; an open the owner cancels leaves the match where it is,
and the next step goes past it. Until then a step on, and Next without `loop`, stays with the folded
match (the `folded` state). A reader who scrolls while a row or a fold is waited for is not scrolled
back (`onReaderScroll`). Without the Content the search has no matches and holds none of its nodes. A controlled `index` is shown when the app gives it back.

With a `source` the data is searched, a step to a row that is not rendered calls `scrollToIndex` and
waits for its `[data-index]`, and only rendered rows are marked. `test/primitive/search-highlight.test.ts`
covers the state with a stand-in for the Highlight API; `test/search-highlight-browser.test.ts` needs a
browser (`VITEST_ENV=chromium`).

What it is built on is for other components too:

- `text-walk`: `walkText(root)` reads the rendered text of a region as one string with `TEXT_BREAK`
  between blocks, with what a find can open and without what is not rendered or `inert`. No match
  goes across an `inert` or ignored element. A `cache` keeps what was read for the next walk, and
  `forgetText` drops a changed node from it;
  `createTextRange` makes a `Range` of two offsets and `getTextOffset` goes back.
- `highlight-registry`: `createTextHighlight(window, name, priority)` marks ranges in the page's one
  highlight of that name. Each owner adds and removes only its own, the last mark takes the highlight
  away, and without the API nothing is marked.
- `scroll-range`: `scrollRangeIntoView(range, { insetBlock })` through every scroll box around it, at
  once; `isRangeInView`, `getScrollers`, `getScrollerView` and `onReaderScroll`.
- `reveal`: `getFolds` and `revealNode` open `hidden="until-found"` (with a `beforematch`) and
  `<details>` around a node.
- `bound-root`: a part that is another component's Root. The owner's module exports a `BoundRoot`, the
  options it fixes; a renderer renders that Root with the part's props and then `getBoundOptions`, or
  keeps its instance on them with `bindRoot`. The handlers must be the same functions each time, and
  pass the details on as `shared`, so one cancel stops both.
- `field-boundary`: `createFieldBoundary(given)` is what a renderer provides in place of its Field,
  labelable scope, Form and Fieldset for the controls a component renders itself. They register
  nowhere; `given` names, describes, disables and marks them invalid.

## Tour

`tour` exports `TourController` (constructed with `getParams()`, `sync()` after every render,
disposed with `dispose()`) and its helpers: `resolveTourTarget` (a selector in the root node of the
Portal's container, an element that is connected, a `VirtualElement`, a ref `{ current }` or a
getter), the wait for a late target (a `MutationObserver` on that root batched per frame, up to
`targetTimeout`) and the `missingTarget` policy, `scrollTourTarget` (`nearest` unless the step
gives options, a function or `false`), `measureTourSpotlight` (a target with no client rects or a
0 by 0 box is centered; the hole from the target or the step's spotlight element, re-measured by
floating-ui's `autoUpdate`), `readTourAutoRadii` (each computed corner), the counted
`aria-describedby` token on the target, the arrow keys on the owner document (skipped in editable
and composite targets, while composing and when prevented), the Tab cycle popup, target, spotlight
element, popup under `modal`, `resolveTourInitialFocus` and `focusStep`. The target and spotlight
element join the focus manager's inside elements, so outside press and `aria-hidden` leave them
alone. `test/tour.test.ts` drives the controller on jsdom elements with stubbed boxes through a
minimal adapter.
`tour-primitive` (BN-536, `docs/design/log/as-built/536-core.md`) is the component as
`tourPrimitive` and `tourTags` on the popup layer (`popups/tourRuntime.ts`, `createTourRuntime`):
the popover's store and open path, `Dismiss`, the focus layer and the positioned popup anchored to
the shown step's target, with `TourController` as the step model; `TourHandle` and
`createTourHandle`; `tourChildArgs` and `tourText` for what a renderer renders. The internal pointer
blocker is put first in the Portal on its bind. The renderer calls `api.commit()` after a commit
that changed the shown step, `open` or `mounted`, and targets are looked up once `hydrated`.
`test/primitive/tour.test.ts` mounts the parts through `bindPart`.

## ColorPicker, ColorSwatch and ColorSwatchPicker

`colorPicker` exports the controllers (each constructed with `getParams()`):
`ColorPointerController` (the press and drag session of the Area, a ChannelSlider and the Wheel:
`track-press` under the pointer with focus on the part's input at once, the pressed thumb's offset
kept, pointer capture, touch followed with the touch events so a `pointercancel` after a pan does
not end it, one commit when a change was kept), `ColorPickerInputController` (the text rule of
`Input`: Enter, blur and a whole-color paste commit, Escape restores edited text, empty text
clears, invalid text is restored), `ColorEyeDropperController` (the EyeDropper API with an
`AbortSignal`, the picked color keeping its alpha) and `ColorSwatchPickerController` (the radio
group of swatches: items in document order, the roving tab stop, RadioGroup's keys). Beside them:
`getColorRangeInputProps` (the hidden range input, `aria-valuenow` rounded to the step, named by
the Field label and the channel), `handleColorAreaKeyDown`, `handleColorRangeKeyDown`, the value
texts, the thumb styles, `getColorPickerFocusTarget`, `getColorPickerInitialFocus`,
`FormResetListener` (`FormReset` of `form-reset`) and `checkColorPickerValue`. `test/colorPicker.test.ts` drives each controller
on real elements in jsdom. The `color-picker` primitives' range-input slots (the Area's `inputX`
and `inputY`, the ChannelSlider's and the Wheel's `input`) answer `input` and `change`: a pointer
drag fires only `input`, and a `change` after `input` events is the same step, so it is skipped.

`colorSwatchPrimitive` and `colorSwatchTags` (`color-swatch`, BN-510) are ColorSwatch as a
primitive: one `root` slot named by its color unless the author names it, showing the enclosing
picker's color (the internal `picker` option) without `color`. `colorSwatchPickerPrimitive` and
`colorSwatchPickerTags` (`color-swatch-picker`, BN-510) are ColorSwatchPicker, with
`ColorSwatchPickerController` as its runtime (one per instance): slots `root`, `item` (one per preset,
registered with the controller by its `bind`) and `input` (the hidden input, rendered outside a
picker); `ColorSwatchPickerFieldLink` is its Field side outside a picker.
`docs/design/log/as-built/510-core.md` says how a renderer wires each part;
`test/primitive/color-swatch.test.ts` and `color-swatch-picker.test.ts` mount the slots in jsdom.

## Angle Slider

`angle-slider` exports `getAngleSliderThumbOffset(event, control, value)`: the angle between a
press on the Thumb and the value, measured from the Control's centre. AngleSlider's press and drag
session is `ColorPointerController` unchanged, with `thumb: null`: the Thumb's own `pointerdown`
stores the offset before the Control's handler runs, `setValueAt` passes it to core's
`getAngleSliderValueAtPointer`, and `setDragging(false)` clears it.
`angleSliderPrimitive` and `angleSliderTags` (BN-509) are AngleSlider as a primitive: slots
`root`, `label`, `value`, `control` (that session, mounted by its `bind`), `indicator`, `marker`,
`thumb` and `input` (nested in the thumb), with the Field from `fieldControl` and a runtime per
instance; `getAngleSliderValue` is the normalised value every part reads. The server HTML names the
input by the Label as Slider's does (`src/own-label.ts`).
`docs/design/log/as-built/509-core.md` says how a renderer wires each part;
`test/primitive/angle-slider.test.ts` mounts the slots in jsdom.

## Clipboard

`clipboard` exports `ClipboardController` (constructed with `getParams()`: `value`, `timeout`,
`disabled`, `labels` and `setStatus(status, eventDetails)`, called once per status change). It
holds the status, the `timeout` timer (`Timeout`) and the status region (`LiveStatus`):
`press(event, trigger)` from the Trigger's `click` writes synchronously in the click and ignores a
press while `copying`; `handleInputCopy(event, input)` and `handleInputFocus(input)` are the
Input's `copy` and `focus`; `setStatusElement` and `getStatusProps` are the region's;
`dispose()` clears the timer and drops a pending result. Beside it `isClipboardWriteSupported(win)`,
`writeClipboardValue(win, value)`, `getClipboardWriteFailure(rejection)` and
`getClipboardTriggerText(element)` (the text outside `aria-hidden` descendants).

`clipboardPrimitive`, `clipboardTags` and `clipboardDocs` (BN-525) are Clipboard as a primitive:
the options `value`, `timeout`, `disabled`, `labels` and `onStatusChange`, one `ClipboardController`
per instance (kept across a renderer's destroy and keep, so the status region stays bound), and the
slots `root`, `label` (`for` the Input once one is bound), `input`, `value`, `trigger` (`pressable`;
named by its text, else `labels.copy`, and `aria-labelledby` the Trigger and the Label once a Label
is bound), `indicator` (`aria-hidden`) and `status` (the polite region, which a renderer renders as
the root's last child). Every part writes `data-copying`, `data-copied`, `data-failed` and
`data-disabled`. The Trigger's internal `text` prop is the text of its children, which names it
until `observeTriggerText(element, onText)` reads the rendered text (and again on each change).

## QR Code

`qr-code` exports the PNG exports `qrCodeToDataURL(value, options)` and `qrCodeToBlob(value,
options)` (`scale`, `win`, and core's export options), `getQrCodeExportColors(pattern, frame,
root)` (the Pattern's computed `fill`, the Frame's or the Root's `background-color`, `#ffffff` when
transparent), `downloadQrCode(trigger, matrix, options)` (the file built and a temporary
`<a download>` clicked, synchronously) and the development messages `warnQrCodeOverflow` and
`warnQrCodeOverlayLevel`. The DownloadTrigger's text is Clipboard's `getClipboardTriggerText`.

`qrCodePrimitive`, `qrCodeTags` and `qrCodeDocs` (BN-527) are QR Code as a primitive: the root's
options are encoded once per value, level, boost and `minVersion` (the matrix and its layout are
kept for the last 16 inputs, so a new `quietZone` lays out the same matrix again), and every part's
state and `data-overflow` follow the symbol. The slots are `root` (the CSS variables), `frame`
(`img` named by `labels.frame`, hidden while the value does not fit), `pattern`, `overlay`
(`aria-hidden`) and `downloadTrigger` (`pressable`, disabled while the value does not fit, named
by its text else `labels.download`; its `fileName`, `type` and `scale` props). The download reads
the colours of the bound Pattern, Frame and Root. The Root's and the Overlay's `bind` log the
development messages, again on each change of the options.

## Floating Panel

`floating-panel` exports `FloatingPanelController` (constructed with `getParams()`: the position,
size and stage with their defaults and callbacks, `minSize`, `maxSize`, `boundary`, `draggable`,
`resizable`, `step`, `largeStep`). `subscribe` and `getSnapshot` give the uncontrolled values, the
measured boxes, the gesture flags and the stack place; `getModel()` the rendered layout, the
Popup's style and the parts' flags. `connect()` measures the boundary and observes it (a
`ResizeObserver`, or window `resize` for the viewport); `sync(renderedSnapshot)` after every render
follows a changed boundary, warns once (`warnFloatingPanelBoundary`) and, while the panel is centred,
measures the placed box again until it is stable; `syncPopup(element, open, focus)` observes the
Popup, focuses it in the commit that opens it and keeps the per-Document stack
(`--panel-index`, `data-topmost`; front on open, `pointerdown` and `focusin`); `syncBody` moves
focus to the Popup when the Body hides it. The DragHandle's and ResizeHandles' `pointerdown`
start a gesture with pointer capture, the boundary's scale, Escape (restore), `pointercancel`
(restore) and `pointerup` or `lostpointercapture` (commit), `selectstart` prevented; its window and
document listeners go when it ends, when the Popup unmounts and in `dispose()`. `handleKeyDown`
and `handleKeyUp` are the Popup's keys, `pressMaximize` and `pressMinimize` the toggles', and
`handleOpenChange` wraps Dialog's: an Escape outside the Popup or during a gesture is canceled
before `onOpenChange`, a close returns the stage to `normal`. `floatingPanelPrimitive` and
`floatingPanelTags` (BN-531) are FloatingPanel as a primitive on the popup layer: Dialog's parts
and runtime in its `dialog` mode with `FloatingPanelController` added
(`createFloatingPanelRuntime`), and `FloatingPanelHandle`; `docs/design/log/as-built/531-core.md`
says how a renderer wires each part. `INTERACTIVE_SELECTOR`
(`interactive.ts`) is the controls a press on the DragHandle, a File Upload Dropzone or the Tags
Input Root leaves alone.

## Timer

`timer` exports `TimerController` (constructed with `getParams()`: `mode`, `duration`, `target`,
`value`, `autoStart`, `interval`, `largestUnit`, `overtime`, `announce`, `locale`, `labels`,
`now`, `disabled`, `setValue(value, eventDetails)`, `onTick`, `onComplete`). Before `mount(root)`
its snapshot is drawn without the clock (a `target` countdown is `pending`); from `mount` it reads
`now()` through the monotonic guard, keeps one `Timeout` to the next change of the shown time (a
`Frame` under 50 ms) while the page is visible, and its own `Timeout` to the end, armed in steps of
`TIMER_MAX_DELAY` and only from mount, actions, `sync()` after a value or prop change, and
`visibilitychange`, `pageshow` and window `focus`. `subscribe` and `getSnapshot` give a versioned
snapshot (`time`, `units`, `formatted`, `spoken`, `datetime`, `segments`, `status`, `overtime`,
`progress`, `pending`); `press(action, event, trigger, amount)`, `actions` (the Root's
`actionsRef`), `isActionAvailable` and `getTriggerName` serve the Triggers; `setStatusElement` and
`getStatusProps` the region (milestones and completion only); `registerSegment`, `checkName` and
`checkProps` the development warnings; `dispose()` clears every timer and listener and leaves the
controller usable. `warnTimerPartOutsideRoot(part)` beside it.

`timerPrimitive` and `timerTags` (BN-533) are Timer as a primitive, with `TimerController` as its
runtime (one per instance): slots `root`, `label`, `value` with `valueSpoken` and `valueDrawn`,
`segment`, `segmentLabel`, `separator`, `trigger` and `status`; the `getTimer*Text` helpers give
the parts' text. Parts outside a Root render on a detached instance with the internal `outside`
option. `docs/design/log/as-built/533-core.md` says how a renderer wires each part.

## Marquee

`marquee` exports `MarqueeController` (constructed with `getParams()`: `playing`, `controlled`,
`orientation`, `reverse`, `speed`, `loopCount`, `overflowOnly`, `direction`,
`setPlaying(playing, eventDetails)` with `null` details for the silent reduced-motion start of an
uncontrolled Root, `onLoopComplete`, `onComplete`). `setViewport`, `setContent(index, element)` and
`registerPlayControl(element)` take the parts; `mount(root)` adds the ResizeObserver on the Viewport
and the original, the MutationObserver that keeps every tabbable element of a copy at
`tabindex="-1"`, the hover, touch-press and focus listeners, the original's `animationiteration`
and `animationend`, the reduced-motion query and the warning tick; `sync()` after every render
takes `playing`, re-measures and seeks the Contents' CSS animations (new copies to the original's
`currentTime`, a new duration or `reverse` keeping the position, a direction change to 0);
`press(event, trigger)`, `actions` and `isPlayControlDisabled` serve the PlayControl and
`actionsRef`; `subscribe` and `getSnapshot` give a versioned snapshot (`measured`, `copies`,
`duration`, `gap`, `overflowing`, `reducedMotion`, `state`); `dispose()` disconnects everything
and leaves the controller usable. `getMarqueeState`, `getMarqueeRootProps`,
`getMarqueeViewportProps`, `getMarqueeContentProps`, `warnMarqueePartOutsideRoot` and
`warnMarqueeContentOutsideViewport` beside it.

`marqueePrimitive` and `marqueeTags` (BN-534) are Marquee as a primitive, with `MarqueeController`
as its runtime (one per instance): slots `root`, `playControl` (`pressable`), `viewport` and
`content` (one per copy, by `index`); `getMarqueeSnapshot`, `getMarqueePartState` and
`getMarqueeCopies` give what the parts render. Parts outside a Root render on a detached instance
with the internal `outside` option. `docs/design/log/as-built/534-core.md` says how a renderer
wires each part; `test/primitive/marquee.test.ts` mounts the slots in jsdom.

## Scheduler

`scheduler` exports `SchedulerController` (constructed with `getParams()`: the core `model`,
`todayProp`, `nowProp`, `timeZone`, `scrollToTime`, `longPressDelay`, `setDate`, `setView`,
`setValue`, `onEventChange`). `registerGrid`, `registerSlot(slot, element)`,
`registerEvent(element, getEntry)`, `registerHandle(element, getEntry)`, `setEventDisabled`,
`setHeadingId` and `setStatusElement` take the parts; the Grid's and the Agenda's events go to
`handleKeyDown`, `handlePointerDown`, `handleMouseDown`, `handleClick`, `handleFocusIn`,
`handleFocusOut`, `handlePointerOver` and `handlePointerOut`, so the adapters add no listener of
their own. `mount(root)` reads `today` and `now` when they are not props, starts the minute
`Timeout` (none on a hidden page; `visibilitychange` reads `now` again) and scrolls to
`scrollToTime` or the current hour once the slots exist; `sync()` after every render puts focus
back on the dropped event's handle, on the slot of a Page key, and checks the props. It holds the
roving tab stop, the grab (keys, click-to-place: a press during a grab is resolved on release and
keeps focus on the handle), the pointer, touch and long-press gestures with the 4 px threshold and
auto-scroll, the status region (the 300 ms debounce of steps, drops and resizes) and `actions`
for `actionsRef`; `subscribe` and `getSnapshot` give a versioned snapshot (`interaction`, `today`,
`now`, `headingId`); `dispose()` clears every timer and listener.
`scheduler-primitive` exports `schedulerPrimitive` and `schedulerTags` (BN-504,
`docs/design/log/as-built/504-core.md`): the same component as a primitive on one
`SchedulerController` per instance, made with the state, whose model (`schedulerModelOf`) the
parts read: the Root and its status region, the Heading, the three navigation buttons and the
MoreButton (`pressable`), the Grid and the Agenda (the controller's delegated events), the
calendar layer's `gridHeader`, `gridBody` and `gridRow`, the keyed HeaderCell, RowHeader, Slot,
Event, MoveHandle and ResizeHandle (`pressable`), the Placeholder, the NowIndicator, the AgendaDay
and AgendaHeading, and Empty. Beside them: `SchedulerOptions`, `SchedulerState`, `SchedulerBox`,
`SchedulerApi` (`controller`, `sync`), `SchedulerNavigationKind`, `schedulerRootStateOf`,
`schedulerTabStopOf`, `schedulerGridOf`, `schedulerAgendaOf`, `schedulerAgendaDayOf`,
`schedulerHeadingText`, `schedulerRowHeaderText` and `schedulerEventElementId`.
`test/primitive/scheduler.test.ts` drives it in jsdom.

## Segment Group

`segment-group` exports `SegmentGroupController` (constructed with `getParams()`: `value`,
`defaultValue`, `orientation`, `direction`, `form`, `readOnly`, `controlled`,
`hasValueChangeHandler`, `setValue(value, eventDetails)`). `registerItem(element, value)` and
`registerIndicator(element)` take the parts and return their cleanup; `mount(root)` connects a
`TabsListObserver` to the Root and the Items, listens to `reset` on the form owner (the `form`
prop's form, else the closest one) and starts the warning tick; `sync()` after every render
re-measures the checked Item (the registered element with `data-checked`) with
`getTabIndicatorGeometry` on a value, orientation, direction or Item change; `subscribe` and
`getSnapshot` give `{ version, geometry, activationDirection, resizing }`, `resizing` cleared on the
next animation frame. A reset commits `defaultValue ?? null` in a task after the reset algorithms
when the event was not cancelled, and writes the hidden inputs' `checked` from the rendered Items.
`dispose()` disconnects everything and leaves the controller usable. `segment-group-prehydration`
exports `segmentGroupIndicatorPrehydrationScript`, the Tabs script with the radiogroup, its checked
radio and the `--active-segment-*` names.

`segmentGroupPrimitive` and `segmentGroupItemPrimitive` (BN-530) are SegmentGroup as primitives:
`radioGroupPrimitive` and `radioPrimitive` extended (`extend`) with the orientation, the
Indicator slot and the controller as their runtime. The Root's `bind` mounts the controller and
syncs it after each commit of the Root, writing its snapshot to the `indicator` state the
Indicator renders; an Item's `bind` registers it with its linked group's controller.
`test/primitive/segment-group.test.ts` mounts the slots in jsdom.

## Media Player

`media-player` exports `MediaPlayerController` (constructed with `getParams()`: the settings
`volume`, `muted`, `playbackRate`, `textTrack` with their `default…` forms and callbacks, the
transport callbacks, `defaultCurrentTime`, `seekStep`, `volumeStep`, `keyboardShortcuts`,
`idleTimeout`, `disabled`, `locale` and the merged `labels`, and `duration`, which stands in while the
element reports none, as a recorded file may). `registerMedia(element)` and
`registerControls(element)` take the parts and return their cleanup; `setStatusElement` gives the
`LiveStatus` region its element and `handleKeyDown` runs the shortcuts. `mount(root)` adds the `fullscreenchange`,
`fullscreenerror`, `pointermove` and `pointerdown` listeners and attaches the media listeners on one
`AbortController` (the snapshot, the settings and their write-backs, the text tracks, the
picture-in-picture and iPhone fullscreen events); `sync()` after every render writes the controlled
values the element does not have and restarts idle on a new `idleTimeout` or `disabled`; `check()`
logs the dev checks once per mounted Root (the primitive's `sync()` runs it a microtask later, after
a hydrating renderer's parts bound); `dispose()` aborts both listener sets and clears the
idle and announcement timeouts, and leaves the controller usable. `press(kind, event, amount)`,
`changeSeek`, `commitSeek`, `changeVolume`, `changeTextTrack` and `actions`
serve the parts and `actionsRef`; `subscribe` and `getSnapshot` give the snapshot (also the server
snapshot). Beside it: `getMediaPlayerRootState`, `getMediaPlayerButtonAvailability`,
`getMediaPlayerSeekValues`, `getMediaPlayerVolumeValues`,
`canMediaPlayerPlay`, `isMediaPlayerSnapshotSeekable`, `isMediaPlayerLoading` and
`isMediaPlayerVolumeWritable` (once per document).

`media-player-primitive` (BN-537, `docs/design/log/as-built/537-core.md`) is the component as
`mediaPlayerPrimitive` and `mediaPlayerTags`: one `MediaPlayerController` per instance, mounted on
the Root's bind and mirrored into the `snapshot` state; the Media's bind registers the element, so
the media events are the controller's listeners on it, released on the Media's unbind; the six
buttons are `pressable`; `getMediaPlayerSnapshot`, `getMediaPlayerLocale`,
`getMediaPlayerOptionLabels`, `getMediaPlayerTimeText` and `getMediaPlayerErrorText` give what a
renderer renders, and Seek and Volume read the snapshot for Slider's primitive. The renderer calls
`api.sync()` after each commit of the Root and each snapshot. `test/primitive/media-player.test.ts`
mounts the parts through `bindPart`.

## Mention Input

`mention-input` exports `MentionInputController` (constructed with `getParams()`: the normalized
triggers, `disabled`, `readOnly`, `autoHighlight`, `grid`, `insertSuffix`, the labels, the Combobox
store, `getInsertText` and the value, query, filter text and the optional anchor setters with the
callbacks).
`registerInput(element)` adds the `selectionchange`, field `scroll` and window `resize` listeners
on one `AbortController`, a `FormReset` and a `ResizeObserver`, and returns their cleanup;
`handleInput`, `handleSelectionChange`, `handleCompositionStart`, `handleCompositionEnd`,
`handleBlur` and `handleOpenChange` serve the field and the Combobox; `getKeyAction(event)` tells
the field's `keydown` whether the list navigation runs; `insertItem` and `insertTrigger` write the
text through `insertText`; `syncList(open, values)` ends a spaced
query, highlights the first enabled item and schedules the status message; `isItemDisabled`,
`updateAnchor`, `sync`, `check` (the dev checks, once) and `dispose()`. `setStatusElement` and
`getStatusProps` are the `LiveStatus` region. Beside it: `measureTextControlRange` (a mirror `div`
per document or shadow root) and `createMentionInputAnchor`, the clamped virtual anchor, both from
`src/popups/textControlAnchor.ts`; `mentionInputComboboxStore(instance)`, the Combobox store the
controller reads, over a combobox primitive's runtime (BN-566).
`mentionInputPrimitive` (BN-513) is the Combobox runtime with `mentionInputKind` (the field is
the Mention Input's own; the kind's `detached` and the aria's `onItemPress` hooks) and the
controller as its runtime beside it, made by the api: slots `input` (the text field, with the
keydown gate `getKeyAction`), `status`, and Combobox's popup parts, each carrying the Root's state
(`getMentionInputRootState`). The Combobox's `open`, `defaultOpen`, `inline`, `modal`,
`autoComplete`, `isItemEqualToValue` and `isItemDisabled` are internal options there (no renderer
makes them props), and `mentionInputTags` are Autocomplete's without `value`. `value` is a plain
option: the runtime warns once in development when it switches between defined and `undefined`
(`warnControlledSwitch`).
`test/primitive/mention-input.test.ts` mounts the slots in jsdom.
What the controller shares with Token Field is in `text-suggestions`: `SuggestionController` (the
query, what opens and closes the popup, the keys, the highlight and the status) over a
`SuggestionTextSource` (`element()`, `query()`, `editable()`), `createSuggestionStore`,
`suggestionSharedOptions`, `getSuggestionKindAria`, `followSuggestionPopup` and `suggestionKeyGate`.

## Token Field

Experimental. `token-field` exports `tokenFieldPrimitive`: the Combobox runtime with
`tokenFieldKind`, on an editing host whose children `TokenFieldController` owns. The `input` slot is
the host: a renderer emits its content once with `getTokenFieldHTML(value, getTokenProps)` (every
text escaped) and never patches it; the controller takes those nodes over when the Input binds. The
`hiddenInput` slot is the form's control, a `<textarea>` so that line breaks reach the form. `status`
(polite) and `tokenStatus` (assertive, the token at the caret) are the live regions a renderer
renders after the Root's children. Without `items` or `filteredItems` the Input is a plain textbox.

The browser types and deletes plain text, and the controller reads the nodes back on `input`. It
cancels `beforeinput` and edits by itself when a token or a line break is involved, and for the
history, the clipboard and a drop. During a composition it writes no node. A zero-width space stands
where the caret needs text beside a token; it is never part of the value, and an arrow key passes it
in the same press. A controlled value the app did not accept is put back after 20 ms.
The popup anchors to a character through `ComboboxAria.createCaretAnchor`.
`test/primitive/token-field.test.ts` mounts the slots in jsdom, and
`test/token-field-browser.test.ts` uses real keys in Chromium, Firefox and WebKit
(`VITEST_ENV=all-browsers`), with composition in Chromium.

## Transfer List

`transfer-list` exports `TransferListController` (constructed with `getParams()`: `items`,
`value`, `defaultValue`, `comparer`, `isItemDisabled`, `itemToStringLabel`, `filter`,
`reorderable`, `allowDrag`, `moveOnDoubleClick`, `disabled`, `readOnly`, `labels`, `direction`,
`form`, `controlled`, `hasValueChangeHandler`, `setValue`, and per side `getSelection` /
`setSelection` / `getDefaultSelection` and `getQuery` / `setQuery` / `getDefaultQuery`).
`getSnapshot()` derives `{ version, shown, total, empty, filtered, applicable, dragging,
draggingItems, dropTarget }` from the params, memoized on their identities; `subscribe` and
`notify()` tell the adapters. `registerSide`, `registerList(side, element, getOptions)` (a capture
`keydown` listener for Enter, Delete / Backspace and Alt+Up / Down), `registerLabel`,
`registerFilter`, `registerItem(side, element, item)` and `registerAction` return their cleanup.
`move(action, reason, event, options)` is the one commit path; `sync()` after every render prunes
each side's selection to its shown items, applies the focus and announcement of an accepted move,
focuses the first item of a focused List that gained one and checks the data warnings.
The form reset commits the defaults one task later unless prevented; `dispose()` removes every listener
and timer and leaves the controller usable. `ListboxController.onKeyDown` returns on a key an
earlier handler prevented (row 46).
`transfer-list-primitive` (BN-521, `docs/design/log/as-built/521-core.md`) is the same component
as two primitives: `transferListPrimitive` and `transferListTags` (the Root, its Field's control
through `TransferListFieldLink`, the Source and Target, and per side the Label, Filter and Empty,
plus the keyed Actions on `pressable` and the status region) and `transferListListPrimitive` and
`transferListListTags` (one per side: a multi-select listbox on the listbox engine, `listboxRoot`
with `rovingFocusRoot`, and its keyed Item, ItemText and ItemIndicator). One controller per Root
instance, made with the state so the server renders from the options; each List registers its
selection with it as the instance is made. The controller gains `getSourceTabStop()` and the
handlers the slots call (`itemClick`, `itemDoubleClick`, `itemDragStart`, `itemDragEnd`,
`listDragOver`, `listDragLeave`, `listDrop`, `filterKeyDown`, `actionClick`, `isItemDraggable`).
The Item's `draggable` follows `allowDrag`, an icon-only Action's default name follows the
Labels and `labels`, the Filter warns once when its `value` switches between controlled and not
(core's `warnControlledSwitch`), and a released status region is emptied whichever of it and the
Root goes first (BN-521 fix-up, `docs/design/log/as-built/521-522-fixup.md`).
`test/primitive/transfer-list.test.ts` mounts the parts through `bindPart`.

## Sortable List

`sortable-list` exports `SortableListController` (constructed with `getParams()`: `value`,
`defaultValue`, `comparer`, `itemToStringLabel`, `canMove`, `orientation`, `direction`,
`dragActivator`, `longPressDelay`, `disabled`, `readOnly`, `labels`, `form`, `setValue`), for Sortable
List, which upstream does not have (`docs/design/log/sortable-list.md`). `getSnapshot()` is
`{ version, sorting, movingValue, grabbed }`; the preview's `--sortable-item-translate-x` / `-y` are
written on the Items directly. `mount(root)` attaches the form's `reset`; `registerList`,
`registerItem(element, value, getDisabled)`, `registerHandle(element, value, getNamed)` and
`registerMoveButton(element, value, to)` return their cleanup; `getListProps`, `getItemProps`,
`getHandleProps` and `getMoveButtonProps` give the handlers (the keyboard grab, click-to-place, the
pointer drag with its hold, the Alt+arrow moves); `move(item, to)` and `cancel()` are the actions.
`afterRender(value)` after every render clears the preview, restores focus (a microtask retry, then
a final frame that falls back to the Handle at the moved index when focus was lost) and schedules
the development warnings; `dispose()` removes every listener and timer. `autoScrollOnDrag` takes an
optional fourth argument `{ document: true }` that scrolls the page when no container scrolls.
`sortableListPrimitive` and `sortableListTags` (BN-518, `docs/design/log/as-built/518-core.md`)
are the same component as a primitive: the Root (its Field's control, `SortableListFieldLink`), the
List, the keyed Item, Handle (`pressable`) and MoveButton (`pressable`), the instructions and the
status region, one controller per instance made with the state so the server renders from the
options; `getSortableListInstructions` gives the instructions' text. `eventAt` moved to
`event-at.ts` (`tag-list` re-exports it). `test/primitive/sortable-list.test.ts` mounts the parts
through `bindPart`.

A component that composes the controller passes `checks: false` to give the development warnings itself
and writes its own messages with `announce(text)`.

## Repeater

`repeater` exports `repeaterPrimitive` (Root, List, Item, Add, Remove, Handle, MoveButton, Undo, the
instructions, the texts of the two limits and the status region), `repeaterTags`, `repeaterDocs`,
`repeaterTree`, `selectRepeaterRows(state, options)`, `isRepeaterItemRemoved`,
`getRepeaterInstructions` and `RepeaterController`, which moves rows with a `SortableListController`.

A renderer renders one Item for each row of `selectRepeaterRows`, keyed by `row.key`, passes the Item's
item to Handle, MoveButton and Remove as `item` with `inItem`, renders the instructions, the limit
texts and the status last in the Root, and calls `api.afterRender()` after every commit of the rows.
`parentDisabled` is the disabled state of a Fieldset around it. Inside a removed Item it provides a
disabled Fieldset, so the fields there leave the Form.

A press of Add focuses the first control of the new row and a press of Remove that of the next row;
the component's own buttons are passed over, and a row without a field takes the focus itself. The
status says a removal `REPEATER_STATUS_DELAY` after it, once the focus has been read. A removed row
stays in the page, `hidden`, `inert`, without names and with its controls disabled, until an undo, the
next change of the rows, a submit or a reset; a controlled value may answer a removal or an undo
later, and the focus and the message wait for it. When rows change their names, the Form's errors follow them, also those of a submit that was pending, and a checked radio that the
browser unchecks while two rows share a name is checked again.

`focus-after-removal` exports `focusAfterRemoval({ entries, index, add, container, skip })`, for any
component that removes entries: the first control of the entry at `index` or after it, else of the
one before, else `add`, else `container`; it returns what has focus. `skip` refuses a control, such as
the button that removes. `hold-controls` exports `holdControls(element)`, which disables the form
controls inside an element, those added later too, and returns the release.

`test/primitive/repeater.test.ts`, `test/focus-after-removal.test.ts` and `test/hold-controls.test.ts`
run in jsdom; `test/repeater-browser.test.ts` needs a browser (`VITEST_ENV=chromium`).

## JSON Tree View

`json-tree-view` exports `JsonTreeViewController` (constructed with `getParams()`: `value`,
`sortKeys`, `rangeThreshold`, `locale`, `query`, `queryTarget`, `copyable`, `getCopyText`, `onItemCopy`,
`onMatchCountChange`, `onHighlightChange`, `labels`, `id`, `isRendered`, `getHighlightedId`, `getMatchCount`,
`announce`, `clearStatus`), for JSON Tree
View, which upstream does not have (`docs/design/log/json-tree-view.md`). `getTreeParams()` is what
Tree's controller takes (`items` the top-level ids, `getItemChildren`, `isItemBranch`,
`itemToStringLabel`, `getFilter`, `modelScope: 'open'`, `selectable: false`), stable per value;
`getNodes`, `getNode`, `getChildren` and `getDefaultExpanded` read the nodes; `getKeyText`,
`getCountText`, `getKeyPieces`, `getValuePieces`, `getItemDescribedBy`, `getRootProps`,
`getDescriptions` and `getDescriptionsProps` give the parts' texts and props. `setRootElement(root)`
attaches the `keydown` that copies the focused item with Ctrl+C or Meta+C (not from an editable
element, not while text is selected inside); `sync()` after every render announces the match count
`JSON_TREE_VIEW_MATCH_DELAY` (300 ms) after the query last changed and calls `clearStatus` when it
becomes empty; `handleHighlightChange` takes Tree's `onHighlightChange` and keeps the last node when focus
leaves (`null` only once `sync()` finds the node no longer rendered); `dispose()` removes the listener
and the timer. `checkJsonTreeViewParts` warns for a Root without a children function and an Item
without a node. `jsonTreeViewPrimitive` and `jsonTreeViewTags` are the component (BN-519): Tree's
slots without ItemText and ItemIndicator, plus `key`, `value`, `count` (slot prop `row`) and
`descriptions`, the Item taking `node`; the options are the Root's props plus the internal
`direction` and `baseId`; the box holds the controller and derives Tree's options from it
(`TreeBox.adapt`) and the expansion at `defaultExpandedDepth` (`TreeBox.defaultExpanded`).
`JsonTreeViewApi` adds `json`, `getNode`, `isShown`, `getRoots`, `getMembers`, `getDescriptions`,
`getLabels` and `attachJson` to Tree's api; `jsonTreeViewGroupPrimitive` is Tree's group, given the
JSON instance as `root`. `TreeController` takes two internal params for it: `modelScope: 'open'` builds the
model through the open items only (a closed item `isItemBranch` calls a parent has unbuilt
children), except while a filter query applies; the default `'all'` is unchanged.

## Infinite Scroll

`infinite-scroll` exports `InfiniteScrollController` (constructed with `getParams()`: `onLoadMore`,
`sides: { start, end }` each `{ hasMore, loading, error }` with `undefined` flags derived from the
returned promise, `mode`, `threshold`, `maxAutoLoads`, `itemCount`, `totalCount`, `orientation`,
`disabled`, `labels`), for Infinite Scroll, which upstream does not have
(`docs/design/log/infinite-scroll.md`, decision 75). `getSnapshot()` is
`{ version, start, end, currentIndex }` (the promise state and the automatic load count per side);
`getSideState(side)` gives `{ status, loading, paused, disabled }` for render. `mount(root)` and
`setStatusElement` take the Root and its status region; `registerFeed`,
`registerArticle(element, getIndex)`, `registerSentinel(side, element)` (one
`IntersectionObserver` per Sentinel, from its nearest scroll box or the viewport) and
`registerTrigger(side, element)` return their cleanup; `getFeedProps()` gives the focus trigger, the
Page keys and Control + Home / End. `loadMore(side, reason, event, trigger)` is the one call path;
`pressTrigger` and `reset()` the Trigger's and the actions'. The controller writes the Articles'
`tabindex`, and their `aria-posinset`, `aria-setsize` and `data-index` when render cannot know them.
`afterRender()` after every render of the Root re-arms on growth, moves focus after a Trigger load
or a removed Trigger, keeps the reading position across a start load (skipped with a Virtualizer in
the Feed), announces and rechecks the edge a frame after a load ends; `dispose()` aborts, disconnects
and clears every timer. `virtualizer`'s prepend anchoring now applies under `anchor="start"` too.
`infiniteScrollPrimitive` and `infiniteScrollTags` (BN-517, `docs/design/log/as-built/517-core.md`)
are the same component as a primitive: the Root, Feed, Article, Sentinel, Trigger (`pressable`),
Loading, Error, End and the status region, one controller per instance, with
`getInfiniteScrollPartSide` computing a side's state from the options and the snapshot so the
server renders it. The Trigger's binding gives its registration back as its side ends
(`InfiniteScrollApi.whenEnded`), before a renderer takes the focused Trigger out of the document.
Its press handlers are held while its side loads too: its state carries `HELD` from
`primitive/bind.ts`, a symbol key out of the public state, which `isHeld(state, type)` (what
`bindPart` and every renderer ask before a user handler of a pressable part) reads before `disabled`;
`holdHandler(handler, type, state)` wraps one press-type handler that way.
`test/primitive/infinite-scroll.test.ts` mounts the parts through `bindPart`.

## Overflow List

`overflow-list` exports `OverflowListController` (constructed with `getParams()`: `orientation`,
`collapseFrom`, `maxVisibleItems`, `labels`, `onHiddenItemsChange`), for Overflow List, which upstream
does not have (`docs/design/log/overflow-list.md`, decision 76). `getSnapshot()` is `{ version,
hiddenItems, hiddenCount, indicatorHidden, overflowing, hidden, committed }`; `getItemHidden(key,
params)`, `getIndicatorState(params)` and `getHiddenItems()` give render its values. Before the
first commit, these come from the render order and the cap. `mount(root)` runs the first pass
and starts a `ResizeObserver` (the Root, the shown Items, the Indicator) and the
`document.fonts` `loadingdone` listener. `registerItem(key, element, params)` and
`registerIndicator(element, params)` return their cleanup; `syncItem` and `syncIndicator` take
changed props. `afterRender()` after every render of the Root measures again when the order or a
Root prop changed, and `measure()` is the actions' call. The pass unhides, measures, moves focus out
of an Item about to hide, writes `hidden`, warns and commits, with at most two passes a frame and an
oscillation guard. `dispose()` disconnects everything. `overflow-list-prehydration` exports
`getOverflowListPrehydrationScript({ collapseFrom, maxVisibleItems })` and the two markers it reads.
`overflowListPrimitive` and `overflowListTags` (BN-535) are OverflowList as a primitive, with
`OverflowListController` as its runtime (one per instance, made with its state so the server's
render order has one): slots `root`, `item` and `indicator`; `getOverflowListIndicatorState` and
`getOverflowListHiddenItems` give the Indicator's state (which tracks `labels`, BN-595) and the
hidden Items.
`docs/design/log/as-built/535-core.md` says how a renderer wires each part.
`popups/compositeRoot` moves a hidden tab stop to the first rendered, enabled item while focus is
outside the Root (`observeHidden()`, row 31).

## Skip Nav Link

`skip-nav-link` exports the DOM side of Skip Nav Link, which upstream does not have
(`docs/design/log/skip-nav-link.md`, decision 78), for the adapters to call from their handlers.
`activateSkipNavTarget(link, targetId)` looks the target up at each call on the link's root node
(a shadow root or the document), focuses it with `preventScroll`, adds `tabindex="-1"` and focuses
again with `focusVisible: false` only when it has no `tabindex` and did not take focus (removed on
its next `blur`, or at once when it still cannot take focus), then calls `scrollIntoView({ block:
'start', inline: 'nearest' })`. It returns `true` when the target took focus, so the caller prevents
the click, and `false` otherwise, after core's development warning for the id and the cause.
`trackSkipNavLinkPress(link, onRelease)` calls `onRelease` once on the owner document's next
`pointerup` or `pointercancel` (capture) and returns the cleanup.

`skipNavLinkPrimitive`, `skipNavLinkTags` and `skipNavLinkDocs` (BN-524) are Skip Nav Link as a
primitive: one `root` slot (`a`) with the `targetId` option, the `focused` and `pressed` state
(`revealed` is either), the `href` from `targetId` (an `href` prop does not replace it), the hidden
style or `data-revealed`, and the link's `focus`, `blur`, `pointerdown` (the press, released by
`trackSkipNavLinkPress`) and `click` (`activateSkipNavTarget`). Its `bind` reveals a link that
already has focus.

## Live Announcer

`live-announcer` exports the DOM side of Live Announcer, which upstream does not have
(`docs/design/log/live-announcer.md`, decision 79). `registerLiveAnnouncer(element, politeRegion,
assertiveRegion)` adds a mounted part to a module-level registry and returns the cleanup, which
drops its queued messages and its timers. `announce(message, options)` ignores a message that is
empty after `trim()` and does nothing without a `document`; otherwise it picks, among the parts
that are connected and have no `[hidden]`, `[inert]` or `[aria-hidden="true"]` on themselves or an
ancestor (shadow-safe `closest`), the one sharing the deepest ancestor with the focused element of
its document (shadow-safe `activeElement`, ancestors walked through shadow hosts), the most recently
mounted on a tie, and warns once in development when there is none. The message joins that part's
batch for its politeness (an identical one once), written in a microtask, or 200 ms after the
mount for a younger part: the region's children become one `div` per message, the last one marked
with `LIVE_REGION_MARKER` when `getLiveRegionText` says the batch repeats; each region empties 7000
ms after its last write (`Timeout`). `getLiveRegionText(text, lastText, regionText)` in
`live-status.ts` is the repeat rule `LiveStatus.announce` uses too.

`liveAnnouncerPrimitive`, `liveAnnouncerTags` and `liveAnnouncerDocs` (BN-525) are Live Announcer as
a primitive: a visually hidden `root` and the `polite` (`role="status"`) and `assertive`
(`role="alert"`) regions, `aria-atomic`; once the three are bound the root registers them with
`registerLiveAnnouncer`, and the first to unbind releases it.

## Hotkeys

`hotkeys` exports the DOM side of Hotkeys, which upstream does not have
(`docs/design/log/hotkeys.md`, decision 85). `registerHotkey(hotkey, callback, options)` returns a
no-op cleanup without a `window` or for an invalid string (warned once per string in development);
otherwise it adds the registration to the registry of its target's window (`defaultView` of the
target document, or of the element's owner document), whose one bubble-phase `keydown` listener is
added with the first registration and removed with the last cleanup. On a `keydown` not already
prevented, the registrations whose target is on `composedPath()`, one of whose alternatives matches
(core's `matchesHotkeyChord`, `Mod` from `platform.os.apple` read then) and whose key the focused
element does not own (`getHotkeyKeyOwner`: a text field, a pressable for unmodified Space and
Enter, a composite for its navigation and typeahead keys, unless the registration's target is that
element or inside it), and whose `control` is available (connected, not `isElementDisabled`, no
shadow-safe `[hidden]`, `[inert]` or `[aria-hidden="true"]`, not outside an open `dialog:modal`),
compete: the one whose target is nearest the start of the path runs, the most recent on a tie. It
prevents the default action unless `preventDefault: false`, and runs the callback unless the event
is an auto-repeat without `repeat: true`. A `control` gets `aria-keyshortcuts`, its registrations'
alternatives in registration order without duplicates, rewritten by each cleanup and removed with
the last; a value that differs from the one last written (a `WeakMap`) is the app's and is left
alone. `matchesHotkey` and `getHotkeyKeys` are core's with `apple` defaulting to
`platform.os.apple`.

## Presence

`src/presence.ts` is `presencePrimitive` and `presenceTags` (`{ presence: 'div' }`), Presence as a
primitive from its first commit (`docs/design/log/presence.md`, decision 86), which upstream does
not have. Options: `present` (required), `keepMounted`, `onPresentChangeComplete` and `renderer`
(`PresenceRenderer`: `flushSync`, which commits the end of an exit before the next paint, and
`hydrating`, true while the first render hydrates server markup). The kernel state is `mounted` and
`transitionStatus`; the one slot `presence` writes `data-open` or `data-closed` from `present`,
`data-starting-style` and `data-ending-style` from `transitionStatus` and `hidden` while not
mounted, and is present while `mounted || keepMounted`. The slot is listed as a capability slot
(`{ name: 'presence', slots: ['presence'] }`), so a renderer binds it without `bindPart`'s own
enter and exit styles. The runtime, built in the primitive's `api` (kept across a destroy and keep
in one task, as Popover's), writes the state when `present` changes, which may be in the
renderer's render, and does the element's work after the renderer has committed it (`watchProps`
and the slot's `bind`): `inert` when an exit starts unless the element has one already, removed
when the exit ends or is canceled; the focus warning once per part; the frame that removes
`data-starting-style` after `flushStyles`; and the waits, each one frame and then
`createAnimationsFinished` (`popups/animations.ts`; its `batch` takes the lookup,
`getAnimationsBatched`, which only Checkbox's and Radio's indicators pass, so a bundle without them
leaves the batching out). A part made with `present` true
enters on the client unless `renderer.hydrating`; an asleep part (not present, not kept mounted)
wakes when `present` turns true and enters in the same render. Tests: `test/presence.test.ts` in
Node; the behaviour is the neutral suite in `tests/ui/src/presence/`.

## Masked Input

`masked-input` exports `MaskedInputController` (constructed with `getParams()`: `value`,
`defaultValue`, `mask`, `tokens`, `normalizeValue`, `overwrite`, `formatOnBlur`, `formValue`,
`placeholderChar`, `disabled`, `readOnly`, `controlled`, `hasValueChangeHandler`, `request`,
`onComplete`, `onInvalid`, `setFocused`) and `warnMaskedInputInputProps`. `registerInput` and
`registerHidden` take the elements (the Input's `beforeinput`, `input`, `keydown`, `composition*`,
`focus` and `blur` listeners on one `AbortController`, the form owner's `reset` through `FormReset`);
`connect()` binds them, conforms a text present at registration and starts the "no Input" check;
`model()` gives `{ value, text, formattedValue, complete, filled, focused, formValue, pattern,
inputMode, autoCapitalize, guide, mask }`; `flush()` after every render writes the text the
adapter rendered when the application ignored or rewrote an edit, reports an outside value the
mask conforms differently once with `none`, and clears the history on an outside value. Every edit,
fallback, composition commit and undo goes through one path that requests the change, writes the
value and the selection in the same task and pushes the history. `dispose()` removes every
listener and timer and leaves the controller usable.

`formatted-input` exports `FormattedInputController(getParams, model)`, the engine both
controllers above and below are built on: registration, the listeners, `beforeinput`, the `input`
fallback and the Android Backspace repair, a `beforeinput` that cannot be cancelled (the browser
makes the edit, and the `input` after it is replaced by the controller's), composition, the history and its shortcuts, focus and
blur, the write-and-select, `flush()`, the form's `reset` and `dispose()`. The model decides the
edits (`edit`, `fallback`, `focusText`, `blurText`, `historyKey`, `fromHistory`, `outside`,
`reset`, `changeDetails`, `invalidDetails`, and the optional `applied` and `writtenBack`).
`MaskedInputController` keeps its exports' names and types.

`maskedInputPrimitive` and `maskedInputTags` (BN-506) are the Root (`root`), the Input
(`control`, the Field's control), the Guide and the hidden input (`input`, which a renderer renders
as the Root's last child), with the controller as the runtime. `maskedInputModel(state, options)`
is the model the parts render: it builds the controller's params from the instance (equal values
keep the params object, so the controller's model cache holds) and reads the `version` state the
runtime bumps on every request and focus change. The internal `hasValueChangeHandler` tells the
controller whether `onValueChange` was given. `formatted-input-parts` holds what MaskedInput and
CurrencyInput share: `sameParams`, `commitOnEnter` (Enter's validation after the Form's implicit
submission) and the hidden input's handlers.

## Currency Input

`currency-input` exports `CurrencyInputController` (constructed with `getParams()`: `value`,
`defaultValue`, `currency`, `locale`, `format`, `currencyPlacement`, `min`, `max`, `formatOnBlur`,
`fixedDecimalEntry`, `disabled`, `readOnly`, `controlled`, `hasValueChangeHandler`, `request`,
`onCommit`, `onInvalid`, `setFocused`), `warnCurrencyInputInputProps` and
`warnCurrencyInputSymbolPlacement`, on `FormattedInputController`. `model()` gives `{ value, text,
formattedValue, currency, negative, filled, focused, formValue, min, max, inputMode, symbol, side,
state, config }`; `inputMode` is the device's only after `connect()`, so an adapter renders once
more after connecting. A text present at registration is read with the own-format reader and
reported only when it gives another value. A change of `currency`, `locale`, `format`,
`currencyPlacement` or `fixedDecimalEntry` clears the history, rounds the value (reported once
with `none`) and, while focused, keeps the caret on the same digit. Blur pads to the precision and
calls `onCommit` (`input-blur`, or `input-clear` for an empty field) when the user edited since
focus.

`currencyInputPrimitive` and `currencyInputTags` (BN-506) are the same shape with the Symbol
(present with `currencyPlacement="outside"`) in place of the Guide and the hidden input
`type="number"`; `currencyInputModel(state, options)` is the model. The Root bumps its version
once connected, so the parts render the device's `inputMode`.

## Textarea Autosize

`textarea-autosize` exports `supportsFieldSizing(element)` (`CSS.supports('field-sizing',
'content')` in the element's window; Editable's `autoResize` uses it too) and
`TextareaAutosizeController` (constructed with `getParams()`: `minRows`, `maxRows`,
`onHeightChange`, `style`, `rows`), for Textarea Autosize, which upstream does not have
(`docs/design/log/textarea-autosize.md`). `setElement(element)` binds the `input` listener, the
document's `fonts` `loadingdone` and the form owner's `reset` (a measurement one task later) on
`AbortController`s and one border-box `ResizeObserver`; an element that is not a `textarea` gets the
development warning and nothing else. `sync()` after every render runs the development checks and,
once the element has a box, probes the path once (the writing mode, `supportsFieldSizing`, then the
width probe) and writes the native bounds (`field-sizing: content`, `lh` bounds) or measures a
hidden `textarea` copy, one per document or shadow root, appended only while measuring. The
observer reports each non-zero border-box height to `onHeightChange` and asks for a measurement in
the next frame when the inline size changed (and for the native bounds on any resize).
`actions.updateHeight()` measures now in the measured path. `setSuffix(text)` sizes the field for
text drawn after its value, by measuring while there is one. `dispose()` unbinds everything; a later
`setElement` binds again.

`textareaAutosizePrimitive` and `textareaAutosizeTags` (BN-507) are TextareaAutosize as Input's
primitive with a `textarea`: a native-value `fieldControl`, `rows` from the first text, and the
controller (one per instance) bound in the part's `bind`, synced after every commit of the part and
when `minRows` or `maxRows` change. The internal `rows` and `authorStyle` options carry the author's
`rows` and style object to the development checks.

## Week Calendar and Week Picker

`weekCalendar` exports `WeekCalendarController` (constructed with `getParams()`: core's
`WeekCalendarInput` plus `commit(value, week, reason, event)`, which returns whether the change was
kept, `setVisibleMonth` and `onHighlightChange`), for Week Calendar and Week Picker, which upstream
does not have (`docs/design/log/week-picker.md`). It holds a `CalendarController` (`calendar`) on
Calendar's single-mode params, which resolves Calendar's model and pages Prev and Next through
Calendar's own `getCalendarNavProps`; Calendar's controller is not changed. The week controller keeps
the tab stop and the focused week, handles keys on the rows of its root (`onKeyDown`, no document
listener), moves focus across a month change after the next render (`flushFocus`), presses a row
(`pressRow`, the status text only when the change was kept) and follows `highlightedWeek`
(`highlightWeek`); the `week-calendar` primitive renders from it. `getWeekCalendarHiddenInput` is
Calendar's `getCalendarHiddenInputs` in `single` mode with the snapped value and the bounds,
`checkWeekCalendarRow` the Row warning, and `WeekFormReset` (`FormReset` of `form-reset`) the
form owner's `reset` watcher both roots restore `defaultValue` with.
`getCalendarHiddenInputs` takes optional `min` and `max` (on the single input only) and
`CalendarNameCheck` an optional text; Calendar passes neither. `weekPicker` exports
`getWeekPickerInitialFocus` (the tab stop row), `getWeekPickerTriggerProps` (`aria-labelledby` the
Field label and the Trigger, unless the application names it), `getWeekPickerPopupProps` and
`WeekPickerTriggerNameCheck`.

## Tree and Tree Select

`tree` exports `TreeController` (constructed with `getParams()`, disposed with `dispose()`):
`registerItem` (an item's element and a getter for its meta; the model comes from `items` when
given, else from the registrations in document order), `itemChanged`, `getItemInfo` (what an item
renders: level, position, size, expanded, selected or checked, the tab stop, loading, the filter,
the move), `getModel`, `getRows`, `getFormValue` (the value in the `cascadeValue` form), the roving
focus (`onItemFocus`, `onBlur`, `focusTabStop`, `getTabStopElement`, `highlightValue`, focus moved to
an ancestor on collapse and to a sibling on removal (once the commit that removed it unregistered
every item, against the items before it), a virtualized row focused when it mounts and
`onItemHighlighted` for a row that is not mounted), `onKeyDown` (APG's tree keyboard, ranges,
Ctrl/Cmd+A, `*`, typeahead, the keyboard move), `onItemClick`, `onTogglePress`, `onIndicatorPress`,
`setExpanded` and `toggleExpanded` (`loadChildren` with an `AbortSignal`, aborted on collapse),
`revealForMatch` (find-in-page), `startMove`, `completeMove`, `cancelMove` and
`getContentDragProps` (drag and drop of rows, drop position from the pointer, auto-scroll, a hovered
parent opened after 800 ms), `announce` and `getStatusProps` (the status region), and `syncForm`
(the form's reset; `dispose()` keeps it, `syncForm(null)` lets go, which the tree's api does when
the instance is destroyed). Beside it: `getTreeRootProps`, `getTreeItemProps`, `getTreeHiddenInputs`,
`createTreeChangeDetails`, `createTreeExpandedChangeDetails`, `TreeNameCheck`, `checkTreeProps`,
`checkTreeItem` and `checkTreeGroup`. `tree-select` adds `getTreeSelectValueDisplay`,
`getTreeSelectInitialFocus` and `isTreeSelectTabOut`, which its primitive uses.
`test/tree.test.ts` and `test/tree-select.test.ts` drive the controller over real elements in jsdom
through a minimal adapter.
`treeSelectPrimitive` and `treeSelectTags` (BN-520, `docs/design/log/as-built/520-core.md`) are
TreeSelect as a primitive: a tree (`treeOptions`, `treeState`, `createTreeApi` and Tree's item slots
on one `TreeController`) whose root is the `tree` slot (TreeSelect.Tree, `keysAfterRowsOn('tree')`)
and whose controller options follow the Input (`box.adapt`), with the Trigger's Field side
(`fieldControl` on `trigger`, `TreeSelectFieldLink`), `value`, `icon`, `clear` (`pressable`),
`input`, `empty`, `status` and the tree's live region `treeStatus`. Beside it: `TreeSelectOptions`,
`TreeSelectView`, `TreeSelectBox`, `TreeSelectApi` (`openChange`, `setTrigger`, `triggerKeyDown`,
`popupKeyDown`, `clear`, `setNames`), `getTreeSelectTriggerAttrs`, `treeSelectTriggerView`,
`getTreeSelectPopupAttrs`, `treeSelectValueText`, `isTreeSelectEmpty` and `TREE_SELECT_ICON`.
`test/primitive/tree-select.test.ts` drives it in jsdom.
`treePrimitive` and `treeTags` (BN-519, `docs/design/log/as-built/519-core.md`) are Tree as a
primitive: the Root, the keyed Items with their ItemContent, ItemText, ItemToggle and
ItemIndicator (slot prop `row`, a `TreeItemRow`), Empty and the status region, on one
`TreeController` per instance made with the state, the Root its Field's control (`TreeFieldLink`).
`treeGroupPrimitive` and `treeGroupTags` are a Group: one instance per Group, a Collapsible panel
open while its item is expanded (`getTreeGroupAnimationOverride`). Beside them: `TreeOptions`,
`TreeView`, `TreeBox`, `TreeApi` (`controller`, `virtualizer`, `registerGroup`, `setValue`),
`TreeActions`, `TreeParts`, `getTreeRowInfo`, `getTreeRowState`, `isTreeRowOn`, `treeValueOf` and
`isTreeDisabled`. TreeSelect's tree is an instance of the same primitive (`embedded`,
`focusMode`, `getFilter`, `query`, `modelScope`, `isItemBranch`, `empty` and `pressReason` are
internal options for it). `treeOptions`, `treeSlots`, `treeState`, `createTreeApi` and
`treeOptionsOf` are what `jsonTreeViewPrimitive` builds on. The controller reports a change of its
registered items through `onItemsChange` (else `onStateChange`), and the instance raises its revision
for those once per microtask (`TreeBox.bumpItems`), or when the Root or a Group panel binds after
them (`TreeBox.flushItems`). `test/primitive/tree.test.ts` drives it in jsdom.

`keys-after-rows.ts` (`keysAfterRows`, `keysAfterRowsOn(slot)`, `takesKeysAfterRows`,
`withEventsAfterParts` for a renderer whose own handler holds the keys) is the behavior Grid List,
Tree, JSON Tree View and TreeSelect declare: their list slot (`root`, TreeSelect's `tree`) takes
`keydown` after the handlers of the rows' widgets in the renderer (a renderer capability).
`eventsAfterParts({ slot: types })` does the same for any event types of a slot: Scheduler's Grid
and Agenda, and Listbox's root (`keydown`, BN-594). Both capabilities carry the function that
adds the handlers, and `withEventsAfterParts` reaches it through them, so a renderer's part path
bundles it only on a page with one of these primitives (BN-584).

`editable-target.ts` (`isEditableTarget`, `EDITABLE_SELECTOR`, with `allowInputTypes` for the
input types that take no arrow keys), `live-status.ts` (`LiveStatus`: the status region, its
repeat marker and `clear()`) and `drag-auto-scroll.ts` (`autoScrollOnDrag` on the block or
inline axis) are shared by Tree and Grid List.

## Grid List

`grid-list` exports `GridListController` (constructed with `getParams()`, disposed with
`dispose()`): `registerItem` (a row's element and a getter for its meta; the rows come from the
registrations in document order, or from `items` when `virtualized`), `itemChanged`,
`getItemInfo` (what a row renders: selectable, selected, disabled, the tab stop, highlighted, the
move), `isEmpty`, `isMoving`, `getTabStopElement`, `setRootElement` (focus tracking on the grid,
and the capture listeners that land a Tab entry on the tab stop row), `highlightValue`,
`onKeyDown` (the list and wrapped layouts, Open UI's `itemcontrols` Tab, F2 and Escape between a
row and its controls, the arrows from a control, ranges, Ctrl/Cmd+A, typeahead, the keyboard
move), `onItemClick` (a press inside a control never acts on the row), `onIndicatorPress`,
`startMove`, `completeMove`, `cancelMove`, `getItemDragProps` and `getHandleDragProps` (the row or
its handle as the drag source, drops by halves of the row), `setStatusElement` and
`getStatusProps`. Beside it: `getGridListRootProps`, `getGridListItemProps`,
`getGridListItemContentProps`, `createGridListChangeDetails`, `GridListNameCheck`,
`checkGridListProps`, `checkGridListItem` and `checkGridListGroup`. Its tests are the neutral
suite in `tests/ui/src/grid-list/`.
`gridListPrimitive` and `gridListTags` (BN-518, `docs/design/log/as-built/518-core.md`) are
the same component as a primitive: the Root, the keyed Item with its ItemContent, ItemText,
ItemDescription, ItemIndicator and ItemHandle (each given the Item's `GridListRow`), the keyed
Group and its GroupLabel, Empty and the status region, one controller per instance made with the
state so the server renders from the options; `getGridListRowInfo` is a row's controller answer and
the api's `virtualizer` the registry a Virtualizer host shares. `test/primitive/grid-list.test.ts`
mounts the parts through `bindPart`.

`item-controls.ts` (Open UI `itemcontrols` over an item that is a Grid List row or a Data Table
cell: `TabEntry`, the capture listeners that land a Tab entry on the tab stop; `getItemControls`,
`getItemTabTarget` and `handleItemTab`, the Tab walk through an item's controls and out;
`getTabbableOutside`) and `row-selection.ts` (`RowSelection`:
the anchor, `toggle`, `selectRange` and `selectAll` over an index view, with `commit` and
`announce` callbacks) are shared by Grid List and Data Table.

`cell-controls.ts` (a row's cells, a cell's controls and its focus target, the keys on a control
inside a cell) is shared by Data Table and Treegrid, and
`child-loader.ts` (`ChildLoader`: `canLoad`, `isLoading`, `hasError`, `abort`, `load` with an
`AbortSignal` and `announceLoaded`, the loading, empty and error states and their announcements)
by Tree and Treegrid.

## Data Table

`data-table` exports `DataTableController` (constructed with `getParams()`, disposed with
`dispose()`): `subscribe` and `notify` (the parts read snapshots, so a change renders only what it
touches), `registerRow` (by section; a row's cells are its cell children), `rowChanged`,
`invalidateOrder`, `registerColumn` (the sort announcement's column name), `cellChanged` and
`cellRemoved` (the cell-target rule: a cell's only tabbable, non-editable control, else the
cell), `getRowInfo`, `getCellInfo`, `getRowCheckboxInfo`, `getSelectAllInfo`, `getRowCount`,
`isEmpty`, `getTabStopTarget` (the remembered row by value and column, the same column of the
row that took its place, else the first header cell), `setRootElement` and `syncMode` (grid mode
only: focus tracking and the Tab entry), `onKeyDown` (the grid keys, `itemcontrols` at cell level,
F2 and Escape, the selection keys), `onRowClick`, `onRowCheckboxPress`, `onSelectAllPress`,
`onSortTriggerPress`, `syncSort` (announces every sort change after the first), `getRowName`,
`checkTable` and `setStatusElement`. Beside it: `getDataTableRowCells`, `createDataTableChangeDetails`,
`createDataTableSortChangeDetails`, `DataTableNameCheck` and the `checkDataTable*` warnings. Its
tests are the neutral suite in `tests/ui/src/data-table/`.
`data-table-primitive` (BN-522, `docs/design/log/as-built/522-core.md`) is the component as
`dataTablePrimitive` and `dataTableTags`: the Root (`keysAfterRows`), its Caption, the keyed
Header, Body and Footer, Rows, ColumnHeaders, RowHeaders and Cells, the SortTrigger on
`pressable`, the SortIndicator, the RowCheckbox, SelectAllCheckbox and CheckboxIndicator, the
Empty row and the status region, on one `DataTableController` per instance, made with the state
so the server renders from the options. A part inside a Row takes the Row's `DataTableRowPart` as
`row`, inside a ColumnHeader its `DataTableHeaderPart` as `header`, an indicator its checkbox's
`DataTableCheckboxPart` as `checkbox`; the api's `sync()` runs after every commit of the Root. The
controller gains `changes`, raised with the registry, a cell's measure and the focused cell. The
parts' `revision` is raised at once for the first bind of a task and once more for the rest, at the
Root's next `sync()` or a microtask later (a table's first render binds a part per cell); a release
raises at once, up to twenty a task (BN-522 fix-up). Its tests: `test/primitive/data-table.test.ts`.

## Treegrid

`treegrid` exports `TreegridController` (constructed with `getParams()`, disposed with
`dispose()`): the body rows are the visible rows of a tree given as data (Tree's model from
`items` and `getItemChildren`, rebuilt only when an input changes), the header and footer rows the
mounted ones. `subscribe`, `notify` and `changes`; `registerRow` (by section; a body row by its
item), `rowChanged`, `invalidateOrder`, `registerColumn`, `registerToggle` (a press on a RowToggle
is not the row's), `cellChanged` and `cellRemoved` (`cell-controls.ts`' cell-target rule);
`getRows`, `getRowInfo` (level, position, size, expanded, selected or checked, the tab stop,
loading, the row index when virtualized), `getCellInfo`, `getRowCheckboxInfo` (mixed under
`cascade`), `getSelectAllInfo`, `getRowCount`, `isEmpty`, `getTabStopTarget` (Tree's
`getTreeTabStop` from the model, so the server writes it: the remembered row, the first selected,
the first row; a remembered cell keeps its column); `setRootElement` (focus tracking and the Tab
entry), `onKeyDown` (core's `getTreegridKeyMove` and `getTreegridKeyTarget` on rows and cells,
Enter, Space, the Shift ranges and Ctrl+A, `*`, typeahead on rows, `itemcontrols` at row and cell
level, F2 and Escape), `setExpanded` and `toggleExpanded` (`ChildLoader` for a parent whose
children are `null`), `onRowClick`, `onToggleClick`, `onRowCheckboxPress`, `onSelectAllPress`,
`onSortTriggerPress`, `syncSort`, `getRowName`, `checkTable` and `setStatusElement`. A focused row
that leaves the model gives focus to its nearest remaining ancestor (`getTreeRemovalTarget`); in a
virtualized treegrid a key that targets a row that is not mounted calls `onRowHighlighted` and
focuses it once it mounts. Beside it: `createTreegridChangeDetails`,
`createTreegridExpandedChangeDetails`, `createTreegridSortChangeDetails`, `TreegridNameCheck` and
the `checkTreegrid*` warnings. `treegrid-primitive` is the component as `treegridPrimitive`,
`treegridTags` and `treegridTree`: the Root (`role="treegrid"`, `keysAfterRows`), Caption, the
keyed Header, Body and Footer, Rows (a body Row with the `TreeRow` the Body gives it), ColumnHeaders,
RowHeaders (`--treegrid-row-level`) and Cells, the RowToggle, the SortTrigger on `pressable`, the
SortIndicator, the RowCheckbox, SelectAllCheckbox and CheckboxIndicator, the Empty row and the
status region, on one controller per instance made with the state. `getTreegridRows` gives the
visible rows a renderer's Body maps. Its tests: `test/primitive/treegrid.test.ts` and the neutral
suite in `tests/ui/src/treegrid/`.

## Stepper

`stepper` exports `StepperController` (constructed with `getParams()`, disposed with
`dispose()`): `registerItem` and `registerPanel` (document order), `itemChanged`, `getSteps`,
`getItemInfo`, `getItemMeta`, `getPanelId`, `getTitle`, `getCount`, `getCurrentIndex`,
`getCurrentTrigger`, `getFirstElement`, the moves (`move`, `next`, `previous`: validate the step
being left, check reachability, ask `onValueChange`, record completion, focus and the
announcement), `isBoundDisabled`, `validate`, `expectValue`, `syncValue` (after each commit:
focuses the new Panel's `initialFocus` target, handles a controlled change), `setRootElement`
(the submit reveal's `invalid` and `submit` listeners), `setStatusElement`, `getStatusProps` and
`checkParts`. Beside it: `createStepperChangeDetails`, `resolveInitialFocus`,
`getStepperTriggerProps` (button, tab or link; Enter and Space on `keydown` in `'tabs'`),
`getStepperNavigationProps`, `isStepperListKey`, `isStepperListFocusOut`,
`STEPPER_STATE_TEXT_STYLE`, `StepperNameCheck`, `checkStepperParts` and
`warnStepperTriggerOutsideItem`. Its tests are the neutral suite in
`tests/ui/src/stepper/`. `stepperPrimitive` and `stepperTags` (BN-532) are Stepper as
a primitive, with `StepperController` as its runtime (one per instance, made with its state): the
parts of an Item take the internal `item` prop, `'tabs'` is a roving focus root, and the renderer
calls `instance.api.sync()` after every commit of the Root. The five `attach*` registrations a pass
makes before the root's first `commit()` are applied at it in one batch (decision 186), at once
after it. `getStepperItemInfo`,
`getStepperTitleStateText` and `getStepperValueValues` give what a renderer draws itself.
`docs/design/log/as-built/532-core.md` says how a renderer wires each part.

## Tags Input and Tag Group

`tag-list` holds what both share: `TagListController` wraps a `GridListController` in its `'grid'`
layout (roving `tabindex`, Tab to a tag's `TagRemove`, typeahead, moves, Tag Group's selection)
and adds the tag registry in document order (`registerTag`, `tagChanged`, `syncOrder` after a
render), removal (`removeTags`, `onRemovePress`, the removal keys through core's
`getTagKeyAction`, the guard against a second removal key in the same task), the focus after a
removal (`expectFocus`: the next tag, else the previous one, else `getFallbackFocus()`), the
status region (its own and the grid's) and the prop getters `getListProps`, `getTagProps`,
`getTagDragProps`, `getRemoveProps`. `tags-input` exports `TagsInputController`: the Input's
handlers (delimiters after each `input` event, Enter, paste and drop as lists, composition,
Backspace and the arrow keys to the last tag), the add pipeline (`add`, refusals, `onTagReject`,
`data-rejected`), the blur add when focus leaves the Root, editing (`startEdit`, `TagEditInput`'s keys and blur),
`clear`, moves, the form `reset` and `checkParts`. `tag-group` exports `TagGroupController`
(`onRemove`, the Root as focus target once the last tag goes, `checkParts`). Grid List gains
`firstEnabledTabStop`, which the tag lists always turn on. Their tests are the neutral suites in
`tests/ui/src/tags-input/` and `tests/ui/src/tag-group/`.

`tagGroupPrimitive` and `tagGroupTags`, `tagsInputPrimitive` and `tagsInputTags` (BN-512) are both
components as primitives, with their controllers as runtimes (one per instance, made by the api):
Tag Group's slots `root`, `empty` and `status`, Tags Input's `root`, `list`, `input`, `count`,
`clear` (`pressable`), `hiddenInput`, `nameInput` (keyed by index) and `status`, with
`TagsInputFieldLink` as its Field side. The tag slots both share come from `tag-list`'s
`tagSlots`: `tag` (keyed), `tagContent`, `tagText`, `tagRemove` (`pressable`) and Tags Input's
`tagEditInput`, each part inside a Tag given its `TagPartTag` as the `tag` prop; `TagParts` keeps
the bound tags of an instance. `docs/design/log/as-built/512-core.md` says how a renderer wires
each part; `test/primitive/tag-group.test.ts` and `test/primitive/tags-input.test.ts` mount the
slots in jsdom.

## Cascader

`cascader` exports `CascaderController`: the highlight and its open path, rendered before focus
moves (roving focus, or `aria-activedescendant` while `Cascader.Input` is registered), the keys
(Up, Down, Home, End, PageUp, PageDown, Right and Left between columns, Enter and Space, the
typeahead within a column), the press and indicator rules, hover with `expandDelay` and the safe
triangle, `loadChildren` with an `AbortSignal` and the status region, the results while searching,
`onItemHighlighted` for a row that is not mounted, and the form's reset. Beside it:
`getCascaderColumnId`, `getCascaderTriggerOpenKey`, `createCascaderChangeDetails`, `CascaderNameCheck`,
`checkCascaderProps`, `checkCascaderItem` and `warnCascaderPartOutsideRoot`. Its tests are the
neutral suite in `tests/ui/src/cascader/`.
`cascaderPrimitive` and `cascaderTags` (BN-520, `docs/design/log/as-built/520-core.md`) are the
same component as a primitive on one `CascaderController` per instance, made with the state: the
Label, Value, Icon, Clear (`pressable`), Input, the Columns with their status region
(`columnsStatus`), the keyed Column and Item, the Item's ItemText, ItemIndicator and ItemIcon (slot
prop `row`, a `CascaderItemRow`), Empty and Status, with the Trigger's Field side (`fieldControl`
on `trigger`, `CascaderFieldLink`). Beside them: `CascaderOptions`, `CascaderView`, `CascaderBox`,
`CascaderApi` (`openChange`, `setTrigger`, `triggerKeyDown`, `triggerFocus`, `triggerBlur`,
`popupKeyDown`, `clear`, `focusControl`, `setLabelId`, `setNames`, `sync`), `cascaderValueOf`,
`isCascaderDisabled`, `cascaderControllerOf`, `cascaderColumnsOf`, `cascaderValueText`,
`cascaderPathsOf`, `isCascaderEmpty`, `getCascaderRowState`,
`cascaderTriggerView`, `getCascaderTriggerAttrs`, `getCascaderPopupAttrs`, `CASCADER_ICON` and
`CASCADER_ITEM_ICON`. `test/primitive/cascader.test.ts` drives it in jsdom.

## Signature Pad

`signature-pad` exports `SignaturePadController`: the pointer session (one stroke per pointer id,
a pen taking over from a touch, the coalesced samples or the move itself, the coordinates in the
Control's padding box divided by its scale, capture, the commit by release, lost capture or a move
with no button, the drop by `pointercancel`, Escape, the form reset or the pad becoming disabled),
the non-passive touch listeners, the shortcuts, Clear, Undo and Redo with the history (a value the
pad did not set empties it; a change the app did not apply takes its step back), the label press,
the focus tracking for Field, the raster form value, the status region, `actionsRef`'s exports and
the development warnings. Beside it: `signatureToDataURL` and `signatureToBlob` (an offscreen canvas
and `Path2D`), `getSignaturePadControlStyle`, `getSignaturePadStrokesProps`,
`checkSignaturePadProps` and `warnSignaturePadPartOutsideRoot`.
Its tests are the neutral suite in `tests/ui/src/signature-pad/`.

## Focus Trap

`focus-trap` exports `FocusTrapController`: the interaction type on the owner document while
mounted, activation (the return target, `initialFocus` queued a frame, synchronous after a virtual
press, then the `inert` marking under `modal`), Tab across the region and the `inside` elements,
the guards' focus (from inside: the next container; from outside or a child frame's exit: the near
edge), Escape with `onActiveChange` and its propagation, composition, lost focus by `focusout` and a
`MutationObserver`, re-marking when `modal` or `inside` changes, deactivation (unmark, then
`finalFocus` in a microtask) and the development warnings. Its tests are the neutral suite in
`tests/ui/src/focus-trap/`. `focusTrapPrimitive` and `focusTrapTags` (BN-526) are FocusTrap as a
primitive: the region (`root`) and its two guards (`beforeGuard`, `afterGuard`, present while
active), with `FocusTrapController` as its runtime, bound by the Root's `bind`.
`docs/design/log/as-built/526-core.md` says how a renderer wires each part.

## Virtualizer

`virtualizer` exports `VirtualizerController`: the model (keys, groups, grid rows, the size ledger
seeded from `initialSnapshot`), the scroller (`'self'`, `'window'`, an element, or `null` for the
nearest scrollable ancestor; in the table layout `'self'` is that ancestor too), measurement by one
`ResizeObserver` with the anchor correction written before the next frame, the range with the
active, focused and `keepMounted` rows retained off-screen (never hidden), `scrollToIndex` with up
to five reconcile passes that a user scroll cancels, the edge callbacks, `onRangeChange` on settle,
the item props and the host item channel (`getItemChannel`), and `getVirtualizerLayoutStyles` (a
spacer of the total size and a window moved by a transform, sticky when the Virtualizer scrolls
itself). `virtualizer-host` holds the host channel: `createVirtualizerRegistry` (one Virtualizer
per host; a second one warns), `createVirtualizerHost`, `createVirtualizerRegistryGroup` (one per
Cascader column) and `withVirtualizerHighlight` (the host scrolls to the highlighted index, then
calls the app's `onItemHighlighted`). A mounted Virtualizer records its element
(`setVirtualizerElement`, read by `findVirtualizerHandle`), and its handle's `scrollToColumn`
brings a windowed column into the column range; `DataTableController` uses both to move by column
index (`aria-colindex`), not by mounted cell, when the columns are windowed, and focuses a
scrolled-in cell once it mounts (a `MutationObserver` on the table while one is pending). With
`anchor="end"` at the end, a measurement that grows the list writes the end offset again after the
next commit, once the spacer has its new size, and so does a scroller that changes size, unless the
reader is past the end, in what follows the list in an outer scroller. The handle also has what Log
needs: `readEnd()`, `scrollToEnd()`, `setFollower()` (the choice to stay at the end, in place of the
1px rule), `getKeys()`, `subscribeKeys()`, `getRowElement()` and `getRowKey()`, and what Alphabet Index needs of a vertical
list in groups: `readGroups()` (each group's key and where its header is, mounted or not), `scrollToGroup()` (the
header to the start at once, corrected as rows are measured), `getGroupElement()` (the wrapper, or in a
host the group's first row) and `savePosition()`; `watchVirtualizers` tells
which Virtualizers are mounted inside an element. `ListNavigation` takes `pageKeys`: Page Up and Page Down move
`LIST_PAGE_SIZE` items, only while a Virtualizer is registered. `ComboboxRootController` resets a
registered Virtualizer's scroll on typing (`virtualizerRegistry`), and `checkTreeItem` skips the
structure check for an item a Virtualizer renders. Its tests are `test/virtualizer.test.ts`.
`virtualizerPrimitive` and `virtualizerTags` (BN-517, `docs/design/log/as-built/517-core.md`) are
the Virtualizer as a primitive: the Root, the spacer and the window, the keyed row and group
wrappers, the trailing wrapper and the table layout's padding rows, one controller per instance made
with the state so the server draws the initial rows; `getVirtualizerPartView` and
`getVirtualizerPartLayoutStyles` give a renderer what to draw. The host and its state are internal
options, so the host channel is unchanged. `test/primitive/virtualizer.test.ts` mounts the parts
through `bindPart`.

## Editable

`editable` exports `EditableController`: the Preview's press, double-click, focus and keys by
`activationMode` (a click that ends a text selection, or a pointer focus in `focus` mode, starts
nothing), the flush-and-focus start, the Input's keys through core's `getEditKeyAction` (Enter is
always prevented in an `input`), its text and the blur when focus leaves the Root, the triggers
(Save and Cancel keep focus in the Input on `mousedown`), the refusals and their announcement in the
status region, the focus after the end (`finalFocus`), `actionsRef`, the `autoResize` sizing
(`field-sizing: content`, else measured), the Field label press, the form `reset`, the cancel when
disabled while editing, and the development warnings (`checkParts`, `warnEditableInputProps`,
`warnEditablePartOutsideRoot`). Tags Input's `onEditKeyDown` uses the same `getEditKeyAction`. Its
tests are the neutral suite in `tests/ui/src/editable/`.

`editablePrimitive` and `editableTags` (BN-507) are Editable as a primitive, with
`EditableController` as its runtime (one per instance): slots `root`, `preview`, `input`, the three
triggers, `hiddenInput`, `nameInput` and `status`; `EditableFieldLink` makes the Root the Field's
control, its element the part that holds the tab stop. A trigger rendered outside a Root is a
detached instance with the internal `outside` option. `docs/design/log/as-built/507-editable-core.md`
says how a renderer wires each part.

## Segment fields

`segment-field` is the primitive layer DateField, DateTimeField, TimeField, MonthField and
YearField share (BN-494 to BN-496): `defineSegmentField(name, kind, options)` makes a kind's
primitive from the shared options (`segmentFieldOptions`), state, api and slots (`root`, `input`,
`segment`, `clear`, `valueText`, `hiddenInput`) and the kind's own options; `date-field`,
`date-time-field`, `time-field`, `month-field` and `year-field` export each kind's primitive and
tags. `DateFieldController` (`dateField`) is the runtime, one per instance; `SegmentFieldLink` makes
the Root the Field's control; `segmentFieldModel(state, options)` is the controller's model. The
controller writes the hidden input's value and validity after each render (`flush()`) and before
the Root validates on blur (`syncHidden()`), so a renderer that renders later needs no listener.
`docs/design/log/as-built/494-core.md` says how a renderer wires each part;
`test/primitive/segment-field.test.ts` covers the five kinds.

`duration-field` exports `durationFieldPrimitive` and its tags, samples and tree: the same slots for
a length of time. It passes `defineSegmentField` its own `resolveConfig` and the shared options
without `onIncompleteChange`, `forceLeadingZeros`, `placeholderValue`, `today` and `timeZone`. The
hidden input is a `text` input with the duration string, a custom message outside `min` and `max`,
and a form reset reports the default value with the reason `none`. A literal's text follows the
number before it, so a renderer reads it from the model's segment of the same `index`. A pasted
duration keeps the units its segments do not show, and a `step` no segment can move by is a
development warning.
`test/primitive/duration-field.test.ts` covers it.

## Calendars

`calendar-primitive` is the primitive layer Calendar and RangeCalendar share with the month and
year calendars (BN-497): `defineCalendar(name, unit, range)` makes a kind's primitive from the
shared options, state, api and slots (`root`, `prevButton`, `nextButton`, `heading`,
`viewTrigger`, `grid`, `monthGrid`, `yearGrid`, `gridHeader`, `headerCell`, `gridBody`, `gridRow`,
`cell`, `day`, `month`, `year`, `hiddenInput`, `endInput`, `entry`, `status`) and exports
`calendarPrimitive` and the shared `calendarTags`; `range-calendar` exports
`rangeCalendarPrimitive`; `month-calendar` and `month-range-calendar` export
`monthCalendarPrimitive` and `monthRangeCalendarPrimitive` (unit `month`, BN-498);
`year-calendar` and `year-range-calendar` export `yearCalendarPrimitive` and
`yearRangeCalendarPrimitive` (unit `year`, BN-499). `CalendarController` (`calendar`) is the runtime, one per instance;
`CalendarFieldLink` makes the Root the Field's control; `calendarModel(state, options)` is the
controller's model, and `getCalendarGridData`, `getCalendarHeadingLabel`, `calendarStatus`,
`calendarHiddenInputs` and the other children helpers are what a renderer renders inside the
parts. A Cell that is focused when it binds (a keyboard move into a page that has just
rendered) gets its own `focus` event in a microtask, so no renderer has to bind the cells before
the Root. `docs/design/log/as-built/497-core.md` says how a renderer wires each part;
`test/primitive/calendar.test.ts` covers the kinds.

## Pickers

`picker-primitive` is the primitive layer the six pickers share (BN-501 to BN-503):
`definePicker(name, unit, range)` makes a kind's primitive from the shared options, state, api and
slots (`preset`, and a range's `control`, `hiddenInput`, `separator`, `clear`); `date-picker`,
`date-range-picker`, `month-picker`, `month-range-picker`, `year-picker` and `year-range-picker`
export each kind's primitive and tags. The Root renders no element: the Popover's Root keeps the
open state, which the picker reads as its internal `open` and `popover` options (`pickerPopoverOf`
makes the `popover` option from the Popover's store, one per store, for WeekPicker too), and the
Popover's handlers run `api.openChange(open, details, notify)` and `api.openChangeComplete(open,
notify)` with the author's handler as `notify`. The Control and a range's Inputs are the segment
field of the kind (`getPickerFieldProps`), the Calendar the calendar of the unit
(`getPickerCalendarProps`), and `PickerFieldLink` is the Root's Field side (a range's Control is the
Field's control). `docs/design/log/as-built/501-core.md` says how a renderer wires
each part; `test/primitive/picker.test.ts` covers the kinds.

## Week primitives

`week-calendar` exports `weekCalendarPrimitive` and `weekCalendarTags` (BN-500): the Root keeps a
`WeekCalendarController` (`weekCalendar.ts`, unchanged) in its state's `box`, and its `gridHeader`,
`gridBody` and `gridRow` slots carry the calendar primitive's names so Calendar's section parts
render in it. `WeekCalendarFieldLink` is the Root's Field side. `week-picker` exports
`weekPickerPrimitive` and `weekPickerTags`, a Root over the Popover's open state like the pickers',
with `WeekPickerFieldLink` (the Trigger is the Field's control) and the helpers a renderer passes to
the Popover's parts (`getWeekPickerTriggerAttrs`, `getWeekPickerPopupAttrs`,
`getWeekPickerCloseLabel`, `getWeekPickerCalendarProps`). `docs/design/log/as-built/500-core.md`
says how a renderer wires each part; `test/primitive/week-calendar.test.ts` covers both.

## Calendar and picker root glue

`calendar`: `CalendarController.syncHiddenInput(input)` (after every render: `syncInputValidity`,
and for a month or year root the reset of the input's form, which calls the `onFormReset` param
unless it was cancelled, moved when the form changes and removed by `dispose`), `runCalendarChange` (the cancelable
`setVisibleMonth`, `setVisibleYear` and `setView` params: details, handler, apply unless canceled),
`getCalendarCellPart` (a Cell's unit, state and props), `getCalendarPeriodPart` (a `Month`'s or
`Year`'s value, state and text), `isCalendarViewTriggerShown`, and `isCalendarGridShown`, which
hides a MonthGrid in a year root. `datePicker`: `checkDatePickerValueProps`, the value warning of a
month or year picker from its `value` or `defaultValue`. `test/calendarViews.test.ts` and
`test/datePicker.test.ts` cover them.

## Popup layer

`popups/popup` exports `createPopup({ preset, host, form, ...overrides })` (01 · Popup layer), made
once in a popup primitive's `api`: `popup.trigger(el)` from the trigger slot's `bind`,
`popup.bind(el, { position, anchor, initialFocus, finalFocus })` from the popup slot's, and
`popup.setOpen(open, details, action)`. `popupHost(context)` reads and writes the primitive's
controlled `open` and the `popupState(options)` keys (`mounted`, `transitionStatus`), so a press,
Escape, an outside press, the api and a controlled `open` run one open path. That path is
`createOpenSteps` (`popups/popup-steps`), with `closed`, `pending`, `opening`, `open` and `closing`
(the declared machine was deleted by BN-443, 2026-11-14).
The presets (`popups/popup-presets`: `dialogPreset` to `toastPreset`, `definePopupPreset`, which
throws in development on the combinations its header lists) carry the behavior fields and the
features they import (`popups/popup-features`: `dismissFeature` over `Dismiss`, `focusFeature` over
`FocusManager`, `scrollLockFeature`, `hoverFeature` over `HoverIntent` and the safe polygon,
`positionFeature` over the anchor middleware). Each preset's fields are spelled out in
`popups/popupRuntimePresets` (`dialogRuntimePreset` and its kin, not exported from the package):
a spread of another preset in a preset's argument makes the bundler keep every preset, and so
every feature, in a build that imports one (M13 page size). The component runtimes pass
`features: []` and do the features' work themselves, so they take those runtime presets, whose
`features` are the preset's in development (for `checkPopupBehavior`) and empty in production: a
built popup entry ships no feature object (BN-584). `createDialogRuntime` takes AlertDialog's
and Drawer's preset from its caller, so a Dialog entry ships Dialog's only. `popups/layers` is the layer stack, in a versioned
`globalThis` realm with one keydown listener per document; Escape closes the innermost layer. A
closed popup that was never opened is asleep (`preset.asleep`) and adds no listener.
`test/popups` covers it on a test primitive, in jsdom and, with `VITEST_ENV=chromium`, in Chromium.

## Listbox engine and primitive

`src/listbox-engine.ts` is `ListboxEngine` (BN-451), the listbox behavior that Listbox, Select,
Combobox and Menu share: one collection, either data (`items` with `virtualized`, navigated by
index) or registered parts in document order; real focus (plain arrows left to a roving group
unless `navigate`) or virtual focus (keys from the owner, Space left to it); one write,
`commit(value, reason, event)`. Select's list clears its highlight in the microtask after focus
leaves it (`leaveOnBlur: 'microtask'`), unless focus came back, as React commits it (BN-655). The document order of registered parts is sorted once and kept
until an item registers or unregisters or a MutationObserver on the items' common ancestor sees a
node added, removed or moved (a keyed list reorder), so a key compares no positions (BN-583). In real focus an item is focused through `enqueueFocus`, as
`useListNavigation` does, so a popup's initial focus still waiting for its frame is cancelled. The `listboxRoot(config)` behavior wires it to a primitive with
keyed `highlighted` and `selected` state, so a highlight move renders two items. `src/listbox.ts`
is `listboxPrimitive`, `listboxTags` and `listboxDocs` (BN-488) on `listboxRoot`, roving focus
and `fieldControl`, with `ListboxFieldLink` for its Field; `ListboxController` is an alias of
the engine for the renderers that still call the prop getters.

## Select primitive

`src/select.ts` has `selectPrimitive` and `selectTags` (BN-489) beside the Select controllers.
The runtime, `src/popups/selectRuntime.ts`, is Select on the popup layer with `selectPreset`: the
trigger that opens on press, the dismissal, the focus manager, the anchored or item-aligned
placement and the scroll arrows. Each scroll arrow has its own slot (`scrollUpArrow`,
`scrollDownArrow`, one definition with the direction as the default of the internal `direction`),
so each is its own part with its own exit. Highlight and typeahead are `listboxRoot` on the popup in
virtual focus; the runtime moves real focus to the highlighted item and commits the pressed one.
The item-aligned placement waits for the positioner's first pass (`AnchoredPosition`'s
`isPositioned`) and runs again when the trigger, the positioner, the list or the alignment
changes; a scroll of the list, or of the popup without one, grows an aligned popup. A Form focuses
the trigger (`SelectFieldLink`'s `control`). The runtime's `virtualizer` is the registry a
renderer's Virtualizer host shares; while a Virtualizer is active (`hostActive`) the list works on
`items` as data (`getSelectCollection`) and the item-aligned placement is off. A kept-mounted
positioner starts one pass per change of its subscription. `selectDocs` is the docs data
(`scripts/ui/docs/primitive.ts`). `selectIconGlyph` (`▼`) is what `Icon` renders without children of
its own, so every renderer puts it in the server markup.

## Menu and Context Menu primitives

`src/menu.ts` has `menuPrimitive`, `contextMenuPrimitive`, `menuTags` and `contextMenuTags`
(BN-491) beside the Menu controllers. The runtime, `src/popups/menuRuntime.ts`, is a Menu on the
popup layer with `menuPreset`, `submenuPreset` or `contextMenuPreset`: the triggers (click, hover,
the drag release, the arrows), the submenu trigger, the context-menu area, the dismissal, the
focus manager, the checkbox and radio items and the floating tree. The list is `listboxRoot` on
the popup with `select: false`: the engine moves real focus and runs the typeahead. A submenu's
renderer passes the parent's api as `renderer.parent`. The `filter` option makes the menu
filterable: the `input` slot keeps focus and the list runs `focus: 'virtual'` with
`allowEscape`; `FilterDropdownController` hides the items the query does not match, and the
`list`, `clear` and `empty` slots render beside it. The item slots (and the submenu trigger) are
`instant`, as upstream's items: a filtered item unmounts at once, and no item has enter or exit
styles of its own (BN-270, batch 59). A menu whose trigger is in a toolbar (or whose
renderer says so, `renderer.toolbar`, or whose parent menu is) stops a composite key's
propagation in its popup, as Popover's and Select's runtimes do (BN-622). Tests:
`test/primitive/menu.test.ts`.

The context-menu area is `createContextMenuRuntime` (`src/popups/contextMenu.ts`): the root's
context (refs and anchor), `contextMenuRuntimePreset` and the right-click and long-press trigger.
The area has `data-pressing` while a touch or pen press is pending. The menu ignores outside presses
while the press that opened it is down and for 500 ms after.
`contextMenuPrimitive` passes it to `createMenuRuntime(kernel, createContextMenuRuntime)`;
`menuPrimitive` passes nothing, so a Menu's build has none of it (BN-584, batch 76).

What a root runs follows its commits: the primitive's `client` sets `hydrated`, and open requests
run only from then until the root retires (`retire`/`revive`); a request is compared with the state
before the current task's changes (upstream's `getCommittedOpenState`). The popup closes on
Shift+Tab and returns focus to its anchor. A submenu subscribes to its parent's store once a part
binds (`subscribeToParentMenu`) and takes the parent's `disabled`. The popup and the `list` slot
take the internal `named` (an `aria-label` of the consumer's names the element instead of the
trigger), and the trigger's `aria-controls` names the `list` part when one holds the menu role.
In a filterable menu the input runs the list keys itself: the listbox's `ownKeys` leaves them to
it on the list's slot, so a consumer's `preventBaseUIHandler` on the input stops them, and
`leaveOnBlur: false` keeps the highlight while focus is in the input. The positioner passes
`shift` (cross axis and the layout viewport) for a root context menu. A positioner that binds
before the one it replaces unbinds keeps the floating tree node (`popupPositioner.ts`).
A filterable menu passes `lazyFlip: 'placement'` to `bindPositioner`: `AnchoredPosition` keeps the
placement Floating UI flipped to (side and alignment; `true` keeps the side) until the popup
unmounts, so filtering that resizes the popup does not flip it back (`useAnchorPositioning`'s
`lazyFlip`; test: `test/popups/anchoredPosition.test.ts`). The api's `ownerRole` is the role of the
portal's `aria-owns` owner (`group` in a parent menu or a menubar), `bindBackdrop` registers a
context menu's own backdrop with the browser-menu suppression, and `itemChildrenText(key, text)`
gives an item the query hides the text of its children, re-filtering it when they change.
A screen reader's press (a virtual `mousedown`) that opens a menu focuses its first item when the
positioner binds, in the open's own task, where the focus manager would a microtask later.
`portalOwner.ts` has `outsideGuardAttributes()`, a portal's outside focus guard's attributes.

`long-press.ts` has `LongPressController`, which only this package uses and `index.ts` does not export: one
action after a touch, a pen or, when `pointerTypes` names it, a mouse stays down for `delay` (500 ms).
Before that a move past `moveTolerance` (10 px), a scroll of an ancestor, a second pointer, Escape, a
`pointercancel`, a window that loses focus and a hidden page end the press, and `onPressEnd` gets the
`reason`, whether it was `held` and whether the pointer was released `inside` the element. The innermost
controller takes the press. The platform's own `contextmenu` is the long press when it comes first and
does nothing when it comes after, or after a move, a scroll, a second pointer or Escape ended the press;
after a `pointercancel` alone it is a new request. The `click` that follows a hold is swallowed, one
without a press (`detail` 0) is not. Both are matched by `pointerType`, up to 500 ms after the pointer
went up, so a keyboard or a mouse keeps its own. `trackPointerDown` with `ignoresContextMenu` tells
a press its content kept. The document has its listeners from the `pointerdown` on, a non-passive `touchmove`
among them that stops the scroll after a hold. `test/long-press.test.ts` and, with real touches in
Chromium, `test/long-press-browser.test.ts` cover it.

## Menubar primitive

`src/menubar.ts` is `menubarPrimitive`, `menubarTags` and `menubarDocs` (BN-492): one `root` slot
(`role="menubar"`, `data-has-submenu-open`) on a `rovingFocusRoot`, the tab stop and the arrow
keys over the menu triggers, which register through `rovingCompositeList` as a Toolbar's do. The
api holds the floating tree the menus join and the menubar's node, the live `context` the menus
read (`renderer.parent = { type: 'menubar', context }`, which picks `menubarPreset` in
`menuRuntime.ts`), `snapshot()` for a renderer that renders consumers again on a new value, and
`setRootId(id)`. A listbox engine (`select: false`) holds the triggers' highlight: it follows
focus, and a hovered trigger takes focus while a menu is open. The helpers in
`src/popups/menubar.ts` stay for the renderers not yet on the primitive.

## Navigation Menu primitive

`src/navigation-menu.ts` has `navigationMenuPrimitive` and `navigationMenuTags` (BN-493) and
re-exports the size helpers, which live in `src/navigation-menu-size.ts`. The runtime,
`src/popups/navigationMenuRuntime.ts`, is the popup layer with `navigationMenuPreset` and the value
as the open state: one framework-free trigger store per trigger (click, hover intent, the safe
polygon), the list's dismissal and hover popup on the active one, `createRovingFocus` for the list
and each content, a transition per content (the keyed `contentMounted`, `contentStarting`,
`contentEnding` and `contentFocused`), the size controller, and the focus guards around the active
trigger and the viewport. A nested menu's renderer passes the parent instance as `renderer.parent`
and the root's floating tree node as `renderer.nodeId`. The close holds the popup layer's unmount
until the renderer's `committed()` finds the closing render, as upstream's effect did. Tests:
`test/primitive/navigation-menu.test.ts`, with the asleep case (100 closed menus, no document
listener). The API for the other renderers is in `docs/design/log/as-built/493-core.md`.

- Tabs clears a panel's `starting` state in a frame after resolving its style (`flushStyles`), and a Menu trigger that an adapter seats in a composite (`keyboardEventRelay`) writes no `tabindex`: the composite's roving item props own it.

## Meter Group and Progress Group

`range-group` builds both (BN-528): `defineRangeGroup(name, progress, defaults)` returns the group
primitive, the item primitive and the two value-text helpers; `meter-group` and `progress-group`
export them as `meterGroupPrimitive`, `meterGroupItemPrimitive`, `meterGroupTags`,
`meterGroupItemTags`, `getMeterGroupValueChildren`, `getMeterGroupItemValueChildren` and
`meterGroupDocs` (and the `progressGroup` names). The group's slots are `root` (`group`, named by
the Label once one is bound), `label`, `value` (the total), `track` and `indicator` (its `index`
prop: the segment's style and variables, `data-index`, `data-empty`). Each Item is an item
instance linked to the group by its internal `root` option, a `meter` or `progressbar` from `0` to
`max` with its `label` and `value` slots, formatted in `en-US` until the client hydrates. Every
group part writes `data-overflow`, and ProgressGroup's the status attributes. The layout of a
`value` array is kept while the array lives. In development, a mounted Item registers its index and
the group checks the indices against `value` in a microtask after a change; an Indicator checks
its own `index`.

## Wheel Picker

`wheel-picker` exports `wheelPickerPrimitive` (Root, ColumnLabel, Indicator) and
`wheelPickerColumnPrimitive` (Column, Item, HiddenInput), `wheelPickerTags`, `wheelPickerColumnTags`,
`wheelPickerDocs` and `wheelPickerTree`. A renderer gives each Column its root's instance in the internal
`root` option, renders an Item with its `value` (one of `items`) and an internal `key` for each of
`items`, and the hidden input after the Column. A Column is a native scroll-snap container: a scroll or a
mouse drag changes the value once, when it has settled; a key, a typed match and a press change it at once
and the column scrolls after. `api.settle()`, a press outside and the form's `submit` settle a moving
column synchronously; the position is then held against the frames of the scroll it cut short. The hidden
input holds what a controlled owner renders, never what it was asked. Without a value the first enabled item
becomes the value of the instance, with no change event. `WheelPicker.ColumnLabel` names a Column once both
are bound, so server HTML has no `aria-labelledby` but the app's own.
`wheelPickerPrehydrationScript` is the script of `renderBeforeHydration`, rendered right after the Column.

`watchScrollSettled` tells it when a scroll has ended. `scroll-drag`, shared with Carousel, has `ScrollDrag`,
the mouse drag of a snapping scroller with its release velocity, and `prefersReducedMotion`. Tests:
`test/primitive/wheel-picker.test.ts` and `test/wheel-picker-layout.test.ts` (in a browser).
