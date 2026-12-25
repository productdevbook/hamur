# @hamur/ui-core

The framework-agnostic logic of hamur: props, state attributes, stores and state machines
of every component, with no DOM access at import time. The adapters (`@hamur/ui-react`,
`/vue`, `/svelte`, `/angular`) build their parts on it; it is not meant to be used on its own.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

## Install

```sh
npm install @hamur/ui-core
```

Apps do not import it directly: it comes with `@hamur/ui-react`, `@hamur/ui-vue`, `@hamur/ui-svelte`, `@hamur/ui-angular`, `@hamur/ui-solid` and `@hamur/ui-web`.

## Props

`mergeProps` merges framework-neutral props (React-style names): the rightmost value wins, handlers
chain right to left, `className` and `style` combine. `getButtonProps` and `getStateAttributes` run
for every item of a popup, so they build their result in one object without intermediate copies;
`test/props.test.ts` pins what they return (keys, order, values and what the handlers do).

## Build

`bun run build` writes `dist/`: ESM and `.d.ts`, one file per source module (tsdown, unbundled),
and a publishable `package.json` whose `exports` are `.` and `./<module>` (for example
`@hamur/ui-core/switch`). `sideEffects` is `false`. `dist/` is what gets published; `bun pm pack`
packs it for `scripts/ui/pack-check.ts`.

## Controlled state

`createControllableState(host, { controlled, default, name, state })` is upstream's
`useControlled` (`@hamur/ui-utils/useControlled`) without a framework: `value` is the prop while
controlled and the internal value otherwise, `set` writes the internal value (nothing while
controlled), and in development it warns with upstream's text when the prop switches between
defined and `undefined` or an uncontrolled default changes. The mode and the default are taken the
first time the state is used. The framework comes in through a `ReactiveHost` (`untrack`,
`onCleanup`, `schedule` and `cell`) that each adapter implements once in its internals;
`test/controllable-state.test.ts` runs it on a fake host. `warnControlledSwitch(name, state,
wasControlled)` logs the same switch warning once, for a prop a primitive's slot holds outside a
controllable state (Transfer List's Filter `value`).

`action.ts` holds async actions (decision 210, BN-416, `docs/design/log/async-actions.md`):
`createActionRunner` keeps a key's pending state, the value it shows while pending and the last
failure, orders the runs (`queue`, `replace`, `block`), rolls back on a rejection and calls
`onActionError` or `reportError`. `opt.action(descriptor)` makes a controlled key run the option
`<key>ChangeAction` after `on<Key>Change` (`actionKey`), with the state keys `pending` and
`actionError`; the runner ships only with a primitive that declares one (Switch).
`setActionScope(fn)` gives the scope every action call runs in (React's Switch sets
`startTransition`). When an action returns a lazy thenable, the runner consumes it once and
shares its outcome with the scope. `test/primitive/action.test.ts` runs it on Switch.

## The primitive kernel

`src/primitive/` is the kernel of 01 · The primitive (BN-433). Switch is the first component on it
(`switchPrimitive` in `src/switch.ts`, BN-440; `src/switch/primitive.ts` gives `scripts/ui/gen-parts.ts`
its `primitive` and `tags`); Popover is the second (`popoverPrimitive` in dom's `src/popover.ts`,
BN-442); Separator the first of wave 1 (`separatorPrimitive` and `separatorTags` in
`src/separator.ts`, `src/separator/primitive.ts` for the generator, BN-465). Button the second (`buttonPrimitive` and `buttonTags` in `src/button.ts`,
`src/button/primitive.ts`, BN-466), over the `pressable` behavior (`src/primitive/pressable.ts`:
the button attributes, the disabled press and the focusable disabled keys, for any pressable part,
and in development a `bind` that logs once per mount when the element does not match `nativeButton`,
through `warnOnButtonMismatch` in `src/primitive/button-mismatch.ts`, which dom re-exports). Input
the third (`inputPrimitive` and `inputTags` in `src/input.ts`, `src/input/primitive.ts`, BN-467): a
native `<input>` that is its Field's control through `fieldControl({ nativeValue: 'value' })`; its
`value` attribute is the controlled value, else `defaultValue`, so the element keeps its own value
while uncontrolled. Toggle the fourth (`togglePrimitive` and `toggleTags` in `src/toggle.ts`,
`src/toggle/primitive.ts`, BN-468): `pressable` with `composite` (no tab stop of its own, Space on
key down) and the `toggleParent` capability, whose `parent` state key the renderer writes from
the ToggleGroup and composite root with `setParent`; a press runs `onPressedChange`, then the
group's change through `ChangeInit.beforeWrite` with the same details, then the write.
Avatar the fifth, in dom (`avatarPrimitive`, BN-469): its runtime keeps the image's status, reads
each part's props from `PartHandle.props`, the props of the part's last evaluation (defaults
filled, read without tracking).
Progress and Meter the sixth and seventh (`progressPrimitive` and `progressTags` in
`src/progress.ts`, `meterPrimitive` and `meterTags` in `src/meter.ts`, `src/progress/primitive.ts`
and `src/meter/primitive.ts`, BN-470): five slots each (`root`, `track`, `indicator`, `value`,
`label`), the options `value`, `min`, `max`, `format`, `locale` and `getAriaValueText`, and the
state keys `hydrated` (the `client` stage: `en-US` until hydration, `getRangeLocale` in
`src/range.ts`) and `labels` (the Labels bound through `api.label()`, which the root's
`aria-labelledby` waits for). Progress's parts carry its status (`data-progressing`,
`data-complete`, `data-indeterminate`, state `{ status }`). The Value's text is
`getProgressValueChildren` / `getMeterValueChildren` with the locale the renderer's part formats
with; the indicator's `style` attribute is `getRangeIndicatorStyleText`.
DirectionProvider and CSPProvider the ninth and tenth (`directionProviderPrimitive` and
`directionProviderTags` in `src/direction.ts`, `cspProviderPrimitive` and `cspProviderTags` in
`src/csp.ts`, `src/direction-provider/primitive.ts` and `src/csp-provider/primitive.ts`, BN-472):
options and no slot (`tags` is `{}`), so a renderer's Root renders its children alone and the
readers below it (`useDirection`, the nonce of an inline `<style>` or `<script>`) read
`view(tracker).options` of the nearest instance, the descriptors' defaults without one.
`defineOptions` and `opt.*` are the option descriptors, and
`OptionsOf` makes the options type from them. `definePrimitive` takes the options, `uses`, `state`,
`api`, `slots`, `asleep`, `client` and `agent`. `keyed`, `names` and `ref` mark a keyed state key,
the escape of a static attribute map and a slot-to-slot id reference; `ref(target, key, when)`
leaves the attribute out while `when(state, options, props)` is false. `createInstance(primitive,
{ host, options, scope })` makes an instance: `update`, `part(slot, key)`, `view(tracker)`,
`watch`, `batch`, `own`, `hydrated`, `wake`, `whenAwake`, `as('agent')`, `keep` and `destroy`.
A renderer reports each root commit with `commit()` (decision 186: a pass of the root on the DOM
with its parts bound, in the same task); the api's `context.onCommit(fn)` hooks run then, in one
`batch`, in the browser on an awake instance, and `committed` says whether one has come.
`version` changes with every write to the instance's state and options (a field, an option, a
controlled key's internal value), so a value derived from an untracked read can be kept until it
changes (BN-270: the Combobox runtime's options object).
A keyed part's key is held while a renderer binds it (`PartHandle.retain()`, which dom's
`bindPart` calls); a microtask after the last hold is released, the instance forgets the key: its
parts, and the keyed state cells and unregistered ids made for it that no watch reads. A part a
renderer still keeps goes back in its slot's map when it is evaluated again.
`samePart(a, b)` tells whether two results of a part's `evaluate` render the same (presence, and
each attribute and state value).
`definePrimitive` puts `data-slot` first in every slot's static `attrs` (decision 90, BN-544): the
primitive's `name` in kebab case for the `root` slot and for a slot named like the primitive
(Toast's `toast`), `<name>-<slot in kebab case>` for the others, so `extend` gives the name it is
passed (the base's by default). A behavior or a slot that writes `data-slot` throws in development;
the author's value wins in the renderers, and no library code selects by it. `slotMark(primitive,
slot)` gives a slot's `data-slot` as props, for an element a renderer writes by hand (Angular's
Field.Control).
`watchInstances` (in `env.ts`'s versioned `globalThis` realm) sees kept instances, their changes
and their `destroy()`. `hiddenInput` and `fieldControl` (`capabilities.ts`) are the first renderer
capabilities: `hiddenInput` adds the `input` slot (and `uncheckedInput`) with its handlers, which
the renderer renders after the control; `fieldControl` adds the Field's `field` state key, its data
attributes, `setField`, and the `fieldLabel` and `fieldDescription` reference targets the renderer
registers from its Field. With `nativeValue` (a key), the slot is a native text control: its `bind`
records the element as `inputElement` and `controlElement`, `changeValue(value, event)` runs
`on<Key>Change` and returns whether the change was not canceled, and the capability's `value`
(`(state, options)`) is what the Field registers. `setField(field, scope)` also keeps the Field
itself, which `fieldScope()` returns, for a control whose parts own its focus (`focusParts`,
Slider's thumbs); `idOnRoot` keeps the `id` option the root's own, and `filled: false` leaves the
filled state alone (BN-477).

The kernel's reactivity is its own push-pull graph (`graph.ts`), the one arm BN-443 kept
(2026-11-14); a renderer passes no cells of its framework. The tests (`test/primitive`) load a
fresh kernel (`test/primitive/kernel.ts`) on a test host that counts renders, notifications and
subscriptions: `bunx vitest run --project @hamur/ui-core primitive`, with `--typecheck` for
the type tests (`test/primitive/options.test-d.ts`, through the new `tsconfig.json`). Every
development message starts with `DEV_PREFIX` (`dev.ts`) and sits behind
`process.env.NODE_ENV !== 'production'`; the size stage of `scripts/ui/perf/index.ts` exits 1 when a
production entry contains it. The `runtime` stage's highlight benchmark builds the kernel once
(`scripts/ui/perf/highlight.ts`).

A primitive ships only the helpers it calls: `keyed()`, `ref()` and `names()` carry their code
(`keyed.ts`, `refs.ts` with the id registry, `names.ts`), `opt` is a namespace of its builders
(`opt.ts`), and a descriptor built with `controlled: true` carries the controlled key
(`controlled.ts`). A descriptor holds no attribute parser of its own kind: `parseAttribute`
(`options.ts`) reads a custom element's attribute by kind (a descriptor's own `parse` first), so
only the web renderer bundles it. `REASONS` (`events.ts`) is the namespace of `reasons.ts`' constants,
not an object: a bundle keeps only the reasons its code names. The controllable state's
development warnings register no cleanup in production (BN-584). `bun scripts/ui/perf/index.ts floor` prints the floor, with a
`kernel + bindPart` row (`scripts/ui/perf/floor/kernel.ts`).

An instance pays at mount only for what its first evaluation reads (BN-581): views share
prototypes per primitive, part handles are `Part` objects, and a state key's cell, a part's
presence counter and the held registrations are made on first use.
`bun scripts/ui/perf/profile.ts` prints the kernel's CPU time, allocations and heap objects per
Switch for mounting 1000 Switches in each framework.

A primitive module may export `<camel id>Samples` beside `<camel id>Docs` (BN-625): the values the
server HTML state space renders for its `string`, `number` and `value` options, by prop (a
controlled key's `x` and `default<X>` each over their own list; `undefined` is the prop not
given). No renderer reads it, so a bundle that does not import it drops it;
`scripts/ui/ssr-html/ssr-html-derive.ts` reads it and refuses a sample of a prop that is no such option.

It may also export `<camel id>Tree` (BN-626), a `PartTree` (`src/primitive/tree.ts`): the part
that holds each part, the props a part always takes, the part the state's props go to (`options`),
the props read from the state (`bind`: a name, a value while a condition holds, or a value made
from a name's, `{ from, as, with, list }`), the props given a function that does nothing
(`handlers`, always or while a condition holds), a node shown only while a condition holds
(`when`: `name`, `!name`, `name?` given, `name[]` an array, `name=text`, or a list of them, with
`keep` for the child that stays in its place, `a|b` for either), a node repeated (`repeat`, or
`each` once per entry of a list the state gives, or a list the enclosing function's argument holds,
named by `as`) and the text it holds. A part's children can be one
function of named arguments (`fn`, the arguments `$item`, `$entry` and their fields read by `bind`,
conditions and `{ read }` texts), a prop can be a function that returns a template (`calls`, or the
entry of a `map` its argument names) or an element (`render`), a bind can fall back to a default or
turn names into files, and `scope` reads the plain part names below a node from another component
(a picker's Calendar). No renderer
reads it either. The neutral test layer builds an id's server HTML from it
(`tests/ui/src/ssr-html/tree.ts`), and `ssr-html-derive.ts` makes the names it reads
that no option gives switches of the state space.

## Agent bridge

`src/agent/` (BN-455) is the bridge's logic over the instance registry, with no DOM read:
`createBridge({ reader, allow, timeout })` gives `snapshot()`, `query({ text, within, kind })` and
`act({ steps })`; the page's facts (visibility, the `data-agent-*` marks, accessible names, document
order, a press) come from the `PageReader` dom's `createPageReader` implements. Actions come only
from a primitive's `agent.actions`: a controlled key is `set<Key>` (the api's `~change`, run on
`instance.as('agent')`), an api member keeps its name, and `actionSpecs` writes each one's argument
schema from the descriptors (`descriptorSchema`: a `value` gives its own `schema`), which
`checkSchema` checks before any call. `agentTools(primitives)` gives the three tools' input schemas.
Each entry's `parts` (BN-545) lists its rendered parts with a role or an ARIA state, `{ slot, role,
aria }`, evaluated from the slots' `attrs` through the kernel (`aria` keys without `aria-`; id
references, `aria-label` and `aria-description` left out; a part with `aria-hidden="true"` left
out; values redacted inside `data-agent-secret`). `actFor(agent)` runs `act` with a caller's
`allow` after the agent's own and a `signal` that cancels a waiting step, for dom's
`registerTools`.
While a step runs, `realm.source` is `'agent'`, so a change that does not go through the agent's
context carries the source too. Nothing a component imports reaches `src/agent/`; it is reached
through `@hamur/ui-core/agent/index` and dom's `createAgent`.

## Defaults

The `spec/<id>.ts` modules (`COMBOBOX_DEFAULTS` and the others, BN-295 to BN-297) are gone (BN-453):
a component's defaults are its option descriptors' `default`s, in core or dom, where the renderers
and `bun scripts/ui/docs/gen.ts` read them. A component that is not a primitive keeps its default as a
literal in each package, and the docs check compares that literal with the documented one.
`packages/ui-dom/test/defaults.test.ts` holds the values the spec tests held. A section below that
names `spec/<id>.ts` tells where a component's defaults were before BN-453.

## Pagination

`pagination.ts` holds the decisions of Pagination, a component upstream does not have:
`getPaginationRange` (the page range with keyed entries, a fixed slot count of
`2 * boundaryCount + 2 * siblingCount + 3` by default, a one-page gap shown as the page, and a range
that ends at the current page while the total is unknown), `clampPaginationPage`,
`getPaginationControlState` (the bounds of First, Previous, Next and Last),
`getPaginationPageCount`, `getPaginationItemRange`, `getPaginationPageAfterPageSizeChange`, the
labels with `{page}`-style substitution, and `getPaginationModel`, which the adapters build once per
render. The reasons `previous-press`, `next-press`, `first-press`, `last-press` and
`page-size-change` are in `REASONS`.
`test/pagination.test.ts` checks the range on every page of 0 to 12 pages with both counts 0 to 2.

## Rating

`rating.ts` holds the decisions of Rating and RatingDisplay, components upstream does not have:
`getRatingStep` (the nearest `1 / n` step, n from 1 to 10), `getRatingScale` and
`normalizeRatingValue` (rounding to the grid, ties up, clamped to `min`..`max`, counted in units of
the step so 0.1 steps add up exactly), `getRatingCheckedItem` (`ceil(value)`), `getRatingItemFill`
(`full`, `partial` with its fraction, `empty`, for any value), `getRatingValueAtFraction` and
`getRatingPressValue` (the pointer position in a star), `getRatingKeyDownValue` (the arrows by
orientation and direction, Home, End, digits, `loopFocus`, disabled stars and `min` skipped),
`getRatingSelectValue` (Space), the labels with `{value}` and `{max}` formatted with the locale,
`getRatingModel` with `getRatingItemState`, and `getRatingDisplayModel`. Its reasons
(`item-press`, `keyboard`, `clear-press`, `pointer`, `none`) were in `REASONS` already.
`test/rating.test.ts` checks every grid value and `null` for `max` 1 to
10 and every allowed step.

## File Upload

`file-upload.ts` holds the decisions of FileUpload, a component upstream does not have:
`parseFileUploadAccept` and `isFileAccepted` (HTML's `accept` tokens: MIME types without
parameters, any `type/*`, extensions, case-insensitive; an empty type matches extensions only),
`getFileKey` (name, size, type, `lastModified` and the relative path, `setFileUploadPath` for files
of a dropped folder) and `getFileUploadId`, `getFileUploadFileErrors` and `resolveFileUploadAdd`
(duplicate, type, size, then `validate`'s `custom` errors, then the room: one passing file replaces
without `multiple`, files append until `maxFiles` with it, the rest `too-many-files`),
`getFileUploadCandidates` (the files `validate` is asked about), `getFileUploadDragVerdict` (from
kinds and types only), `formatFileSize` (decimal units through `Intl.NumberFormat`), the labels with
`{name}`, `{count}`, `{reason}`, `{maxSize}`, `{minSize}` and `{maxFiles}`,
`getFileUploadAnnouncement`, `isFileUploadDirty`, `isFileUploadFilled`, and `getFileUploadModel`
with `getFileUploadItemState`. The reasons `drop` and `item-remove-press` are new in `REASONS`.
`test/file-upload.test.ts` checks the room for
`maxFiles` 0 to 3 with 0 to 4 files held and 0 to 4 incoming.

## Color Picker

`color.ts` is the color value model of ColorPicker, ColorSwatch and ColorSwatchPicker, components
upstream does not have, written from the CSS Color 4 formulas with no dependency: `parseColor`
(hex 3, 4, 6 and 8, `rgb()`/`rgba()` and `hsl()`/`hsla()` modern and legacy, `hwb()`, `lab()`,
`lch()`, `oklab()`, `oklch()`, `color()` with the ten predefined spaces, the 148 named colors and
`transparent`, `none`, angle units; ASCII case-insensitive; `null` otherwise), `convertColor`
(through xyz-d65, the RGB matrices derived from their primaries), `formatColor` in the ten formats
of `COLOR_FORMATS` (hex bytes rounded half up), `areColorsEqual` within a format's precision,
`mapColorToGamut` (CSS Color 4 §13.2) and `reduceChromaToGamut` (constant hue) into `srgb` or
`display-p3`, the working color (`toWorkingColor`, `reconcileWorkingColor`: the echo rule and the
hue, saturation and chroma a gray or black would lose), the channels (`getColorChannelRange`,
`getColorChannelValue`, `setColorChannelValue`), `getColorDescription` (names in Oklch from the
words of `DEFAULT_COLOR_NAME_LABELS`), and the gradients of the Area, the channel sliders and the
Wheel. `colorPicker.ts` holds the labels (`DEFAULT_COLOR_PICKER_LABELS`, `getColorPickerLabels`),
`getColorPickerModel`, the Area's state, keys, pointer values and value texts, the channel sliders'
and the Wheel's, the Input and eyedropper commits and `createColorPickerChangeDetails` (`color`,
`channel`). `colorSwatch.ts` holds `getColorSwatchModel`; `colorSwatchPicker.ts` the checked item
by parsed equality, the tab stop and the arrow keys. The new reason `eye-dropper` is in `REASONS`.
`test/color.test.ts` checks the parsing tables, every format pair,
CSS Color 4's conversions, the powerless hues, 100 echoes, gamut mapping and the names of a fixed
set of colors.

## Tree and Tree Select

`tree.ts` holds the decisions of Tree, a component upstream does not have: the model
(`createTreeModel` from registrations, `createTreeModelFromItems` from `items` and
`getItemChildren`, with `null` children for a parent not loaded), the visible rows
(`getTreeModelRows`, `getTreeRows`), the tab stop (`getTreeTabStop`: the focused item, the `active`
one, the first selected visible one, the nearest visible ancestor of the selection, the first enabled
item) and the stop after a removal (`getTreeRemovalTarget`), the keys (`getTreeKeyMove` with
orientation and direction, `getTreeKeyTarget`, `getTreeSiblingsToExpand`), the cascade
(`normalizeTreeCascadeValue`, `getTreeCheckedStates`, `toggleTreeChecked`, `projectTreeCascadeValue`
to `'all'`, `'parents'` or `'leaves'`, `getTreeCascadeChanges`), the filter (`filterTreeModel`,
`filterTreeItems`: matches, their ancestors shown and revealed), the moves (`getTreeMoveValidity`,
`getTreeDropPosition`, `getTreeKeyboardDrop`), the labels and `getTreeAnnouncement`, and the ARIA
and state of the root and the items. `tree-select.ts` adds the trigger's ARIA, the value text and
`getTreeSelectFilter`. `TREE_DEFAULTS` and `TREE_SELECT_DEFAULTS` are in
`spec/tree.ts` and `spec/tree-select.ts`. `test/tree.test.ts` checks the rows, the tab stop, the
keys, the cascade forms and their round trips, the filter and the moves.

## Cascader

`cascader.ts` holds the decisions of Cascader, a component upstream does not have
(`docs/design/log/cascader.md`), on Tree's model: the open path (`getCascaderOpenPath`, the
highlighted item and its ancestors) and the columns it shows (`getCascaderColumns`, or one results
column while searching), the keys (`getCascaderKeyAction`, Right and Left swapped in RTL), which
items are selectable (`isCascaderItemSelectable`), the path and value texts (`getCascaderPath`,
`getCascaderPathText`, `getCascaderDisplayValues`, `getCascaderValueText`), the search
(`isCascaderFiltering`, `getCascaderResults`), the highlight on open
(`getCascaderInitialHighlight`), the labels and `getCascaderAnnouncement`, and the safe triangle
(`isCascaderPointerHeadingTo`). Under `cascade` it calls Tree's cascade functions with
`{ countDisabled: true }`: a parent whose disabled child is unchecked is never checked.
`CASCADER_DEFAULTS` is in `spec/cascader.ts`.

## Signature Pad

`signature-pad.ts` holds the decisions of Signature Pad, a component upstream does not have
(`docs/design/log/signature-pad.md`, decision 53): the strokes (`SignaturePadValue`), the
`SignatureStrokeBuilder` (coordinates rounded to 0.01, a sample within 1 CSS pixel of the last kept
point dropped, a pen's pressure kept, a pressure simulated from the smoothed speed otherwise), the
outline of a stroke (`getSignatureStrokePath`: quadratic curves through the midpoints of the
samples, round ends, a circle for one point, the width from `minStrokeWidth` at pressure 0 to
`maxStrokeWidth` at 1), `getSignatureBounds`, `isSignatureEmpty`, `signatureToSVG` and the layout
dom's raster exports share (`getSignatureExportLayout`), the `svg` and `json` form values,
`SignatureHistory`, the keys (`getSignaturePadKeyAction`), the labels, the state text, the ARIA of
the Control and the buttons, and the change details with the reasons `draw`, `undo-press` and
`redo-press`. `SIGNATURE_PAD_DEFAULTS` is in `spec/signature-pad.ts`.

## Focus Trap

`focus-trap.ts` holds the decisions of Focus Trap, a component upstream does not have
(`docs/design/log/focus-trap.md`, decision 54): the state (`getFocusTrapState`: `active`, `modal`),
its attributes (`focusTrapStateAttributes`: `data-active` only), the change details with the reason
`escape-key` (`createFocusTrapChangeDetails`), and the Escape test (`isFocusTrapEscapeKey`: not
default-prevented, not composing). `FOCUS_TRAP_DEFAULTS` is in `spec/focus-trap.ts`.

## Meter Group and Progress Group

`range-group.ts` holds what MeterGroup and ProgressGroup share, two components upstream does not
have (`docs/design/log/meter-group.md`, decision 55): the counted amount of an entry
(`getRangeGroupAmount`: anything but a finite, non-negative number is `0`), the layout
(`getRangeGroupLayout`: unrounded starts and sizes from the running sum, scaled to the total past
`max`, `overflow`, `empty`), the root's `group` props, the segment style with its two variables
(`getRangeGroupIndicatorStyle`), the unclamped total text (`getRangeGroupTotal`), the state
attributes (`rangeGroupStateAttributesMapping`: `data-index`) and the development warnings
(`getRangeGroupWarnings`, `getRangeGroupIndexWarning`). `meter-group.ts` and `progress-group.ts`
read one item as Meter and Progress do (`getMeterValues` / `getMeterRootProps`,
`getProgressValues` / `getProgressRootProps`, from `0` to `max`, the index handed to
`getAriaValueText`), and `getProgressGroupStatus` gives the group's one status. Meter and Progress
are unchanged. The defaults are in `spec/meter-group.ts` and `spec/progress-group.ts`.

## Angle Slider

`angle-slider.ts` holds AngleSlider, a component upstream does not have
(`docs/design/log/angle-slider.md`, decision 56): one value in degrees in `[0, 360)`, 0 at the top
and clockwise. `normalizeAngle` (modulo 360, non-finite is `0`), `getAnglePositions` (`count` and
`last`, the input's `max`), `snapAngle` (the nearest position along the circle, the gap from the
last position to 360 counted as a gap to `0`, a tie clockwise), `getAngleSliderKeyDownValue`
(Slider's key set, wrapping, `round(largeStep / step)` positions for Shift and the Page keys),
`getAngleSliderValueAtPointer` (the Wheel's `getColorWheelValueAtPointer` less the thumb's angular
offset, Shift snapping to `largeStep`, `null` at the exact centre), the text
(`formatAngleSliderValue`, `getAngleSliderValueText` with the long unit,
`getAngleSliderAriaValueText` for the `getAriaValueText` / `aria-valuetext` / default order), the
markers (`getAngleSliderMarkerState`), the inline styles (`getAngleSliderRootStyle`,
`getAngleSliderIndicatorStyle`, `getAngleSliderThumbStyle`, `getAngleSliderMarkerStyle`), the
attributes (`angleSliderStateAttributesMapping`) and the development warning's text
(`ANGLE_SLIDER_LABEL_WARNING`). Slider and the Wheel are unchanged. The defaults are in
`spec/angle-slider.ts`.

## Clipboard

`clipboard.ts` holds Clipboard, a component upstream does not have
(`docs/design/log/clipboard.md`, decision 57): the types (`ClipboardStatus`, `ClipboardFailure`,
`ClipboardValue`, `ClipboardLabels`, `ClipboardStatusChangeEventDetails`), `getClipboardLabels`
(Tag List's merge over `DEFAULT_CLIPBOARD_LABELS`), `getClipboardFailure` (`not-allowed` for a
`NotAllowedError`, else `write-error`), `getClipboardTimeoutDelay` (`0` for `0` or less, `null`
for `Infinity` or over `TIMER_MAX_DELAY`, 2147483647, shared with Timer), `getClipboardAnnouncement`, `getClipboardInputValue`, the
Trigger's name (`isClipboardTriggerNamed`, `getClipboardTriggerLabelling`) and
`clipboardStateAttributesMapping`. `REASONS.inputCopy` is the copy from the Input. The defaults
are in `spec/clipboard.ts`.

## Timer

`timer.ts` holds Timer, a component upstream does not have (`docs/design/log/timer.md`,
decision 59). It never reads the clock: `now` is an argument. The types (`TimerValue`,
`TimerTime`, `TimerLabels`, `TimerRootActions`, `TimerState`); the run (`getTimerElapsed`,
`getTimerRawMs`, `isTimerEnded`, `quantizeTimerMs`, `getTimerShownMs`, `guardTimerMs`,
`getTimerStatus`); the actions (`isTimerActionAvailable`, `getTimerToggleAction`,
`applyTimerAction`); the units (`getTimerSmallestUnit`, `getTimerFractionDigits`,
`getTimerUnits`, `getTimerShownUnits`); the texts over `Intl.NumberFormat`, `Intl.ListFormat` and
`Intl.DateTimeFormat`, never `Intl.DurationFormat` (`formatTimerDigital`, `formatTimerLong`,
`getTimerSpokenText`, `formatTimerSegment`, `formatTimerUnitLabel`, `getTimerSeparator`,
`toTimerDurationString`), cached per resolved locale with an `en-US` fallback
(`resolveTimerLocale` reads the runtime locale from `Intl.NumberFormat` when none is given); the
delays (`getTimerNextChangeDelay`, `getTimerCompletionDelay`, `getTimerOverdue`,
`TIMER_MAX_DELAY`); the milestones (`getCrossedTimerMilestone`,
`getTimerMilestoneAnnouncement`); `getTimerProgress`, `getTimerTriggerName`,
`isTimerTriggerNamed`, `getTimerLabels` and `timerStateAttributesMapping`. The defaults are in
`spec/timer.ts`.

## Duration

`duration.ts` is the text of a length of time, shared by Timer, Media Player and Duration Field. The
converters of an ISO 8601 duration of days, hours, minutes and seconds are
`durationToMilliseconds(value)` (any balance; `null` for weeks, months, years, a sign or anything
else) and `durationFromMilliseconds(ms, largestUnit = 'hours')` (`PT48H`, or `P2D` with `'days'`;
`null` for a negative or non-finite number, or past `Number.MAX_SAFE_INTEGER`, which neither reads
nor writes). `balanceDuration` splits milliseconds over the units,
`formatDurationLong` says them ("1 hour, 30 minutes") and `formatDurationUnit`,
`getDurationUnitParts`, `getDurationSeparator` and `getDurationDecimalSeparator` give the words and
separators of a locale. `test/duration.test.ts` covers it.

## Duration Field

`duration-field.ts` is Duration Field as a kind of the segment engine in `dateField.ts`:
`resolveDurationFieldConfig` makes a `FieldConfig` whose `rules` (`FieldRules`) replace the value
string, the limits, the layout, the paste and the texts of a date or a time, so the date fields do
not load them. The segments go from `largestUnit` down to `granularity`; the first ends at `max`, or
`DURATION_FIELD_TOP_MAX`, and stops there, while the others wrap without carry. A typed number past
`max` is kept for the range check to report (`typingMax`), and `step` is `null` when no segment can
move by it. An empty segment
counts as 0 once another is filled (`fillFieldParts` writes the zeros when focus leaves the field),
and numbers finer than the segments stay in the value until an edit (`dropHiddenParts`). A literal is
the unit's word for the current number, or for a number the locale writes in digits when the
current one has none, so the segments never change place. `test/duration-field.test.ts` covers it.

## Floating Panel

`floating-panel.ts` holds Floating Panel, a component upstream does not have
(`docs/design/log/floating-panel.md`, decision 60). It never reads the DOM: the boundary's box
and the measured box are arguments. The types (`FloatingPanelStage`, `FloatingPanelPosition`,
`FloatingPanelSize`, `FloatingPanelLabels`, the reasons); the values and limits
(`sanitizeFloatingPanelPosition`, `sanitizeFloatingPanelSize`, `getFloatingPanelLimits`,
`clampFloatingPanelSize`, `clampFloatingPanelPosition`, `getFloatingPanelCentredPosition`); the
rendered rect of each stage (`getFloatingPanelLayout`); the steps (`resizeFloatingPanel` with the
opposite side anchored, `resizeFloatingPanelByKey` from the top-left, `getFloatingPanelKeyAction`);
the stages (`getNextFloatingPanelStage`, `getFloatingPanelAbilities`); the parts
(`getFloatingPanelPopupStyle`, `getFloatingPanelPopupAttributes`, `getFloatingPanelPopupTabIndex`,
`getFloatingPanelDragHandleProps`, `getFloatingPanelResizeHandleProps`,
`getFloatingPanelBodyProps`, `getFloatingPanelToggleProps`,
`floatingPanelBodyStateAttributesMapping`); `getFloatingPanelLabels` and
`FLOATING_PANEL_BOUNDARY_ERROR`. `REASONS.maximizePress` and `REASONS.minimizePress` are the
toggles'. The defaults are in `spec/floating-panel.ts`.

## Marquee

`marquee.ts` holds Marquee, a component upstream does not have (`docs/design/log/marquee.md`,
decision 61). It never reads the DOM or the clock. The types (`MarqueeOrientation`,
`MarqueeLabels`, `MarqueeState`, `MarqueeRootActions`, `MarqueePlaybackState`); the copies
(`getMarqueeCopyCount` with `MARQUEE_MAX_COPIES`, `isMarqueeOverflowing`,
`isMarqueeViewportSizedByContent`); the timing (`getMarqueeDuration`, `getMarqueeTranslate`,
`getMarqueeIterationCount`, `getMarqueeTotalDuration`, `resolveMarqueeSpeed`,
`resolveMarqueeLoopCount` and their validity checks); the playback reducer
(`reduceMarqueePlayback`, `getMarqueeMotionStatus`); the seeks (`getMarqueeTimeAfterDuration`,
`getMarqueeTimeAfterReverse`, `getMarqueeRevealTime`); the PlayControl's name
(`getMarqueePlayControlName`, `isMarqueePlayControlNamed`), `getMarqueeLabels`,
`createMarqueePlayingChangeDetails` (not cancelable with `complete`),
`marqueeStateAttributesMapping` and the keyframes `MARQUEE_CSS`. `REASONS.reducedMotion` is new.
The defaults are in `spec/marquee.ts`.

## Scheduler

`scheduler.ts` holds Scheduler, a component upstream does not have (`docs/design/log/scheduler.md`,
decision 63). It never reads the DOM or the clock; every value is a floating wall-clock string
(`DateString`, `DateTimeString`, `TimeString`, `'24:00'` the end of a day) and the arithmetic is
date.ts's, never `Date`. The types (`SchedulerView`, `SchedulerEvent`, `SchedulerRange`,
`SchedulerEventChange`, `SchedulerSegment`, `SchedulerSegmentLayout`, `SchedulerGridData`,
`SchedulerAgendaData`, `SchedulerActions`, `SchedulerLabels`, the states and reasons); the minutes
(`parseSchedulerTime`, `toSchedulerMinutes`, `fromSchedulerMinutes`, `addMinutes`,
`snapSchedulerMinutes`); the range and the steps (`getSchedulerRange`, end inclusive,
`getSchedulerNavigation`, `getSchedulerSlots`); the segments and their columns
(`getSchedulerSegments`, `layoutSchedulerSegments`); the edits (`moveSchedulerEvent`,
`resizeSchedulerEvent`, `extendSchedulerSelection`, `applySchedulerGrabKey`,
`applySchedulerPointerDelta`, `placeSchedulerEvent`); the texts (`getSchedulerHeading`,
`getSchedulerSlotLabel`, `getSchedulerEventLabel`, `getSchedulerMoreLabel`,
`getSchedulerAnnouncement`); `resolveSchedulerModel`, the model every part and the controller read,
with `getSchedulerTabStop`, `getSchedulerGridData`, `getSchedulerAgendaData`, `getSchedulerKeyTarget`
the Root's and the Slots' props and the parts' states. `REASONS.todayPress` is new. The defaults are in
`spec/scheduler.ts`.

## Segment Group

`segment-group.ts` holds Segment Group, a component upstream does not have
(`docs/design/log/segment-group.md`, decision 62); its value, validity and form value are
`radio-group.ts`'s and `radio.ts`'s. The types (`SegmentGroupOrientation`,
`SegmentGroupChangeEventReason`, `SegmentGroupChangeEventDetails`,
`SegmentIndicatorActivationDirection`, `SegmentIndicatorState`); `SEGMENT_INDICATOR_CSS_VARS` and
`getSegmentIndicatorRenderState`; `getSegmentIndicatorTransition(previousValue, nextValue, cause)`
(a move only between two non-null values on a value change, else a resize);
`getSegmentGroupRootProps` (`aria-orientation`); `segmentGroupStateAttributes`,
`segmentItemStateAttributes` and `segmentIndicatorStateAttributes`. The defaults are in
`spec/segment-group.ts`. `tabs.ts` gives both indicators `getIndicatorRenderState(geometry,
cssVars)` with `IndicatorCssVars` and `IndicatorRenderState`; `getTabIndicatorRenderState` is its
wrapper with Tabs' names and output.

## Media Player

`media-player.ts` holds Media Player, a component upstream does not have
(`docs/design/log/media-player.md`, decision 64). It never reads the DOM, the element or the clock.
The types (`MediaPlayerError`, `MediaPlayerTimeType`, `MediaPlayerTextTrack`,
`MediaPlayerChangeReason`, `MediaPlayerActions`, `MediaPlayerRootState`, `MediaPlayerButtonState`,
`MediaPlayerLabels`); the labels (`DEFAULT_MEDIA_PLAYER_LABELS`, `getMediaPlayerLabels`,
`fillMediaPlayerLabel`); the element's readings (`getMediaPlayerError`, `getMediaPlayerErrorLabel`,
`isMediaPlayerLive`, `isMediaPlayerDurationKnown`, `isMediaPlayerSeekable`,
`getMediaPlayerBufferedEnd`, `getMediaPlayerBufferedPercent`, `clampMediaPlayerTime`,
`clampMediaPlayerVolume`, `getMediaPlayerNextVolume`); the times on Timer's formatting
(`getMediaPlayerTimeParts`, `formatMediaPlayerTime`, `getMediaPlayerSpokenTime`); the value texts
(`getMediaPlayerSeekValueText`, `getMediaPlayerVolumeValueText`, `formatMediaPlayerPercent`); the
names (`getMediaPlayerButtonName`, `getMediaPlayerSeekButtonName`, `isMediaPlayerButtonNamed`); the
text tracks (`isMediaPlayerCaptionKind`, `getMediaPlayerTextTrackKey`,
`getMediaPlayerCaptionsToggle`); the key map (`getMediaPlayerKeyAction`); the change details
(`createMediaPlayerChangeDetails`, cancelable, and `createMediaPlayerReportDetails`, not).
`REASONS.media` is new. The defaults are in
`spec/media-player.ts`.

## Mention Input

`mention-input.ts` holds Mention Input, a component upstream does not have
(`docs/design/log/mention-input.md`, decision 66). It never reads the DOM. The types
(`MentionInputTrigger`, `MentionInputQuery`, `MentionInputChangeReason`,
`MentionInputChangeEventDetails`, `MentionInputInsertEventDetails`, `MentionInputActions`,
`MentionInputLabels`, `MentionInputRootState`); the labels (`DEFAULT_MENTION_INPUT_LABELS`,
`getMentionInputLabels`, `getMentionInputStatusText`); the triggers
(`normalizeMentionInputTriggers`, `getMentionInputTriggerError`, `isMentionInputBoundary`); the
query (`getMentionInputQuery`, `isSameMentionInputQuery`, `shouldOpenMentionInput`,
`shouldEndSpacedQuery`); the insertion (`getMentionInputInsertion`, `getMentionInputTriggerText`);
the field's ARIA (`getMentionInputInputAria`), the key map (`getMentionInputKeyAction`) and
`mentionInputStateAttributesMapping`. The defaults are in `spec/mention-input.ts`.

## Token Field

Experimental. `token-field.ts` holds Token Field, a text field whose value mixes text and tokens. It
never reads the DOM. The value is a list of `TokenFieldSegment`s; a position counts a token as 1 and
a text by its UTF-16 length. `normalizeTokenFieldValue`, `sliceTokenField`,
`replaceTokenFieldRange`, `getTokenFieldRun`, `hasTokenFieldStructure`, `foldTokenFieldValue` and
`isSameTokenFieldValue` edit and compare it; `mapTokenFieldSelection` moves a caret to a value the
app replaced; `getTokenFieldDeletion` gives the range Backspace or Delete removes (a token whole, a
grapheme, a word by `Intl.Segmenter`, a line). The history is immutable
(`createTokenFieldHistory`, `recordTokenFieldHistory`, `closeTokenFieldHistory`,
`moveTokenFieldHistory`, `getTokenFieldHistoryAction`). The clipboard is plain text beside
`TOKEN_FIELD_CLIPBOARD_TYPE` (`serializeTokenField`; `parseTokenField` rebuilds only known fields).
`getTokenFieldQuery` applies Mention Input's query rules to the run of text at the caret, and
`getTokenFieldInsertion`, `tokenizeTokenFieldText`, `getTokenFieldFormValue`,
`getTokenFieldMovedToken`, `getTokenFieldLabels`, `getTokenFieldInputAria` and
`tokenFieldStateAttributesMapping` are the rest. `test/token-field.test.ts` covers them.

## Transfer List

`transfer-list.ts` holds Transfer List, a component upstream does not have
(`docs/design/log/transfer-list.md`, decision 65): the types (`TransferListSide`,
`TransferListActionName`, `TransferListChangeEventReason`, `TransferListChangeEventDetails`,
`TransferListLabels` and the part states); `getTransferListSides` (the available side is `items`
minus the value in `items` order, an equal item once; the chosen side is the value);
`getTransferListShown`; `getTransferListMove` (which items a key, an Action, a double click or a
drop takes, and the value after it, or `null`); `isTransferListActionApplicable`; the selection
after a move and on a side; `getTransferListFocusAfterMove` over `getFocusAfterTagRemoval`;
`getTransferListKeyshortcuts`; `DEFAULT_TRANSFER_LIST_LABELS`, `getTransferListAnnouncement` and
`getTransferListActionLabel`; `TRANSFER_LIST_FILTER_STATUS_DELAY` (the attributes and ARIA are
dom's `transferListPrimitive`). `list-reorder.ts` names no Transfer List type: `getListMoveByOne`
(each moving item passes the nearest non-moving one, `null` when nothing moves),
`getListMoveToIndex` and `getListPosition`. The defaults are in `spec/transfer-list.ts`.

## Sortable List

`sortable-list.ts` holds Sortable List, a component upstream does not have
(`docs/design/log/sortable-list.md`, decision 72): the types (`SortableListOrientation`,
`SortableListDragActivator`, `SortableListMoveTarget`, `SortableListChangeEventReason`,
`SortableListChangeEventDetails`, `SortableListCanMove`, `SortableListActions`,
`SortableListLabels` and the part states); `getSortableListMove` (the value with an item at a final
index, over `getListMoveToIndex`, or `null`); the `canMove` walks (`getSortableListAllowedTarget`,
`getSortableListEdgeTarget`, `getSortableListAllowedProjection`, `getSortableListMoveButtonTarget`,
`isSortableListMoveApplicable`); `getSortableListKeyTarget`; the geometry
(`getSortableListColumns`, `getSortableListProjection`, `getSortableListTranslations`,
`getSortableListScrollDelta`); `DEFAULT_SORTABLE_LIST_LABELS`, `getSortableListMoveLabel`,
`getSortableListHandleLabel` and `getSortableListAnnouncement`; the thresholds
(`SORTABLE_LIST_DRAG_THRESHOLD`, `SORTABLE_LIST_HOLD_DISTANCE`, `SORTABLE_LIST_STEP_STATUS_DELAY`),
`SORTABLE_LIST_INTERACTIVE_SELECTOR`; the parts' ARIA builders, the state attribute mappings and the
warning texts. The defaults are in `spec/sortable-list.ts`.

## Repeater

`repeater.ts` holds Repeater, the rows of a form that the user adds, removes and moves. The value has
one item for each row and gives it its key (`getRepeaterKey`: `getItemKey`, else the item when it is a
string or a number, else its `id`); what is typed stays in the row's fields. `getRepeaterRows` is what
the List renders: `{ key, item, index, removed, name(field) }`, the same objects while they are the
same, with the removed row in the place it had and no names. `getRepeaterName` joins the names
(`lines.0.price`) and composes for a Repeater inside a row. `addRepeaterItem`, `removeRepeaterItem`,
`isRepeaterAtMin` and `isRepeaterAtMax` are the changes and their limits, `RepeaterRemoval` the row that
can be brought back (`isRepeaterRemovalActive`), and `getRepeaterRename` the names of the fields after a
change of the rows, `null` for those of a row that left. The texts are `DEFAULT_REPEATER_LABELS`, which
extend Sortable List's, `getRepeaterRemoveLabel`, `getRepeaterLimitText` and
`getRepeaterAnnouncement`. `test/repeater.test.ts` covers them.

`renameErrors(errors, rename)` (`form-rows.ts`) moves a Form's errors to other names. `trackFormRows(form,
rows)` tells the Form rendered as an element of rows whose places are in the names of its fields, and
`moveFormRows(form, change)` runs a change of them: the errors follow their rows, those a pending
`submitAction` answers with too, without the focus that new errors move. `test/primitive/form-errors.test.ts` covers it.

## JSON Tree View

`json-tree-view.ts` holds JSON Tree View, a component upstream does not have
(`docs/design/log/json-tree-view.md`, decision 73), a data layer over Tree: the types
(`JsonTreeViewType`, `JsonTreeViewNode`, `JsonTreeViewQueryTarget`, `JsonTreeViewPathSegment`,
`JsonTreeViewSortKeys`, `JsonTreeViewCopyDetails`, `JsonTreeViewLabels`); `DEFAULT_JSON_TREE_VIEW_LABELS`
and `getJsonTreeViewLabels`; `getJsonTreeViewType` and `getJsonTreeViewText`;
`createJsonTreeViewNodes(value, { sortKeys, rangeThreshold, locale, labels, onWarning })`, which builds a
container's members only on the first `getChildren(id)` (ids are JSON Pointers, ranges
`/~r{start}-{end}`, an ancestor a `circular` leaf); `getJsonTreeViewRanges`,
`encodeJsonPointerToken` and `JSON_TREE_VIEW_RANGE_TOKEN`; `getJsonTreeViewContainerIds` and
`getJsonTreeViewDefaultExpanded`; `getJsonTreeViewCopyText` and its writer; `formatJsonTreeViewPath`
(RFC 9535 Normalized Path); `matchJsonTreeViewNode`, `getJsonTreeViewMatchRanges`, the Key and Value
mark ranges and `splitJsonTreeViewText`; `getJsonTreeViewKeyText`, `getJsonTreeViewCountLabel` and
`getJsonTreeViewMatchAnnouncement`; `jsonTreeViewKeyStateAttributes`, the description ids and the
warning texts. The defaults are in `spec/json-tree-view.ts`.

## Infinite Scroll

`infinite-scroll.ts` holds Infinite Scroll, a component upstream does not have
(`docs/design/log/infinite-scroll.md`, decision 75): the types (`InfiniteScrollSide`,
`InfiniteScrollSideStatus`, `InfiniteScrollMode`, `InfiniteScrollOrientation`,
`InfiniteScrollLoadReason`, `InfiniteScrollLoadDetails`, `InfiniteScrollActions`,
`InfiniteScrollLabels` and the part states); `getInfiniteScrollSideStatus` (loading, else error,
else ended, else idle); `shouldInfiniteScrollLoad` (the guards of every reason: the automatic ones
need an idle side in `auto` mode that is not paused, a Trigger press and `loadMore` retry an error);
`getInfiniteScrollKeyAction` (the Page and Control + Home / End table); `isInfiniteScrollFocusEdge`;
`getInfiniteScrollSetSize`; `getInfiniteScrollEdgeDistance` and `getInfiniteScrollRootMargin` (the
Sentinel's distance from rectangles, RTL by a flag); `DEFAULT_INFINITE_SCROLL_LABELS` and
`getInfiniteScrollAnnouncement`; `INFINITE_SCROLL_DEFAULT_THRESHOLD`, `INFINITE_SCROLL_FOCUS_EDGE`,
`INFINITE_SCROLL_LOADING_STATUS_DELAY`; the parts' ARIA builders, the state attribute mappings and
the warning texts. `createEdgeTrigger` is the Virtualizer's. The defaults are in
`spec/infinite-scroll.ts`. `virtualizer.ts` gains `getVirtualizerChangeScroll`: a prepend keeps the
first visible row under either `anchor` (decision 75, row 43).

## Overflow List

`overflow-list.ts` holds Overflow List, a component upstream does not have
(`docs/design/log/overflow-list.md`, decision 76): the types (`OverflowListOrientation`,
`OverflowListCollapseFrom`, `OverflowListChangeReason`, `OverflowListHiddenItem`,
`OverflowListActions`, `OverflowListLabels` and the part states); `getOverflowListHideOrder` (priority
ascending, then the `collapseFrom` side, pinned Items left out, and how many the cap hides);
`getOverflowListLayout` (which Items hide for an available size, a gap, the Items' sizes and the
Indicator's, with the 0.5 px tolerance); `getOverflowListServerLayout` (the cap alone) and `getOverflowListCapLayout` (the cap by render order, ignoring priority);
`DEFAULT_OVERFLOW_LIST_LABELS` and `formatOverflowListLabel`; `OVERFLOW_LIST_SIZE_TOLERANCE`,
`OVERFLOW_LIST_MAX_PASSES`; the state attribute mappings and the warning texts. The defaults are in
`spec/overflow-list.ts`.

## Visually Hidden

`visually-hidden.ts` holds Visually Hidden, a component upstream does not have
(`docs/design/log/visually-hidden.md`, decision 77): `visuallyHiddenStyle` (the nine declarations,
frozen), `visuallyHiddenCssText` (the same declarations as one string, from `styleToString`),
`getVisuallyHiddenProps()` and `VisuallyHiddenState`. `checked-control.ts`' `visuallyHiddenInput` is
`visuallyHiddenStyle` itself, and `visuallyHiddenInputPinned` spreads it. The defaults are in
`spec/visually-hidden.ts`. `visuallyHiddenPrimitive`, `visuallyHiddenTags` and
`visuallyHiddenDocs` (BN-524) are the component as a primitive: one `root` slot (`span`) whose
`style` is `visuallyHiddenCssText`; `visually-hidden/primitive.ts` re-exports them for
`scripts/ui/gen-parts.ts`.

## Skip Nav Link

`skip-nav-link.ts` holds Skip Nav Link, a component upstream does not have
(`docs/design/log/skip-nav-link.md`, decision 78): `SkipNavLinkState` (`{ revealed }`),
`getSkipNavLinkHref(targetId)`, `getSkipNavLinkProps({ targetId, revealed })` (the `href`, and
`visuallyHiddenStyle` itself while hidden or `data-revealed` while revealed),
`isSkipNavLinkActivation(event)` (button 0, no modifier, not `defaultPrevented`) and the two warning
texts (no element with the id, an element that cannot take focus). The DOM side is dom's
`skip-nav-link.ts`. The defaults are in `spec/skip-nav-link.ts`.

## Live Announcer

`live-announcer.ts` holds Live Announcer, a component upstream does not have
(`docs/design/log/live-announcer.md`, decision 79): `LiveAnnouncerState` (`{}`),
`LiveAnnouncerPoliteness` (`'polite' | 'assertive'`), `AnnounceOptions`,
`getLiveRegionProps(politeness)` (`role` `status` or `alert`, `aria-live`, `aria-atomic`; dom's
`LiveStatus` spreads the polite one), `getLiveAnnouncerProps()` (`visuallyHiddenStyle` itself),
`LIVE_ANNOUNCER_MOUNT_DELAY` (200), `LIVE_ANNOUNCER_CLEAR_DELAY` (7000) and the warning text for an
`announce()` with no part mounted. The DOM side is dom's `live-announcer.ts`. The defaults are in
`spec/live-announcer.ts`.

## Hotkeys

`hotkeys.ts` holds the pure side of Hotkeys, a component upstream does not have
(`docs/design/log/hotkeys.md`, decision 85): `parseHotkey(hotkey)` (the alternatives as
`HotkeyChord`s, or `null` when the string is invalid), `isValidHotkey`, `matchesHotkeyChord(event,
chord, apple)` and `matchesHotkey(event, hotkey, { apple })` (rows 9 to 15, on any object with the
`HotkeyKeyEvent` fields), `resolveHotkeyChord` (`Mod` resolved), `getHotkeyChordKeys`,
`getHotkeyKeys` and `getAriaKeyshortcuts` (row 6's order), `isComposingKeyEvent` and the warning
text for an invalid string. `apple` defaults to `false` here, the server's answer; dom's
`matchesHotkey` and `getHotkeyKeys` default it to `platform.os.apple`. The types
`RegisterHotkeyOptions`, `HotkeyCallback` and `HotkeyPlatformOptions` are here; the defaults are in
`spec/hotkeys.ts`.

## Presence

`presence.ts` holds the pure side of Presence, a component upstream does not have
(`docs/design/log/presence.md`, decision 86): the types `PresenceState` (`present` and
`transitionStatus`) and `PresenceTransitionStatus` (`'starting' | 'ending' | undefined`), and
`getPresenceFocusWarning()`, the development warning for an exit that starts with focus inside the
element. `spec/presence.ts` holds `PRESENCE_DEFAULTS` (`Presence: { keepMounted: false }`);
`present` has no default. The primitive and its runtime are dom's `presence.ts`.

## Popconfirm

`spec/popconfirm.ts` holds `POPCONFIRM_DEFAULTS` for Popconfirm, a component upstream does not have
(`docs/design/log/popconfirm.md`, decision 87): Popover's Positioner defaults, `modal:
'trap-focus'` on the Root, and no hover props on the Trigger. `onConfirm` has no default.
`popconfirm.ts` holds the types `PopconfirmConfirmDetails` (what `onConfirm` receives: `reason`,
`event`, `trigger`, `payload`, `signal`, `cancel()`, `isCanceled`) and `PopconfirmButtonState`
(Cancel's and Confirm's `disabled` and `pending`), and the two development warnings,
`getPopconfirmCancelWarning()` (a Popup opened with no Cancel) and `getPopconfirmNameWarning()` (a
Popup opened with no Title, `aria-label` or `aria-labelledby`). `events.ts` has
`REASONS.confirmPress` (`'confirm-press'`). The primitive is dom's `popconfirm.ts`.

## Citation

`citation.ts` holds the decisions of Citation, a component upstream does not have: a source's number
(its position in `sources`), the known sources of a marker by number (`getCitedSources`), the text of
several numbers (`formatCitationNumbers`, a run of three or more as "1–3"), `orderSources` for a
document numbered by first appearance, the ids of the entries and of the markers `references` declares
(`getCitationEntryId`, `getCitationReferenceId`, `getCitationReferenceIndex`), the letters of several
back links, the page the pager moves to, and the labels. A reference is the ids a marker cites, or
`{ sources, id }` for a marker with an `id` of the app's (`CitationReference`). `test/citation.test.ts` covers them.

## Popover

`popover.ts` holds the two development warnings of a Popover with `announce`:
`getPopoverAnnounceControlWarning()` (a focusable element inside the popup) and
`getPopoverAnnounceModalWarning()` (`modal` as well). The primitive is dom's `popover.ts`.

## Spotlight

`spec/spotlight.ts` holds `SPOTLIGHT_DEFAULTS` for Spotlight, a command palette upstream does not
have (`docs/design/log/spotlight.md`, decision 88, BN-541): Dialog's Root (with `modal: true`),
Trigger, Portal, Backdrop and Close defaults, Autocomplete's Input and Item defaults with Item
`closeOnClick: true`, the Root's `highlightItemOnHover: true`, `limit: -1`, `loopFocus: true` and
`virtualized: false`, Separator `orientation: 'horizontal'` and Status `delay: 1000`.
`spotlight.ts` holds `SpotlightStatusState` (`count`, `settled`) and the four development
warnings: `getSpotlightNameWarning()` (a Popup with no name), `getSpotlightInputNameWarning()` (an
Input with no name), `getSpotlightCloseWarning()` (no Close) and `getSpotlightListStatusWarning()`
(an Empty or a Status inside the List). The primitive is dom's `spotlight.ts`.

## Masked Input

`masked-input.ts` holds the engine of Masked Input, a component upstream does not have
(`docs/design/log/masked-input.md`, decision 67): the types; `parseMaskedInputMask` (string masks
with `9`, `a`, `*` and `\` escapes, array masks of literal strings and one-slot RegExps, `tokens`
merged over the defaults, the digit and upper-case detection and the development warnings);
`resolveMaskedInputMask` and `settleMaskedInputMask` (a function mask's two passes);
`formatMaskedInputValue`, `conformMaskedInputText` (literal-first, `normalizeValue`,
`toAsciiDigits` for digit slots), `fitMaskedInputValue` (a raw value from outside) and
`readMaskedInputValue`; `getMaskedInputEdit` (every insertion and deletion of row 51, with the
value, text and selection after it) and `getMaskedInputFallback` (an `input` without a cancelled
`beforeinput`); `getMaskedInputPattern`, `getMaskedInputMode`, `getMaskedInputAutoCapitalize`,
`getMaskedInputGuide` and `mapMaskedInputCaret`; `MaskedInputHistory` (100 entries) and
`getMaskedInputHistoryAction`; `resolveMaskedInputComplete`; the public `formatMaskedInput` and
`conformMaskedInput`; the Input's and hidden input's props, the event details and the state
attribute mappings. It imports `toAsciiDigits`, `getHiddenInputStyle`, `handleHiddenInputInvalid`,
the event detail factories and `fieldValidityMapping` without changing them. The defaults are in
`spec/masked-input.ts`.

## Currency Input

`currency-input.ts` holds the engine of Currency Input, a component upstream does not have
(`docs/design/log/currency-input.md`, decision 68): the types; `CURRENCY_MINOR_UNITS` (ISO 4217
list one of `CURRENCY_MINOR_UNITS_PUBLISHED`) and `getCurrencyFractionDigits`;
`getCurrencyInputConfig` (precision, marks, digits, affixes, currency text and side, cached);
`canonicalizeDecimal`, `compareDecimal` and `roundDecimal` (exact string arithmetic, the nine
ECMA-402 rounding modes); the editing state `{ negative, integer, fraction }` with
`getCurrencyInputValue`, `getCurrencyInputState` and `getCurrencyInputBlurState`;
`formatCurrencyInputText` (the text and the offset of every significant position);
`readCurrencyInputText` (the component's own text plus an edit) and `parseCurrencyInputText`
(pasted and autofilled amounts, on `normalizeNumberText`); `getCurrencyInputEdit` (every insertion
and deletion, `fixedDecimalEntry` included) and `getCurrencyInputFallback`;
`mapCurrencyInputCaret`, `getCurrencyInputMode` and `getCurrencyInputRangeAttributes`; the public
`formatCurrencyInput` and `parseCurrencyInput`; the props of the Input, hidden input and Symbol,
the event details, the warnings and the state attribute mappings. `number-parse.ts` exports
`normalizeNumberText`, the front half of `parseNumber`, which `parseNumber` calls. The defaults are
in `spec/currency-input.ts`.

## Textarea Autosize

`textarea-autosize.ts` holds the arithmetic of Textarea Autosize, a component upstream does not
have (`docs/design/log/textarea-autosize.md`, decision 69): the types (`TextareaAutosizeActions`
and the inputs and results below); `normalizeTextareaAutosizeRows` (`minRows` floored to an
integer of at least 1, `maxRows` floored and raised to `minRows`, with the flags the warnings
read); `getTextareaAutosizeInitialRows` (the server's `rows`: hard line breaks plus 1, clamped);
`getTextareaAutosizeMeasureText` (the value, else the placeholder, else `x`, with a space after a
trailing line break); `getTextareaAutosizeExtra` (vertical padding and border for `border-box`, 0
for `content-box`); `getTextareaAutosizeBounds` (`min-height` and `max-height` in `lh` for the
native path and in px with a row height, `null` for a default bound) and
`getTextareaAutosizeOwnedStyle` (the keys of an app `style` the component overwrites). The
defaults are in `spec/textarea-autosize.ts`.

## Week Calendar and Week Picker

Week Calendar and Week Picker are not upstream (`docs/design/log/week-picker.md`, decision 71).
`date.ts` gains the week arithmetic: `WeekInfo.minimalDays` (from `Intl.Locale#getWeekInfo()` when
an engine gives an integer from 1 to 7, else CLDR's `minDays` region table: 4 for the European
regions it lists, 1 elsewhere); `WeekRule` (`firstDay`, `minimalDays`), `ISO_WEEK_RULE` (1, 4) and
`Week` (`start`, `end`, `weekYear`, `week`); `getWeekRule(locale, { weekRule, firstDayOfWeek,
minimalDays })` (an invalid half is ignored); `getWeekStart`, `getWeekOfDate` (the week-year is the
year of the week's day `7 - minimalDays`), `getWeeksInWeekYear`, `formatWeekString`,
`parseWeekString` (the HTML week string, ISO only) and `formatWeekRange` (`formatRangeToParts`,
Gregorian, the shared separator before the end replaced by a word when one is given).
`weekCalendar.ts` resolves Calendar's model in `single` mode with the rule's first day and adds the
rows: `resolveWeekCalendarModel` (the value snapped to its week's first day, the grid's row starts,
the tab stop), `getWeekCalendarGrid`, `getWeekRowState` and `getWeekCellState`, the ARIA functions
(`getWeekRowAriaProps` and `getWeekCellAriaProps` take a `WeekFocusHolder`, `'row'` by default;
`'cell'` is row 15's fallback), `getWeekFocusTarget` and `getWeekFocusMonth` (the keys and the
month they move to), `getWeekPress`, `getWeekStatusMessage`, the labels and the warning texts.
`weekPicker.ts` holds `WeekPickerLabels`, `getWeekPickerValueText`, `getWeekPickerOpenMonth` and
`WEEK_PICKER_INITIAL_FOCUS_SELECTOR`. The defaults are in `spec/week-calendar.ts` and
`spec/week-picker.ts`.

## Virtualizer

`virtualizer.ts` holds the math of the Virtualizer, a component upstream has not released
(`docs/design/log/virtualizer.md`): the size ledger (`SizeLedger`: a Fenwick tree over measured
sizes and estimates, the running average after `sampleCount` samples, header entries, an O(1)
fixed-size path), the range (`getRange`, the viewport plus the overscan in pixels with `minRows`,
an exclusive end; `splitRetained` puts retained indices before or after it), `getAlignedOffset`,
`getAnchorCorrection`, the edge triggers (`diffEdges`, `createEdgeTrigger`), `getGridRows`, the
RTL offsets, the item ARIA (`getVirtualizerItemAria`, `resolveVirtualizerItemAria`: a host's value
wins), the state attributes (`data-empty`, `data-orientation`), the CSS variables and the
development warnings. `LIST_PAGE_SIZE` (10) is the page of Page Up and Page Down; Listbox's
`LISTBOX_PAGE_SIZE` is it. `VIRTUALIZER_DEFAULTS` is in `spec/virtualizer.ts`; its tests are
`test/virtualizer.test.ts`.

## QR Code

`qr-code.ts` holds QR Code, a component upstream does not have (`docs/design/log/qr-code.md`,
decision 58). The encoder is the `etiket` dependency (`tryEncodeQRSymbol` from `etiket/qr`), which
nothing else in core imports: `encodeQrCode(value, options)` passes one segment (numeric,
alphanumeric, else UTF-8 bytes) and returns `QrCodeMatrix | null`, `null` past the version 40
capacity. Beside it the types, `getQrCodeQuietZone`, `getQrCodeMinVersion`, `getQrCodeByteLength`,
`getQrCodeCapacity`, `getQrCodeRuns`, `getQrCodePatternPath`, `getQrCodeLayout` (the `viewBox` and
the Pattern's `d`), `getQrCodeLabels`, `getQrCodeFrameLabel`, `getQrCodeFrameProps`,
`getQrCodeDownloadTriggerLabelling`, `getQrCodeRootStyle`, `getQrCodeState`,
`qrCodeStateAttributesMapping`, `getQrCodeSVG(matrix, options)` and `qrCodeToSVG(value, options)`.
The defaults are in `spec/qr-code.ts`.

## Grid List

`grid-list.ts` holds the decisions of Grid List, a component upstream does not have: the keys
(`getGridListKeyMove` from the key, its modifiers, `layout`, `orientation` and the direction;
`getGridListTargetIndex`, where the list layouts take Listbox's `getListboxTargetIndex` with no
row skipped and the wrapped layout adds Up, Down, the line ends and ten-line pages by column, Down
into a short last line landing on the last row; `getGridListColumnCount` from the rows' block
offsets), the moves (`getGridListMoveValidity`, `getGridListKeyboardDrop`: before the focused row
when it is above the first moved row, else after it), the labels (`DEFAULT_GRID_LIST_LABELS`,
`getGridListLabels`, `formatGridListLabel`, `getGridListAnnouncement`) and the ARIA and state of
the grid and its rows (`getGridListAriaProps`: no `aria-orientation`; `getGridListItemAriaProps`:
`aria-selected` only on a selectable row, `aria-rowindex` from a virtualized `index`). Selection
is Listbox's functions. `GRID_LIST_DEFAULTS` is in `spec/grid-list.ts`.

## Data Table

`data-table.ts` holds the decisions of Data Table, a component upstream does not have: the sort
(`DataTableSort`, `getDataTableNextSort`: another column at `firstDirection`, then the other
direction, then `null` with `allowUnsorted`; `getDataTableSortDirection`), the grid keys
(`getDataTableKeyMove`, `getDataTableTargetCell`: arrows stop at the edges, Home and End on the
row, Ctrl+Home and Ctrl+End on the grid, ten-row pages clamped), `getDataTableSelectAllState`
(`true`, `false` or `'mixed'` over the selectable rows), the labels (`DEFAULT_DATA_TABLE_LABELS`,
`getDataTableLabels`, `formatDataTableLabel`, `getDataTableAnnouncement`) and the state types
of the rows and cells (the ARIA is dom's `dataTablePrimitive`). Selection is Listbox's functions. `DATA_TABLE_DEFAULTS` is in
`spec/data-table.ts`.

## Treegrid

`treegrid.ts` holds the decisions of Treegrid, a component upstream does not have, on Tree's
model and Data Table's cell moves: the keys (`getTreegridKeyMove`: Data Table's moves and `*`;
`getTreegridKeyTarget` from a focus on a row or a cell over the grid's rows, the header and footer
rows `null`: on a row Right expands a closed parent or enters the first cell, Left collapses or
goes to the parent (`getTreeKeyTarget`), Up, Down, Home, End and the Page keys move over the body
rows; on a cell Data Table's `getDataTableTargetCell`, Left from the first cell back to the row,
Ctrl+Home and Ctrl+End keeping the column; a disabled row moves and does not expand; nothing
wraps), the ARIA (`getTreegridAriaProps`; `getTreegridRowAriaProps`: level, position and size on
every body row, `aria-expanded` on parents, a not-loaded one included, `aria-selected` when
selectable, `aria-busy` while loading, `aria-rowindex` when virtualized), the state
(`getTreegridRowState`, `isTreegridRowSelected`: under `cascade` only a fully checked row),
`getTreegridRowHeaderStyle` (`--treegrid-row-level`) and the texts (`DEFAULT_TREEGRID_LABELS`,
Tree's load texts with Data Table's, `getTreegridLabels`, `formatTreegridLabel`,
`getTreegridAnnouncement`).

## Stepper

`stepper.ts` holds the decisions of Stepper, a component upstream does not have: reachability
(`getStepperReachability`: with `linear`, a later step is reachable past steps that are disabled,
or completed or optional and not invalid; an earlier one always), `getStepperNextValue` and
`getStepperPreviousValue` (skip disabled steps), `getStepperMoveCheck` (whether a move is tried,
whether it validates the step being left and whether a failure refuses it),
`getStepperActivationDirection` (`forward`, `backward`, `none`), `StepperCompletion` (the
completed and invalid steps the Root tracks, the steps before the initial one seeded completed),
the texts (`DEFAULT_STEPPER_LABELS`, `getStepperLabels`, `formatStepperLabel`,
`getStepperStateText`, `getStepperAnnouncement`, `getStepperValueText`) and the ARIA and state of
each part in the `'list'` and `'tabs'` patterns (`getStepperListProps`, `getStepperItemProps`,
`getStepperTriggerAriaProps`, `getStepperPanelProps`, Tabs' functions for `'tabs'`). The value
fallback is Tabs' `TabsValueReconciler`. `STEPPER_DEFAULTS` is in `spec/stepper.ts`. `form.ts`
gains `getInvalidFieldsWithin` and `focusFirstInvalidWithin`, `focusFirstInvalid` limited to a
container and merged with other controls.

## Tags Input and Tag Group

`tag-list.ts` holds what both share: the list's role (`group` while empty, `grid` with tags) and
ARIA (`getTagListAriaProps`, `getTagRowProps`, `getTagRemoveAriaProps`), the removal rules
(`isTagRemovable`, `getTagRemovalTargets`, `getFocusAfterTagRemoval`, `RemovalKeyGuard`), a
tag's keys (`getTagKeyAction`, on Combobox's chip helpers) and the shared texts.
`tags-input.ts` holds the add pipeline: `splitTagText` (the longest delimiter first; line breaks
in a list), `runTagPipeline` (trim, `validateTag`, duplicates, `max`, in that order of errors),
`getTagsInputRest`, `removeTagsAt`, `moveTags`, the change details with `added` and `removed`,
the texts (`DEFAULT_TAGS_INPUT_LABELS`, `getTagsInputAnnouncement`, `getTagsInputCountText`) and
the state. `tag-group.ts` holds Tag Group's labels and state. `TAGS_INPUT_DEFAULTS` and
`TAG_GROUP_DEFAULTS` are in `spec/`.

## Editable

`editable.ts` holds the decisions of Editable, a component upstream does not have
(`docs/design/log/editable.md`): `getEditKeyAction` (Enter, Ctrl/Cmd+Enter in a multiline field,
Escape, nothing while composing), shared with Tags Input's tag edit; `shouldCommitOnBlur`,
`isRefusedCommit` (`required`, the Input's validity, `minLength`), the one-commit `EditSession`; the
Preview's and the triggers' ARIA (`getEditablePreviewProps`, `getEditablePreviewButtonOptions`,
`getEditableTriggerAriaProps`); the texts (`DEFAULT_EDITABLE_LABELS`, `getEditableAnnouncement`),
the change details and the state. `REASONS` gains `submit-press` and `cancel-press`.
`EDITABLE_DEFAULTS` is in `spec/editable.ts`.

## Carousel

`carousel.ts` holds the decisions of Carousel, a component upstream does not have, on lengths
measured by dom and passed in as numbers from the start edge of the scroll axis:
`getCarouselSnapPosition` and `getCarouselSnapLayout` (snap positions for `align` start, center and
end clamped to the scroll range; pages grouped by size with `slidesPerMove="auto"` or N at a time,
each shown at its anchor slide's snap, pages within a pixel merged so the last slides scroll to the
end; one page per slide, or per N, before measuring), `getCarouselPageOfSlide`,
`getCarouselSlidePosition`, `getCarouselValueFromScroll` (the current slide kept at its own
position, else a page's first slide at the offset, else the nearest snap target),
`getCarouselSlidesInView` and `isCarouselSlideInert`, the RTL axis (`normalizeCarouselScrollOffset`,
`getCarouselScrollPosition`, `measureCarouselSlide`), `getCarouselModel` with
`getCarouselControlState` and `getCarouselPageTarget` (Previous, Next, `loop` as a rewind),
`getCarouselAutoplayStep`, the rotation reducer (`reduceCarouselRotation`,
`getCarouselRotationStatus`, on the rules of `rotation.ts`: hover, a hidden page and a drag hold it; keyboard focus, navigation,
reduced motion and the end stop it; AutoplayControl toggles it), `getCarouselTabKeyDownIndex`, the
labels (`DEFAULT_CAROUSEL_LABELS`, `getCarouselLabels`, the "N of M" slide name, tab names, the
autoplay control's name) and `createCarouselChangeDetails` (`page`, `pageCount`). The reasons
`scroll`, `autoplay`, `autoplay-press` and `focus-in` are new in `REASONS`; `CAROUSEL_DEFAULTS` is
in `spec/carousel.ts`. `test/carousel.test.ts` checks the pages of equal, variable, gapped,
peeking and oversized slides for each `align`, with 0, 1 and N slides per move.

## Rotation

`rotation.ts` holds the rules of content that moves on by itself, shared by Carousel and Stories:
`reduceRotation` (a hold, named by the component, never changes `playing`; keyboard focus stops it
unless its control started it; the control, reduced motion, its own end, navigation and the imperative
actions change it, each with its reason) and `getRotationStatus`. `test/rotation.test.ts` covers them.

## Stories

`stories.ts` holds the decisions of Stories, a component upstream does not have: `STORIES_DEFAULTS`,
the labels (`getStoriesLabels`, `getStoriesItemName`), the current item clamped to `count`
(`getStoriesIndex`), where a step goes (`getStoriesStep`: another item, `complete` past the last one,
`restart` before the first), the arrow keys mirrored right to left (`getStoriesKeyDirection`), how long
an item lasts (`getStoriesDuration`; `getStoriesMediaDuration`, which only cuts its media), the
progress and `getStoriesStatus` (which holds freeze the item; loading alone still asks its media to
play; the live region stays silent from one item to the next). `test/stories.test.ts` covers them.

## Splitter

`splitter.ts` holds the decisions of Splitter, a component upstream does not have, on sizes in
percent of the space the panels share, keyed by each Panel's `value`, with layouts as arrays in DOM
order: the units (`parseSplitterSize`, `resolveSplitterSize` for `%`, `px`, `rem`, `em`, `vw`, `vh`
against `SplitterMetrics`, `isSplitterSizeAbsolute`, `getSplitterSizeCss`),
`resolveSplitterPanelConstraints` (min, max, collapse, threshold, `resizeBehavior`, disabled),
`validateSplitterLayout`, `moveSplitterSeparator` (the cascade nearest first on both sides, the
collapse threshold both ways, disabled panels skipped), `resizeSplitterPanel`,
`getSplitterSeparatorValues` with `roundSplitterSize` and `formatSplitterValueText` (the ARIA
values from moving a copy to each extreme), `getSplitterKeyDownLayout`, `getSplitterDragLayout`
(from the layout at press, RTL sign), collapse (`toggleSplitterPanel`, `getSplitterExpandSize`,
`rememberSplitterExpandSizes`, `isSplitterPanelCollapsed`), the initial layout
(`getSplitterInitialLayout`, `getSplitterPendingKeys`, `resolveSplitterPendingLayout`), panel set
changes (`reconcileSplitterLayout`), the requested layout at another container size
(`getSplitterLayoutAtSize`, `preserve-pixel-size`), the inline styles for the server render
(`getSplitterRootStyle`, `getSplitterPanelStyle`, `getSplitterSeparatorOrientation`), the value
helpers (`getSplitterValue`, `getSplitterSizes`, `areSplitterValuesEqual`) and
`createSplitterChangeDetails`, whose details give a panel's size in px (`getSizeInPixels`). The reason `container-resize` is new in `REASONS`;
`SPLITTER_DEFAULTS` is in `spec/splitter.ts`. `test/splitter.test.ts` checks every unit, the
initial layout in every mix, the cascade over three and four panels, the threshold crossings, the
keys, the note's example, panel removal and return, and the requested layout over a shrink and grow.

## Breadcrumb

`breadcrumb.ts` holds the decisions of Breadcrumb, a component upstream does not have (no dom
controller): `getBreadcrumbCollapse` (by count: no collapse without `maxItems` or at or under it,
`itemsBeforeCollapse` clamped at 0, `itemsAfterCollapse` at 1 so the last level always shows, never
an ellipsis for one level; the hidden range `start` inclusive, `end` exclusive),
`getBreadcrumbCollapseWarning` and `BREADCRUMB_SEPARATOR_IN_ITEM_WARNING` (the development
messages adapters log), `getBreadcrumbEntries` (the Collection's entries: `item` with `index`,
`key`, `first`, `last`, and at most one `ellipsis` with the hidden `items`, `start`, `end` and
`label`), the texts (`DEFAULT_BREADCRUMB_LABELS`, `getBreadcrumbLabels`,
`getBreadcrumbEllipsisLabel` with `{count}`) and the props of each part (`getBreadcrumbRootProps`,
`getBreadcrumbLinkProps`, `getBreadcrumbPageProps`, `getBreadcrumbSeparatorProps`,
`getBreadcrumbEllipsisProps`). `test/breadcrumb.test.ts` checks the collapse as properties over
counts 0 to 12, `maxItems` 1 to 8 and 0 to 3 kept levels on each side, the note's named cases, the
entries, the labels and the props.

## Password Input

`password-input.ts` holds the decisions of Password Input, a component upstream does not have
(`docs/design/log/password-input.md`): `getPasswordInputType`, `getPasswordInputProps` (the type
from the visibility; `autoComplete` `current-password`, `autoCapitalize` `off` and `spellCheck`
`false` unless the app gives them), `getPasswordToggleProps` (`aria-pressed`, `aria-controls`, the
fixed `labels.toggle` name unless the app names it, `visibility: hidden` while hydrating, and a
click that requests the other visibility with `trigger-press` and the Toggle as trigger, through
`getToggleProps` and its `createDetails` option), the texts (`DEFAULT_PASSWORD_INPUT_LABELS`,
`getPasswordInputLabels`), `PASSWORD_INPUT_TOGGLE_IN_LABEL_WARNING` and
`createPasswordInputChangeDetails`. The reasons `form-submit`, `form-reset` and `page-restore` are
new in `REASONS`; `PASSWORD_INPUT_DEFAULTS` is in `spec/password-input.ts`.
`test/password-input.test.ts` checks the props, the request and the labels.

## Composite

`composite.ts` holds the pure decisions of the public Composite, upstream's internal roving tab
stop exported as `Composite.Root` and `Composite.Item` (`docs/design/log/composite.md`):
`CompositeItemMetadata`, `isCompositeItemSkipped` (disabled and not focusable when disabled),
`getCompositeDisabledIndices` (Toolbar's `getToolbarDisabledIndices` calls it),
`getCompositeRootState`, `getCompositeItemState`, `getCompositeItemTabIndex` (no `0` on a skipped
item), `getCompositeItemDisabledProps` (`aria-disabled`, the `mousedown` prevent on a skipped item),
`isCompositeGridCols`, the warnings' texts, `CompositeChangeReason` (`keyboard`, `focus-in`, `none`,
all already in `REASONS`) and `CompositeChangeEventDetails`. `COMPOSITE_DEFAULTS` is in
`spec/composite.ts`. `test/composite.test.ts` checks the derivation, the tab stop, the props, the
state and the defaults.

## Image Cropper

`image-cropper.ts` holds the decisions of Image Cropper, a component upstream does not have
(`docs/design/log/image-cropper.md`): the transform chain in one place (orient, flip, rotate
clockwise about the centre, crop; `getImageCropperMatrix`, `getImageCropperSourceMap`,
`getImageCropperOutputSize`, `transformImageCropperCrop` for decision 31,
`getImageCropperScreenFlip` for decision 29), the constraint solver (`getImageCropperConstraints`
with the ratio, the min and max sizes, the 24 CSS px screen floor and the bounds of the rotated
image as two orthonormal axes; `clampImageCropperCrop`, `moveImageCropperCrop`,
`placeImageCropperCrop`, `resizeImageCropperCrop` solving the half-planes of every constraint
together, sliding along a bound with the anchor fixed), `getImageCropperInitialCrop`,
`roundImageCropperCrop` (edges half up), `getImageCropperStep` (decision 16), the view
(`getImageCropperView`, `clampImageCropperPan`, `getImageCropperZoomRange`, the zoom about a point
for the pan and the `fixedArea` crop), `getImageCropperKeyAction`, the texts
(`DEFAULT_IMAGE_CROPPER_LABELS`, `getImageCropperLabels`, `formatImageCropperLabel`,
`getImageCropperValueText`, `getImageCropperStatusMessage`, `isImageCropperStatusReason`), the
warnings, `getImageCropperModel` (everything the parts render, derived from the controller's
state), the details (`createImageCropperChangeDetails`, `getImageCropperDetails`),
`getImageCropperFormValue`, `getImageCropperPreviewStyle`, and the props and state of the seven
parts with the `touch-action` of decision 27. `REASONS` gains `pinch`, `image-change` and
`transform-change`; `IMAGE_CROPPER_DEFAULTS` is in `spec/image-cropper.ts`.
`test/image-cropper.test.ts` checks the chain, the solver, the rounding, the view, the keys, the
texts and the props.

## Pan and zoom

`pan-zoom.ts` holds the maths Image Cropper and Lightbox share: `getFittedScale` and
`getFittedBox` (an image's size fitted in a box, `contain` or `cover`), `clampPan` (the pan that
keeps the scaled content over the box) and `getZoomedPan` (the pan that holds a point still while
the scale changes). Image Cropper's view calls them; its API and tests are unchanged.

For a content of any size in a box that clips it (`PanZoomFrame`: both sizes and the content's
centre at zoom 1) it has `getFramePanRange`, `clampFramePan`, `getZoomedFramePan` and
`getFramePanDirections` (the ways a view can still move). What Lightbox and Zoomable View decide
alike is here too: `clampPanZoom`, `getPanZoomDoubleTapZoom`, `getPanZoomSizes` (the `sizes` that
follow the zoom) and `getPanZoomKeyAction`, which Lightbox's functions call, and
`getPanZoomWheelZoom` with `getPanZoomWheelDistance`. `test/pan-zoom.test.ts` covers them.

## Lightbox

`lightbox.ts` holds the decisions of Lightbox, a component upstream does not have: the item and
details types (`createLightboxChangeDetails`, `LIGHTBOX_VALUE_REASONS`, `LIGHTBOX_ZOOM_REASONS`),
`LIGHTBOX_DEFAULTS`, the texts (`DEFAULT_LIGHTBOX_LABELS`, `getLightboxLabels`,
`getLightboxPositionText` for "2 of 5", `getLightboxStatusText`, `getLightboxZoomText`), the
missing-`alt` warning, `clampLightboxValue`, `getLightboxWindow` (the indexes kept rendered around
the current one, with `preload` and `loop`), `getLightboxSlideOffset`, `getLightboxControlState`,
the zoom (`clampLightboxZoom`, `getLightboxDoubleTapZoom`, `getLightboxSizes`, `getLightboxOrigin`
for the opening transition from the Trigger's thumbnail), `getLightboxKeyAction` (arrows, Home, End,
`+`, `-`, `0` and the pan steps while zoomed) and the swipe (`getLightboxSwipeRelease`,
`shouldLightboxSwipeClose`, `getLightboxDismissProgress`). `test/lightbox.test.ts` covers them.

## Zoomable View

`zoomable-view.ts` holds the decisions of Zoomable View, a component upstream does not have:
`ZOOMABLE_VIEW_DEFAULTS`, the reasons of a zoom and of a pan, the zoom one step away
(`getZoomableViewStepZoom`), the Viewport's `touch-action` (`getZoomableViewTouchAction`: one
finger is the page's while fitted, and a pinch the component does not take stays the browser's), the
fraction a Pan button moves (`ZOOMABLE_VIEW_PAN_STEP`) and the texts (`getZoomableViewLabels`,
`getZoomableViewPanLabel`, `getZoomableViewZoomText`). The maths and the keys are `pan-zoom.ts`'s.
`test/zoomable-view.test.ts` covers them.

## Prompt Input

`prompt-input.ts` holds the decisions of Prompt Input, a component upstream does not have: the
message, status, submit-mode and detail types, the texts (`DEFAULT_PROMPT_INPUT_LABELS`,
`getPromptInputLabels`, the key description by mode and platform), the key mode (`auto` is
`mod-enter` on a coarse pointer), `getPromptInputKeyAction` (send, stop, line break or nothing, and
never while an input method composes), the status from `submitAction`, the Submit's action and
availability, the history step (`stepPromptInputHistory`, ArrowUp only at the start, ArrowDown only
at the end, the draft kept) and its announcements.
`test/prompt-input.test.ts` covers them.

## Inline Completion

`inline-completion.ts` holds the decisions of Inline Completion, a component upstream does not have:
`INLINE_COMPLETION_DEFAULTS`, when a suggestion can be shown (`canShowInlineCompletion`: a caret at the
end of a focused, editable field with room under `maxlength`, no password, no composition and no open
popup) and asked for (`canRequestInlineCompletion`, the minimum length too), which edits are typing
(`isInlineCompletionTyping`: not a deletion, an undo or a value written from script), what an edit
leaves of a suggestion (`getInlineCompletionRest`: the rest while its next characters are typed, a
letter kept with its marks, or `null`), the text that fits (`fitInlineCompletion`: the first line in a
single-line field, cut at `maxlength` between characters, and nothing for spaces alone), the next word
(`getInlineCompletionWord`, by `Intl.Segmenter` where there is one), the keys
(`getInlineCompletionKeyAction`: Tab and the arrow toward the end of the line accept, with Ctrl, Cmd on
Apple systems, one word; Escape dismisses; nothing while an input method composes) and the texts
(`getInlineCompletionLabels`, `getInlineCompletionAnnouncement`, which names the keys once).
`test/inline-completion.test.ts` covers them.

## Image Compare

`image-compare.ts` holds the decisions of Image Compare, a component upstream does not have: the
value (`getImageCompareValue`, a percent clamped to 0..100 and rounded to `step`, 50 when not
finite), the layers' `clip-path` from `--image-compare-position` mirrored right to left, the styles
of the Root (one grid cell, `touch-action` across the axis), the layers, the Divider and the Handle,
the keys over Slider's (`getImageCompareKeyDownValue`: Left and Right mirrored in RTL, Down and Page
Down increasing when vertical), the value under a pointer over Slider's, the value text ("50
percent", `getAriaValueText` given "50%") and the warning for a Handle with no name.
`test/image-compare.test.ts` covers them.

## Phone Input

`phone-input.ts` holds the decisions of Phone Input, a component upstream does not have, over the
numbering data of `@hamur/phone-data`: the calling code of typed digits (`getPhoneInputCallingCode`),
the region of a shared code (leading digits, then the region's whole pattern, then the main region),
the trunk and international prefixes, the possible lengths and the hidden input's `pattern`, the
mask of an entry in Masked Input's syntax (international or national, grouped by the region's
formats, with the slots up to the longest possible length), the E.164 value with its details
(`lengthError`, `possible`), paste parsing, the flag and the country names and search through
`Intl`, and the static helpers `formatPhoneInput`, `parsePhoneInput` and `getPhoneInputCountries`.
`test/phone-input.test.ts` covers them on thirteen regions of the generated data.

## Availability Grid

`availability-grid.ts` holds the decisions of Availability Grid, a component upstream does not have.
The value is ranges of minutes per day (`AvailabilityRange`: a weekday or a date, `start` and an
exclusive `end`); `normalizeAvailabilityRanges`, `addAvailabilityRanges`,
`removeAvailabilityRanges`, `isSameAvailability` and `getAvailabilityFormValue` work on it without a
grid. `resolveAvailabilityGridModel` reads the options into days and rows (the same layout object
while they do not change), the intervals and the responses. Painting is a rectangle of slots
(`getAvailabilityRectangle`, `getAvailabilityBand`) with a direction (`getAvailabilityPaint`), and
`paintAvailability` changes only the minutes of its slots, so ranges the grid does not show stay.
Beside them: the state and attributes of a slot, the key map, the texts, the legend and the
warnings. No `Date`, clock or time zone is read. `test/availability-grid.test.ts` covers them.

Two modules are shared: `time-of-day.ts` (`parseTimeOfDay`, `toTimeOfDay`, `formatTimeOfDay`, with
Scheduler) and `heat-level.ts` (the levels of a heat scale and the values each covers, with Calendar
Heatmap).

## Bottom Navigation

`bottom-navigation.ts` holds the decisions of Bottom Navigation, a component upstream does not have:
`BOTTOM_NAVIGATION_DEFAULTS`, the collapse on scroll (`reduceBottomNavigationScroll`: the bar
collapses once the content moved away from the start, the top for `'down'` and the end for `'up'`,
by more than its height since the last change of direction and further than its height from the
start, by `reduceScrollDirection`; it expands on a move back past `BOTTOM_NAVIGATION_EXPAND_THRESHOLD`, at the start and at the
other end; `expandBottomNavigationScroll` after a focus, a press or a new active Link), the
on-screen keyboard (`isBottomNavigationKeyboardOpen`: an editable element has focus and the
VirtualKeyboard API reports a rect, the visual viewport is shorter than the layout viewport, or the
layout viewport is shorter than the largest at its width, by more than 60px; `null` while
pinch-zoomed), the arrow keys (`getBottomNavigationKeyTarget`, which is `getLinkRowKeyTarget` of
`link-row.ts`, shared with Section Nav: Right and Left swapped right to left, Home and End, no wrap) and the development warnings (two active Links, more than five Items, an
`<a>` without `href`, a Link with no name, a second Root). `test/bottom-navigation.test.ts`
covers them.

## Alphabet Index

`alphabet-index.ts` holds the rest of Alphabet Index, a component upstream does not have:
`ALPHABET_INDEX_DEFAULTS`, the texts (`getAlphabetIndexLabels`), the letter at a position on the strip
(`getAlphabetIndexItemAt`: the nearest one, so a pointer past an end stays on the last letter there), the
letter an empty one leads to (`resolveAlphabetIndexItem`: the next enabled one, else the previous), the
name of the Bubble's custom property and the development warning for an enabled letter without a section.
`test/alphabet-index.test.ts` covers them.

## Payment Card

`payment-card.ts` holds the decisions of Payment Card, a component upstream does not have:
`PAYMENT_CARD_BRANDS` (prefixes, lengths, gaps, code length and whether there is a check digit) and
`detectPaymentCardBrand`, which is certain once one brand is left or the digits hold the whole prefix
of every candidate, the longest winning; `isLuhnValid`; `getPaymentCardNumberModel`,
`getPaymentCardCodeModel` and `getPaymentCardExpiryModel` (the text, completeness, pattern and
whether a digit can follow); `parsePaymentCardExpiry` (`MM/YY`, `MM/YYYY`, `YYYY-MM`, `MMYY`,
`MMYYYY`, `YYYYMM`) and `getPaymentCardExpiryError`, which is given the current month; the edits
`editPaymentCardNumber`, `editPaymentCardCode` and `editPaymentCardExpiry`, on Masked Input's
`getMaskedInputEdit`, which keep the caret by its digit when the brand regroups the number, refuse a
text past the limit whole and drop no digit for a shorter limit; `fitPaymentCardDigits` and
`fitPaymentCardExpiry`, which keep every digit of a value from outside, so one that is too long is
invalid; `getPaymentCardInputEdit` (the edit behind an `input` without a cancelled `beforeinput`, read
from the caret the browser left); and the labels, `getPaymentCardBrandLabel` and
`getPaymentCardErrorMessage`. `test/payment-card.test.ts` covers them.

## List keys

`list-keys.ts` holds the arrow keys of a list whose items are all tab stops, one function for Sidebar's
Nav (`getSidebarNavIndex`), Bottom Navigation (`getBottomNavigationKeyTarget`) and Drill-down Menu:
`getListKeyTarget(key, index, count, axis, rtl)` gives the next and the previous index on
`VERTICAL_LIST_KEYS` or `HORIZONTAL_LIST_KEYS` (Left and Right swapped right to left), Home and End, with no wrap;
`isListKey` tells the keys of an axis. `test/list-keys.test.ts` covers them.

## Drill-down Menu

`drill-down-menu.ts` holds the decisions of Drill-down Menu, a component upstream does not have. Its one
state is the path, the values of the open levels below the root: `pushDrillDownMenuPath` opens a level
from the level its Trigger is in, `popDrillDownMenuPath` and `truncateDrillDownMenuPath` go back,
`getDrillDownMenuPosition` says where a level sits (`active`, `behind`, `ahead`) from the path alone, so
a server renders any depth, `getDrillDownMenuDirection` which way a change slides and
`getDrillDownMenuLeft` whose Trigger takes focus after it. `getDrillDownMenuKeyAction` maps a key to
opening, going back, Escape or a move, right to left included; `getDrillDownMenuLabels` fills the texts
and `getDrillDownMenuWarnings` gives the development warnings (two roots, a value given twice, a Level
in a Level, an unknown value in the path or on a Trigger, a value twice in the path, a Level with no Back).
A path with a value twice is read from its end, so Back and Escape agree.
`test/drill-down-menu.test.ts` covers them.

## Scroll direction

`scroll-direction.ts` holds the rules of a bar that hides while the reader scrolls away from the start,
shared by the components that have one: `createScrollDirectionState`, `reduceScrollDirection` (hidden
after more than `size` px of travel since the last change of direction, further than `size` from the
start; shown after `showThreshold` px back, at the start and, unless `showAtEnd` is `false`, at the
end; a changed scroll range is no travel, nor is the move of the position that scroll anchoring or the end
of a shorter range makes) and
`showScrollDirection` after anything else showed it. `test/scroll-direction.test.ts` covers them.

## Sticky

`sticky.ts` holds the decisions of Sticky, a component upstream does not have, and of the layers that
share a scroll container: `STICKY_DEFAULTS`, the names of the variables and marks, what a layer covers
(`getStickyExtent` pinned, `getStickyCover` now, `getStickyTotal` for a side: the largest extent),
the inset with every earlier layer in view (`getStickyReservedInset`), the tests `isStickyStuck`,
`isStickyOverflowing`, `isStickyTargetPassed` and `isStickyInView`, and the scroll padding
(`getStickyScrollPadding`). `STICKY_CSS` is the style element an adapter renders with the CSP nonce: it
drops the scroll padding of a container while one of its own layers, or a popup in a portal, holds
focus, since a browser otherwise scrolls the page to an input inside or over a pinned header. `test/sticky.test.ts` covers them.

## Color Mode

`color-mode.ts` holds the decisions of Color Mode, the light, dark or system choice of a document,
which has no part: the options and their defaults (`COLOR_MODE_DEFAULTS`, `getColorModeSettings`),
`parseColorModePreference`, `resolveColorMode` (`forcedMode` over the choice, the choice over
`defaultPreference`, `system` through the system's mode), and for a server `readColorModeCookie` and
`getColorModeRootAttributes`, the `class`, `style` and data attributes of `<html>` as HTML strings.
The mode of `system` is unknown there, so only `data-color-mode-preference` is written for it. A
`style-src` policy without `'unsafe-inline'` drops the `style` attribute; the script and the store
write it from script. `cookie.ts` reads and writes the cookie, also Sidebar's.
`test/color-mode.test.ts` covers them.

## Header

`header.ts` holds the decisions of Header, a component upstream does not have: `HEADER_DEFAULTS` and
`HEADER_SCROLL_POLICIES`, the policies that hold for the order of the Rows and the way the Root is pinned
(`getHeaderPolicies`: only leading Rows of a sticky Root are static), the static height, the travel before
the Rows hide, the shift of each Row and what the compact ones are smaller by (`getHeaderLayout`),
`isHeaderRowCompact` (past the height of the Row, back only where the Root pins) and the development
warnings (`getHeaderWarnings`, `HEADER_ROW_ERROR`). Hiding is `reduceScrollDirection` with
`showAtEnd: false`. `HEADER_CSS` is the style element an adapter renders with the CSP nonce, in place of
`STICKY_CSS`, which it holds: its own rules put moved Rows back while focus is in the header, and static
ones while it is in one of them, before the browser scrolls the page to a control that is painted above the
edge. `test/header.test.ts` covers them.

## Announcement Banner

`announcement-banner.ts` holds the decisions of Announcement Banner, a component upstream does not have:
`ANNOUNCEMENT_BANNER_DEFAULTS`, the order of the messages (`getAnnouncementBannerQueue`: the higher
`priority` first, ties as given), the one to show (`getAnnouncementBannerCurrent`: the first that is not
dismissed and has an Item, or the one that holds focus while it is still there), the dismissed ids (added,
reset, and stored as a JSON array of the newest `ANNOUNCEMENT_BANNER_DISMISSED_LIMIT`; a value that is not
a list is ignored, and a stored id does not hide a message that is not `dismissible`), and
`readAnnouncementBannerStorage`, with which a server reads them from the `Cookie` header.
`isAnnouncementBannerArrival` tells whether the Status says a message: one that came after hydration, once,
not one that waited behind a dismissed one or that a reset brought back. The labels and the development
warnings (an entry without an Item, an Item without an entry, two entries with one `value`, no Status)
are here too. `test/announcement-banner.test.ts` covers them.

## Section Nav

`section-nav.ts` holds the decisions of Section Nav, a component upstream does not have:
`SECTION_NAV_DEFAULTS`, the Indicator's variables (`SECTION_NAV_INDICATOR_CSS_VARS`, `--active-link-*`, over
Tabs' `getIndicatorRenderState`), the logical sides the row overflows (`getSectionNavEdges`, with the
tolerance of `scroll-edges.ts`), when it scrolls to the active Link (`getSectionNavScrollBehavior`: at once
for the first one and a resized row, as the CSS says for another active Link, and not for a label that
changes while the reader has scrolled that Link away) and the development warnings (two active Links, a Root
or a Link with no name, an `<a>` without `href`). The keys are `link-row.ts`. `test/section-nav.test.ts`
covers them.

## Log

`log.ts` holds the decisions of Log, a component upstream does not have: `LOG_DEFAULTS`, the texts
(`DEFAULT_LOG_LABELS`, `getLogJumpLabel`, `getLogAddedLabel`; `added` is a text with `{count}` or a
function that chooses one), what a changed list says (`diffLogItems`: the items after the last known
one arrived, those before it are history or an insertion, items taken out after one that stays are
`dropped`, unless new ones stand in their place between the same neighbors (`replaced`), the oldest are
`trimmed`, also behind a first item that stays while others are added, and a list with no known item left is a `reset`), the messages of a
batch (`getLogAnnouncements`: each text up to the limit, else the count, which is also said when a
text cannot be read), `LOG_IGNORE_ATTRIBUTE` (`data-log-ignore`) and the development warnings.
`test/log.test.ts` covers them.

`follow.ts` is the follow state machine, apart from Log so other components keep a scroller at its
end or at an element with it. `reduceFollow` steps from one reading (`position`, `target`, `max`) to the
next: the reader's scroll releases it once they are past `threshold` since they were last at the
target, however slowly and less what they scrolled back toward it, and a size change never does, nor the position the browser clamps when the
content shrinks. With `reattach` an arrival at the target follows again; a target the app released
while there stays released. `getFollowElementTarget` is the position that shows an element, the
current one while it is fully in view. `test/follow.test.ts` covers it.

## Voice Recorder

`voice-recorder.ts` holds the decisions of Voice Recorder, a component upstream does not have: the
types, `VOICE_RECORDER_DEFAULTS`, the state machine of one take (`reduceVoiceRecorder`, from the
request to the delivered take; `recorded` is `idle` with a value, `getVoiceRecorderStatus`), its
error (`getVoiceRecorderError`, `getVoiceRecorderRequestError` for what the microphone request
rejects with, `getVoiceRecorderSupport` for a browser that cannot record), which buttons do nothing
(`isVoiceRecorderButtonUnavailable`), the clock that leaves out the pauses and what is left of the
limit and to its warning (`getVoiceRecorderLimit`), the level of a block of samples, the bounded
peaks of a take of any length (`VoiceRecorderPeaks`), the bars, the slide of a held press
(`getVoiceRecorderSlide`, mirrored right to left), the first format of a list the browser records,
the file name by type, and the texts: the labels, names, announcements, errors and times. It never
reads the DOM or the clock. `test/voice-recorder.test.ts` covers them.

`device-errors.ts` is `DeviceErrorCode`, the errors every component that uses a device shares.
`hold-or-latch.ts` is what the end of a held press means (`getHoldEndAction`): a release after
`HOLD_OR_LATCH_DELAY` stops, a sooner one, or one before the capture runs, leaves it on, and each
component says what an interruption does. `test/hold-or-latch.test.ts` covers it.

## Reasoning Disclosure

`reasoning-disclosure.ts` holds the decisions of Reasoning Disclosure, a block that opens while output
streams in: `REASONING_DISCLOSURE_DEFAULTS`; the policy (`reduceReasoningDisclosure`: a run opens the
block, and once it is done asks to close it after the delay, only if a run opened it, it is still open
and the reader has not chosen; `error` leaves it open; a `choice` stays for good; an opening the app
canceled or did not follow is not undone); the delay (`getReasoningDisclosureCloseDelay`, `null` past
`TIMER_MAX_DELAY`); the clock (`startReasoningDisclosureClock` on the monotonic time, moved back by
`startedAt`, `getReasoningDisclosureElapsed`, `getReasoningDisclosureTickDelay`); the time to show
(`getReasoningDisclosureTime`: `duration`, else the measured one) and its text in whole seconds rounded
up, with Timer's formatter; the message at the end of a run (`getReasoningDisclosureMessage`), the labels
and the development warnings. `REASONS.runStart` and `REASONS.runEnd` are its own.
`test/reasoning-disclosure.test.ts` covers them.

## Message Thread

`message-thread.ts` holds the decisions of Message Thread, a component upstream does not have, made on
Log: `MESSAGE_THREAD_DEFAULTS`, the texts (`DEFAULT_MESSAGE_THREAD_LABELS`: Log's, with `{author}`,
`{text}`, `{branch}` and `{count}` as placeholders) and the rows of a list of messages.
`getMessageThreadRows` puts a `date` row before the first message of each day of the `timeZone`, one
`unread` row before `unreadId`, and says of each message whether it starts and ends a group: the same
author, no more than `groupGap` after the message before, on the same day, with no unread row between.
Row keys are `message-<id>`, `date-<YYYY-MM-DD>` and `unread`. `getMessageThreadDate` and
`getMessageThreadTime` write a date with its `datetime` ("Today" and "Yesterday" when `now` is known and
the app gives no `format`; `now: null` is the server and the first client render, in `en-US` and UTC
unless `locale` and `timeZone` are given; a `format` is written in that zone, whatever it names itself).
`isMessageThreadMessageKey` tells a message's row by its key, the app's own keys included. The rest: the arrow keys, Home and End
(`getMessageThreadKeyTarget`, no wrap), the branches (`clampMessageThreadBranch`,
`getMessageThreadBranchCount`, `isMessageThreadTailReplaced`: whether a change of the list is another
branch's replies in place of the ones after a message) and the development warnings (a repeated
`messageId`, a message with no name, an announced one with no Body, and Log's in the thread's words).
`test/message-thread.test.ts` covers them.

## Link Card

`link-card.ts` holds the decisions of Link Card, a surface that follows its link:
`getLinkCardPress(facts)` gives `click` (a primary click, whatever its modifiers), `open` (an
`auxclick` of the middle button) or `ignore` (prevented, not on the surface, on a control, with
text selected, or no `href`), `getLinkCardOpenFeatures(rel)` the features of the new tab
(`noopener`, and `noreferrer` when the link asks for it), and the warning about a second Link.
`isModifiedClick(event)` (`events.ts`), a modifier key or a button other than the primary one, is
shared with Pagination and Skip Nav Link. `test/link-card.test.ts` covers them.

## Camera Capture

`camera-capture.ts` holds the decisions of Camera Capture, a component upstream does not have: the
status (`reduceCameraCapture`: `idle`, `starting`, `live`, `captured`, `error`, the same object for an
event that does not apply), which parts each status shows (`isCameraCapturePartShown`) and where focus
goes (`getCameraCaptureFocusTarget`), the error codes (`getCameraCaptureError`: `DeviceErrorCode` of
`device-errors.ts`, `interrupted` and `failed`), what the camera is asked for
(`getCameraCaptureConstraints`), the mirroring (`isCameraCaptureMirrored`), the photo's file name
(`getCameraCaptureFileName`), the codes that are new in the frame (`trackCameraCaptureCodes`: a value
is forgotten after two results in a row without it) and the texts (`getCameraCaptureLabels`).
`test/camera-capture.test.ts` covers them.

## Loading Overlay

`loading-overlay.ts` holds the decisions of Loading Overlay, a component upstream does not have:
`LOADING_OVERLAY_DEFAULTS`, the timing (`reduceLoadingOverlayTiming`: `waiting` from `loading` until
`delay`, `shown`, and `holding` from the end of the load until `minDuration`; loading again while held
keeps the overlay and its clock, and while the overlay exits shows it at once; one the server rendered
is not held), the time to its next change (`getLoadingOverlayWait`), `isLoadingOverlayBlocked`, the
announced texts (`getLoadingOverlayLabels`) and the development warnings (no Content, no Overlay, an
Overlay inside the Content). `test/loading-overlay.test.ts` covers them.

## Save Bar

`save-bar.ts` holds the decisions of Save Bar, a component upstream does not have: `SAVE_BAR_DEFAULTS`,
the texts (`DEFAULT_SAVE_BAR_LABELS`, `getSaveBarLabels`), the comparison of a form's submitted values
with those it was last saved with (`getSaveBarValues`, by name and in order, a file by its name, size
and time; `areSaveBarValuesEqual`), `mergeSaveBarValues` for one call over several forms, the state
(`reduceSaveBar`: `dirty`, `pending` and `failed`, which stays until the next save, discard or change;
`isSaveBarShown`), what the status region says of a change of it (`getSaveBarStatus`) and the
development warnings. `test/save-bar.test.ts` covers them.

A Form has one hook for it, `FormFollower` in `form.ts`: `api.follow(follower)` runs `submitAction`
through the follower, asks it before the focus moves to an invalid field, and asks it whether an
error stays when its field changes. Without a follower a Form does what it did.

## Rolling Number

`rolling-number.ts` holds the decisions of Rolling Number, a component upstream does not have:
`ROLLING_NUMBER_DEFAULTS`, the places of a value (`getRollingNumberView`: the parts of
`formatToParts`, with the digit run apart from what is before and after it, an integer digit keyed by
its distance from the decimal separator, a group separator by the digits after it, a fraction digit by
its distance on the other side), the direction (`getRollingNumberDirection`) and the steps of a roll:
`rollRollingNumber` puts the new glyph beside the old one in each digit that differs, two at most, and
keeps the digits that are no longer there, and the separators among them, on their way out;
`startRollingNumber` takes the starting style away a frame later; `finishRollingNumberDigit` drops a
digit's old glyph once it has left. A text that holds bidi controls or right-to-left letters is
`plain`: one text, with no digits and no movement, since its order is worked out over the whole string.
`test/rolling-number.test.ts` covers them.

## Swipe Actions

`swipe-actions.ts` holds the decisions of Swipe Actions, a component upstream does not have: the
defaults, the logical sides as physical offsets (`getSwipeActionsSign`, `getSwipeActionsRest`), what a
drag shows (`getSwipeActionsDrag`: it follows the pointer up to the width of the side, or of the Root
with a full swipe action, and resists past that, toward a side without Actions and past the closed
position of an open row), where a release settles (`getSwipeActionsRelease`: a flick by its direction,
else past half of the width; a full swipe action runs by distance only, from `fullSwipeThreshold` of the
Root and at least 30px past the side, and not on a flick back), the edge margin left to the browser's
back gesture and the development warnings. `test/swipe-actions.test.ts` covers them.

`swipe.ts` has what every swipe shares: `SWIPE_AXIS_LOCK_SLOP` and `SWIPE_AXIS_LOCK_BIAS` with
`getSwipeAxisLock` (the axis a drag belongs to), `SWIPE_FLICK_VELOCITY` and `SWIPE_FLICK_DISTANCE`.
Drawer's and Lightbox's constants are aliases of them.

## Animated Image

`animated-image.ts` holds the decisions of Animated Image, an animated GIF, WebP, APNG or AVIF with a
button that stops it: the change an event asks for (`getAnimatedImagePlaybackChange`: a press, the
actions, reduced motion at the start and later; nothing starts it but the user or the app), the
PlayControl's `aria-label` (`getAnimatedImagePlayControlLabel`), what the `img` loads
(`getAnimatedImageSource`: `stillSrc` in place of the whole source set while stopped,
`getAnimatedImageSrcSet` for the reduced-motion `source`), when the canvas shows and the `img` is
transparent (`isAnimatedImageStillVisible`, `isAnimatedImageHidden`: stopped, it never shows the
animation), the canvas size (`getAnimatedImageStillSize`, with `getAnimatedImageDensity` for a `srcset`) and the
development warnings. `test/animated-image.test.ts` covers them.

## List Detail

`list-detail.ts` holds the decisions of List Detail, a list and the item picked from it, side by side
or one at a time: the pane a value shows (`getListDetailView`), the direction of the last change
(`getListDetailActivationDirection`: `forward` into an item, `backward` to the list), whether the panes
are stacked from what is painted (`getListDetailStacked`: one of the two, and `null`, no answer, for a
hidden Root), the pane focus moves to (`getListDetailFocusMove`: stacked, the one that is shown; side
by side, only when a change took the focused element away) and the warning about a missing pane.
`test/list-detail.test.ts` covers them.

## Active section

`active-section.ts` holds the rules of a list that marks the section the reader is in, for the
components that have one. `getActiveSectionPosition` is the scroll position a jump to a target ends at,
and `getActiveSection` picks the current target at a scroll position as CSS Overflow 5 does for scroll
markers: the last one reached, a next one early once its own is over half a scrollport behind, and the
targets too near an end of the range to be reached spread over the last eighth of a scrollport. Chrome's
`:target-current` differs in two places: it takes the nearer target where the next is within half a
scrollport, and the last where nothing scrolls. The pin holds the target of a jump:
`createActiveSectionPin`, `settleActiveSectionPin` once the scroll is quiet and
`scrollActiveSectionPin`, which releases it at the next scroll that is not scroll anchoring.
`isActiveSectionPushed` tells a section that only its own mark in the list moved.
`resolveScrollInset` reads a computed `scroll-padding` or `scroll-margin`.
`test/active-section.test.ts` covers them.

## Table of Contents

`table-of-contents.ts` holds the rest of Table of Contents, a component upstream does not have:
`TABLE_OF_CONTENTS_DEFAULTS`, the texts (`getTableOfContentsLabels`), the `id` a link points to
(`getTableOfContentsValue`: its fragment, decoded) and the development warnings (a missing section, two
Links to one). `test/table-of-contents.test.ts` covers them.

## Truncated Text

`truncated-text.ts` holds the decisions of Truncated Text, a component upstream does not have:
`TRUNCATED_TEXT_DEFAULTS`, whether a text is cut (`isInlineOverflowing`: the width of the text
against the width of its box, with `TRUNCATED_TEXT_TOLERANCE`, because `scrollWidth` and
`clientWidth` are rounded and hide a cut under a pixel; `isBlockOverflowing`: for more than one
line, at least half a line is hidden), the two runs of a middle cut (`splitTruncatedText`: the last
`endLength` graphemes and the rest, each tab or line break shown as one space so an offset in the
runs is an offset in the text), the inline styles (`getTruncatedTextStyle`,
`truncatedTextRunStyles`) and the development warnings
(`canTruncateText`: a computed style that cannot cut; a middle cut without a string; `lines` with a
middle cut). `test/truncated-text.test.ts` covers them.

## Calendar Heatmap

`calendar-heatmap.ts` holds the decisions of Calendar Heatmap, a component upstream does not have:
the data and value types, `CALENDAR_HEATMAP_DEFAULTS`, the texts (`DEFAULT_CALENDAR_HEATMAP_LABELS`,
`getCalendarHeatmapLabels`, `getCalendarHeatmapDayText`, `getCalendarHeatmapGridLabel`), the
warnings, the range (`getCalendarHeatmapRange`: the year that ends on `end`, else on `today`), the
levels (`getCalendarHeatmapStats`, `getDefaultCalendarHeatmapLevel`, `getCalendarHeatmapLevel` with
`getLevel` rounded and clamped, `getCalendarHeatmapLegend` for the values each level covers, `empty` for one none reaches),
`resolveCalendarHeatmapModel` over Calendar's model (its key map, selection and status texts), the
layout (`getCalendarHeatmapLayout`: weeks, months with their span, weekdays and the body's rows in
either orientation), the tab stop, the cell, header and grid attributes and
`getCalendarHeatmapCalendarKey`, which transposes the arrow keys for the horizontal grid.
`test/calendar-heatmap.test.ts` covers them.

## Search Field

`search-field.ts` holds the decisions of Search Field, a component upstream does not have
(`docs/design/log/search-field.md`): `getSearchFieldInputProps` (`type` `text` with
`role="searchbox"`, no role for `type="search"`, and `inputMode` and `enterKeyHint` `search`,
`autoComplete`, `autoCapitalize` and `autoCorrect` `off` and `spellCheck` `false` unless the app
gives them), `getSearchFieldKeyAction` (`'clear' | 'search' | 'none'` from the key, the composing
test, the committed value, read-only, disabled and whether `onSearch` is given),
`isSearchFieldClearVisible` (the composing or committed value not empty and not read-only),
`getSearchFieldClearProps` (`tabIndex` -1, `aria-controls`, the `labels.clear` name unless the app
names it, `visibility: hidden` while hydrating, a click that clears unless disabled, read-only or
empty), the state of the Root, Clear and Icon, the texts (`DEFAULT_SEARCH_FIELD_LABELS`,
`getSearchFieldLabels`), `SEARCH_FIELD_CLEAR_IN_LABEL_WARNING`, `createSearchFieldChangeDetails`
(`none`, `clear-press`, `escape-key`, `form-reset`) and `createSearchFieldSearchDetails`
(`keyboard`). `SEARCH_FIELD_DEFAULTS` is in `spec/search-field.ts`. `test/search-field.test.ts`
checks the props, the key action, the Clear's presence, the labels and the details.

## Search Highlight

`search-highlight.ts` holds the decisions of Search Highlight, a component upstream does not have:
`SEARCH_HIGHLIGHT_DEFAULTS`, the texts (`DEFAULT_SEARCH_HIGHLIGHT_LABELS`,
`getSearchHighlightCountText` "3/12", `getSearchHighlightResultsText` "12 results",
`getSearchHighlightAnnouncement` "3 of 12: the text around it"; `results` and `announcement` may be
functions, an empty text is not announced), whether a query is searched
(`isSearchHighlightQuery`), the next match (`getSearchHighlightStep`, `-1` past an end without
`loop`), the one that stays current when the content changes (`getSearchHighlightNearest`) and the
rendered match that stands for one of a row's data (`getSearchHighlightOrdinal`). The reasons `query`
and `content` are in `reasons.ts`. `test/search-highlight.test.ts` covers them.

`text-match.ts` finds a query in any text. `findTextMatches(text, query, options)` returns
`[start, end]` offsets of the text as given, whatever folding does to its length: case in `locale`
(`toLowerCase` without one), and accents, but not the marks that make another letter (Indic vowel
signs, kana voicing). A run of whitespace equals one space, a soft hyphen is passed, matches do not
overlap, and none ends inside a grapheme. `wholeWord` asks `Intl.Segmenter`, so it knows the words of
scripts without spaces. No match crosses `TEXT_BREAK`, which dom's text walk puts between blocks.
`createTextMatcher(options)` gives the same to many queries and texts, and prepares once.
`getTextMatchContext` is the text around a match in its block. `test/text-match.test.ts` covers both.

## Tour

`tour.ts` holds the decisions of Tour, a component upstream does not have
(`docs/design/log/tour.md`): the step model (`getTourStepIndex`, `getTourStepInfo`,
`getAdjacentTourStepIndex`, `getTourStartStepId` with the order requested, controlled,
`defaultStep`, first; `getTourStepAfterListChange` with the next remaining step, then the previous
one, then none; `getTourDirection`, `getTourStepValue`, `getTourDuplicateStepIds` and the
`Base UI:` duplicate-id warning), `resolveTourMissingTarget` (`skip`, `center`, `close`, `keep`),
the texts (`DEFAULT_TOUR_LABELS`, `getTourLabels`, `getTourProgressText`, `getTourStepLabel`,
`getTourNextText`), the geometry (`getSpotlightRect` with padding and the viewport clamp,
`resolveSpotlightRadii` for a number, per-corner object or `'auto'` corners plus the padding,
clamped to half the shorter side; `getSpotlightPath`, an even-odd `path()` of the viewport with
the rounded hole; `getSpotlightCssVars`, `isSameTourHole`), the arrow-key map with rtl
(`getTourKeyAction`, `TOUR_COMPOSITE_ROLES`), the props of the Backdrop and
Spotlight, `getTourBlocker` (the internal backdrop's `clip-path` for each modal value) and
`createTourStepChangeDetails` (`index` and `count`). The reasons `complete`, `skip-press` and
`target-missing` are new in `REASONS`; `TOUR_DEFAULTS` is in `spec/tour.ts`. `test/tour.test.ts`
checks the step model, the list change, the labels, the path, the radii and the keys.

## Date ranges

`formatDateRange(formatter, start, end)` (`date.ts`) is the one place a range of dates is formatted:
`formatRange` with U+2009 and U+202F written as plain spaces, since ICU builds differ on them and a
server-rendered heading must equal the hydrated one, or `start – end` without `formatRange`.
`formatYearRange`, `formatMonthRange` and the Scheduler heading use it.

## Calendar and picker root rules

The rules every adapter's calendar and picker Roots share for the month and year units
(`docs/design/log/month-year-picker.md`, "Root rules into core and dom"). `calendar`:
`getCalendarInitialPage` (a day root's first month, a month or year root's first year),
`getCalendarDefaultView`, `isCalendarValueWithoutHandler`, `getCalendarHighlightedValue`,
`getCalendarValidationValue` (a month or year range validates its `start/end` form value), the Cell
and part states (`CalendarCellPartState`, `INERT_CALENDAR_CELL_PART_STATE`,
`INERT_CALENDAR_PERIOD_PART_STATE`, `calendarCellStateAttributes`, `getCalendarDayCellPartState`,
`getCalendarPeriodCellPartState`) and `getCalendarPeriodText`. `datePicker`:
`resolveDatePickerValueProp`, `getDatePickerInitialPage`, `getDatePickerOpenPage` and
`getDatePickerFollowPage` (each the one page key to set, or `null`), `getDatePickerViewReset` with
the unit, `getDatePickerFieldToday` and `getDatePickerCalendarProps` (what the popup calendar takes
by unit). `test/calendarRootRules.test.ts` and `test/datePickerRootRules.test.ts` cover them.

## Wheel Picker

`wheel-picker.ts` holds the decisions of Wheel Picker: the item a column shows for a value
(`getWheelPickerIndex`: the first enabled one without a value, and when the items lost it the one at the
same index, else the last, passing over disabled ones), the item a scroll position rests on
(`getWheelPickerRestIndex`: the nearest row, then the nearest enabled one the way the column moved),
where a key goes (`getWheelPickerKeyTarget`, never past an end; a page is `getWheelPickerPageSize`, the
rows in view less one), what typing matches (`matchesWheelPickerLabel`, with or without the leading
zeros), which label names which column (`pairWheelPickerLabels`), and the styles of the parts from
`--wheel-picker-item-height` and `--wheel-picker-visible-count`. `test/wheel-picker.test.ts` covers them.
