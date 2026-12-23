# @hamur/ui-svelte

Svelte 5 (runes) adapter of the framework-agnostic `@hamur/ui-core` and `@hamur/ui-dom`. Components are real `.svelte` files. Ported: Switch, Checkbox, CheckboxGroup, Radio, RadioGroup, ToggleGroup, Field, Fieldset, Form, Dialog, Menu (with the filter parts), ContextMenu, Menubar, Avatar, Progress, Meter, NumberField, Slider, OTPField, Toolbar, Tabs, Accordion, ScrollArea, PreviewCard, Drawer, Toast, NavigationMenu, Select, Combobox, Autocomplete, Collapsible, DirectionProvider, CSPProvider, useRender, useMediaQuery, Splitter, Breadcrumb, PasswordInput, Tour, SearchField, ImageCropper, SignaturePad, Composite, FocusTrap, MeterGroup, ProgressGroup, AngleSlider, Clipboard, Virtualizer, QrCode, Timer, FloatingPanel, Marquee, SegmentGroup, MediaPlayer, MentionInput. Scheduler, CurrencyInput, MonthCalendar, MonthRangeCalendar, YearCalendar, YearRangeCalendar, MonthField, YearField, MonthPicker, MonthRangePicker, YearPicker, YearRangePicker.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

```svelte
<script>
  import { Switch } from '@hamur/ui-svelte/switch'
</script>

<Switch.Root class="switch" onCheckedChange={(checked, details) => {}}>
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

Each part folder exports `index.ts` (`import { Switch } from '.../switch'`) and `index.parts.ts` (`import * as Switch from '.../switch/index.parts'`). Part names match upstream (`Switch.Root`, `Field.Control`, `Fieldset.Legend`).

## Install

```sh
npm install @hamur/ui-svelte svelte
```

`@hamur/ui-core` and `@hamur/ui-dom` install with it.

## Generic renderer (M13)

A part reads its props through one `$derived` per prop change (`memo` in `primitive.svelte.ts`); the cost of a mount is in `docs/design/log/as-built/661.md`.

`src/internals/primitive.svelte.ts` and `Part.svelte` render any primitive of
`@hamur/ui-core/primitive` (decision 74; 01 · The primitive, "As built (BN-436)"). The parts of
a component on its primitive are `.svelte` templates written by
`bun scripts/ui/gen-parts.ts <id> --framework svelte` from the descriptors (`--check` fails when one
is out of date): a root takes the primitive's options with a `$bindable` for each controlled one, a
part takes its slot's props, and both render `<Part {part} tag="..." />`. Differences from the
other frameworks:

- Presence (decision 86) is one generated component (`presence/parts/PresenceRoot.svelte`, a primitive
  with one slot and no root renders the root and the part together) exported as `Presence`;
  `presence/types.ts` holds its public types. The renderer passes `flushSync` from `svelte` and
  `hydrating` from `useIsHydrating`. `usePart` binds a slot a capability lists in `slots` with
  `presence: false` and, for a part that is not a popup's and whose binding is `watching`, calls
  `unbind.update` after every evaluation of it from a nested effect (the `watchProps` listeners run
  once the DOM is patched).
- Separator (BN-465) is the generated `Root` (`separator/parts/SeparatorRoot.svelte`) exported as
  `Separator`; `separator/types.ts` holds its public types for the docs check. `OTPField.Separator`
  is the same component. `getSeparatorProps` stays in core for Toolbar and Splitter.
- Button (BN-466) is the generated `Root` (`button/parts/ButtonRoot.svelte`) exported as `Button`;
  `button/types.ts` holds its public types for the docs check. `Part.svelte` gives a part rendered as
  its default `button` tag, with no `render`, `type="button"` unless the author sets one.
- Input (BN-467) is the generated `Root` (`input/parts/InputRoot.svelte`) exported as `Input`;
  `input/types.ts` holds its public types for the docs check. `bind:value` works (the controlled
  descriptor's `$bindable`). `Field.Control` is the generated Input (BN-475).
- Toggle (BN-468) is the generated `Root` (`toggle/parts/ToggleRoot.svelte`) exported as `Toggle`;
  `toggle/types.ts` holds its public types for the docs check. `bind:pressed` works. The
  `toggleParent` capability is `toggle/toggleParent.svelte.ts` (the generated root calls
  `useToggleParent`): it links the enclosing ToggleGroup's instance (`setGroup`) and writes
  `setParent`; a toggle in a group in a Toolbar joins the Toolbar's roving focus through the group.
- Avatar (BN-469) is generated parts (`avatar/parts/`: `Root`, `Image`, `Fallback`) exported as
  `Avatar`; `avatar/types.ts` holds the public types for the docs check. The `avatar` capability is
  `avatar/avatarParts.svelte.ts`: the Image calls the primitive's `mountImage()` and `image()` (again
  when a source prop, `keepMounted` or `render` changes), the Fallback `fallback()` (again when
  `delay` changes), and the Image maps `srcset`, `crossorigin` and `referrerpolicy` onto the camelCase
  slot props and adds an empty `alt`. The status, preload, reports, enter and exit and the delay
  timer are the primitive's. `usePart` leaves out an attribute the slot does not write, so a `render`
  element keeps its own.
- Progress and Meter (BN-470) are generated parts (`progress/parts/`, `meter/parts/`: `Root`, `Track`,
  `Indicator`, `Value`, `Label`) exported as `Progress` and `Meter`; `types.ts` holds the public types
  for the docs check and `Progress.Status` is appended to `index.parts.ts` (`svelte.exports`). Two
  components are the parts' children (`svelte.content`): `internals/RangePresentation.svelte` renders
  the Root's children and the hidden `x`; `ProgressValueText.svelte` and `MeterValueText.svelte` render
  the Value's text from `getProgressValueChildren` / `getMeterValueChildren` with `resolveFormatLocale`
  (the part hydrates on its own), and call the `children` snippet with the formatted and raw value,
  re-evaluated through `useSelect`, which now also passes the instance's options to `select`.
  `useSelect` runs its selector untracked where the instance notifies it (inside whichever effect
  changed the instance), and `usePrimitive` keeps the instance in an untracked effect, so a Svelte
  prop a selector reads never makes another effect run again, and only an unmount destroys the
  instance (BN-536 and BN-537 fix-up).
- Popover (BN-442) is generated parts on the renderer's popup capability: `internals/primitive-popup.svelte.ts`
  (Root with the floating tree and `handle.attach`, a Trigger that follows a handle's instance and
  binds again in one effect, Portal into its container with the outside focus guards, Popup, a
  Viewport with no Positioner) and `internals/primitive-popup-anchored.svelte.ts` (batch 68: the
  anchored popups' Root, which reads the direction provider, the Positioner, and the Popup and
  Viewport that check they are inside it; a Dialog's entry holds none of it) and `internals/PopupPortal.svelte`. `popover/context.ts` keeps the
  `usePopoverRootContext` adapter (`use`, `select`, `setOpen`, `context`) that Date Picker, Week
  Picker, Cascader, Color Picker and Tree Select read. A popup's parts tell the runtime after each
  render (`unbind.update`), and a discrete event on a Trigger flushes Svelte before its microtasks,
  as React's event commit does. A popup's own listeners (`bindPart`'s `listen` option) sit on the
  popup's root node and run after Svelte's delegated handlers, so a nested old-glue Dialog's
  Escape on a trigger inside the popup closes the Dialog and stops the event before the Popover
  sees it; a Root woken by `open` builds its runtime at once, so a trigger-less Popover renders.
- Popconfirm (decision 87) is generated parts on the same popup capability as Popover
  (`popconfirm/parts`, from `popconfirmPrimitive`; `gen-parts.ts` lists it in `COMPONENTS`), with
  `popconfirm/types.ts` for the public types. It has no Viewport, Backdrop or Close; Cancel and
  Confirm are generic parts, and `onConfirm` is a plain Root prop whose return value the dom
  runtime awaits. The Trigger takes no `openOnHover`, `delay` or `closeDelay`: a stray one falls
  into the spread as an attribute and does nothing. No line in the renderer.
- Truncated Text (not in upstream) is generated parts over `truncatedTextPrimitive`
  (`truncated-text/parts`). `truncate="middle"` needs the Text's `text` prop, because a snippet's
  string cannot be read; `TruncatedTextTextContent.svelte` renders the two runs.
- Spotlight (BN-541, decision 88) is generated parts over `spotlightPrimitive` (`spotlight/parts`, the
  `spotlight` target of `gen-parts.ts`; types in `spotlight/types.ts`): Dialog's nine parts on the
  `dialog` family, so a Spotlight inside a Dialog nests. Its Popup renders its children inside
  `SpotlightCommand.svelte`, which makes the command instance (`spotlightCommandPrimitive`, name
  `autocomplete`, the `combobox` family) from the options dom's `createSpotlightCommandOptions` gives
  it, as an Autocomplete Root does (`useRootOptions`, `useRootLink`, the hidden inputs). The Input,
  List, Group, GroupLabel, Collection and Empty are the Combobox's components behind a Spotlight
  wrapper of the same name (`SpotlightInput.svelte` and its kin), and Separator is Listbox's; a part
  outside its Root throws Spotlight's error: the generated parts call `useSpotlightRoot` (the
  `guard` of the `spotlight` target) and the parts below the Popup `useSpotlightCommand`
  (BN-610). Item adds
  `closeOnClick` and Status takes `delay` and renders its children only while `settled`
  (`spotlightParts.svelte.ts`). No line in `internals/primitive*`: the hotkey, the item press, the
  query reset and the warnings are dom's.
- Tooltip and PreviewCard (BN-479) are generated parts on the same capability (`tooltip/parts`,
  `tooltip/provider`, `preview-card/parts`; types in `types.ts`). Tooltip's popup is outside the
  floating tree (`tree: false`): `usePopupRoot` gives the runtime the enclosing tree, if any, and
  `usePopupPositioner` passes no `nodeId`. `Tooltip.Provider` is the generated root of
  `tooltipProviderPrimitive` (`tooltip-provider` in `gen-parts.ts`'s `SHARED_MODULES`), and the
  Trigger's `provider` slot prop is the nearest one, read by `tooltip/tooltipParts.svelte.ts`
  (`hooks.trigger`). A Trigger of a handle registers its element in the handle
  (`registerTrigger`), so an open by id finds it before it binds to the root. A part given
  another part's props through `render` keeps both bindings (a `Popover.Close` rendered as a
  `Tooltip.Trigger`). `PreviewCard.Trigger` types the `<a>` attributes it renders (`href`,
  `target`, `rel`, `download`). The viewport's current container is `data-current=""`, as
  upstream's and Popover's, not `"true"`.
- Dialog and AlertDialog (BN-480) are generated parts on the same capability (`dialog/parts`,
  `alert-dialog/parts`; types in `dialog/types.ts` and `alert-dialog/types.ts`). The roots of the
  family nest (`nest: 'dialog'`): `provideInstance` keys a root by `familyOf(primitive)`, so
  AlertDialog's Root and Trigger are generated from `alertDialogPrimitive` (`SHARED_MODULES` in
  `gen-parts.ts`) and its other parts are Dialog's (`skip` and `exports` in its `SVELTE_PARTS`
  entry). The Root gives the runtime `renderer.parent`, the enclosing root of the family, and has
  no Positioner: a Popup or Viewport must be inside the Portal, and a Viewport is a plain part
  (`usePlaced`). A popup's Title and Description take an id of their own from the part's
  `$props.id()`, so one that mounts again has a new id (generated for every popup primitive that
  has them: Popover and Popconfirm too). `dialog/context.ts` keeps `useDialogRootContext`, which
  upstream's tests read through the neutral shims: the adapter (`read`, `select`, `context`) of
  the nearest root of the family (Dialog, AlertDialog, Drawer or Floating Panel).
- Drawer (BN-482) is generated parts on the same capability (`drawer/parts`, from `drawerPrimitive`,
  and `drawer/provider`, from `drawerProviderPrimitive`, the `drawer-provider` target of
  `gen-parts.ts`; types in `drawer/types.ts`). Its roots are of the `dialog` family, so a Dialog
  nested in a Drawer and a Drawer nested in a Dialog count toward each other. `usePopupRoot` gives
  the root the nearest provider's instance (`provider`, internal) when its primitive has that
  option; a SwipeArea is keyed by its `id`, else its own (`drawer/drawerParts.svelte.ts`); an
  Indent outside a provider reads a detached provider instance, always inactive. The Virtual
  Keyboard Provider is hand-written (`connect()` of `drawerVirtualKeyboard`, and the context the
  fields' container reads). `drawer/context.ts` holds the contexts upstream's tests read
  (`useDrawerRootContext`, `useDrawerProviderContext`, `useDrawerVirtualKeyboardContext`), over
  dom's adapters. A popup's navigation keys (`ArrowUp`, `Home`, ...) are stopped by a delegated
  handler on the Popup (`PartOptions.props`), before the ancestors' delegated handlers, and the
  popup's own later handlers still hear them (`stoppedAt`). A part's author ref is set before the
  part binds, so a bind measures what the ref sets. A popup part is inserted with its first
  style as an attribute (as React's), which Floating Panel's centred first position needs.
- Toast (BN-481) is generated parts over `toastPrimitive` (`toast/parts`, the `toast` target of
  `gen-parts.ts`; types in `toast/types.ts`). The Provider is the root of a primitive with no root
  slot (`root: 'Provider'` in its `SVELTE_PARTS` entry): `useToastProvider` commits `timeout`,
  `limit` and `toastManager` to the runtime from a `$effect.pre`, before its children's effects add
  toasts under the committed `limit`, and the instance's destroy retires the runtime (timers
  suspended, manager dropped). Every per-toast part is keyed by the toast's id: Root and
  Positioner take `toast` from their props and provide it to the parts inside them
  (`toast/context.ts`); the others read it from there, and an Arrow from its Positioner. Title,
  Description and Action are `gated`: their hook returns `present` (children, a `render` snippet,
  or content on the toast) and the part renders only then; `ToastLabelContent` shows the author's
  children, else the toast's own content (an action's own content comes first), and an Action
  merges the toast's `actionProps` into its props (`toast/toastParts.svelte.ts`). The Viewport is
  hand-written (`skip: ['viewport']`): the focus guard before it, the guards `start` and `end`
  inside it, and the announcer after it (`guard` and `announcer` are generated and not exported).
  The Portal is a popup Portal (`portal: true`) over a detached instance outside a provider.
  `useToastManager` is `toastManagerOf(instance)` with `toasts` read from the instance, and
  `useToastProviderContext()` is the provider's instance (its `state` holds the toasts), which
  upstream's tests read. `toastRootStateAttributesMapping` stays exported for them.
- `render` is a snippet `(props, state)` as in the other Svelte components (BN-440 changed the
  renderer from one `{ props, state }` argument, which would have broken Switch's API); spread
  `props` on the element (they carry the attributes, `children`, the style and the binding).
  `class` and `style` take a function of the part's state, and `style` a string or an object.
- An attribute the author passes on a part wins over the slot's (`role`, `aria-labelledby`), as
  upstream's merge did; `aria-describedby` joins both lists, `style` merges.
- Every part has a bindable `ref` (the element, `null` on unmount).
- A user handler (`onclick`, `onkeydown`) for an event the slot handles runs first with the
  browser's event, from the binding runtime; the others are attributes as usual.
  `onClick`, `onClickCapture` and `className` are read as `onclick`, `onclickcapture` and `class`.
  A pressable part (a slot with `press`) whose state is `disabled` calls none of the `onclick`,
  `onkeydown`, `onkeyup`, `onmousedown` and `onpointerdown` handlers and is not activated by Enter
  or Space (`DISABLED_PRESS_TYPES`); capture handlers, `onpointerup` and the enter and leave handlers
  still run.
- A controlled option is `$bindable`: `bind:checked` works, and `checked` set without `bind:` is
  controlled by the parent: the part reads the parent's value (`checked: checkedProp` in the
  generated root, which Svelte keeps apart from the local value a bindable prop gets when written
  without a binding), so a click reports `onCheckedChange` and the part stays put until the parent
  sets the value.
- A form control (`fieldControl` and `hiddenInput` in its primitive: Switch) has a generated root
  that calls `useFormControl` (`src/internals/primitive-form.svelte.ts`) and renders
  `HiddenInput.svelte` for each slot of `capabilities.hiddenInput.slots`, after its part and with
  no whitespace between them. `useFormControl` writes the Field into the instance (`setField`),
  registers the Field label's and description's ids on the `fieldLabel` and `fieldDescription`
  slots (rule 13), and registers `fieldControl.value` with the Field. The root takes `inputRef`.
  A native control (`fieldControl.nativeValue`: Input) is its own input and takes no `inputRef`:
  `useNativeControl` gives the dom's `FieldControlLink` what it reads (`prepare`, `write`, `sync`)
  and chains `link.changed`, `link.keydown`, `link.focused` and `link.blurred` after the author's
  `oninput`, `onkeydown`, `onfocus` and `onblur`; a controlled value that a change did not take is
  written back to the element on the next tick.
- An uncontrolled `value` attribute of a native control (`fieldControl.nativeValue`, with `isDefaultValue(instance)`) is rendered as `defaultValue`, so a
  changed default does not write over typed text.
- Slider (BN-477) is generated parts (`slider/parts/`) with `hooks`, `content`, `rtl`, `sync` and
  `hidden` in `SVELTE_PARTS`: the root gives the renderer's `rtl` and applies a change to the
  instance at once (a second key before the next flush sees it); the Thumb's hook (`sliderParts.svelte.ts`)
  keys it by `index`, else its `$props.id()`, and hands the input's props to `SliderThumbContent`,
  which renders the author's children, the generated `SliderInput` (not exported) and the
  pre-hydration script; Value renders `SliderValueText`. A control whose parts own the Field's focus
  (`fieldControl.focusParts`) takes `useNativeControl`'s link without the native handlers.
- `usePart` and `provideInstance` are exported for a part written by hand; the context key is
  `base-ui:<primitive name>`.

## Extending a component

`withBehavior(primitive, ...behaviors)` from `@hamur/ui-core` adds behaviors to a built-in
primitive: their options, state, api members, slots and per-slot fragments merge as `uses` does
(01 · The primitive, rules 6 and 14), with the base first, so a behavior's handler on a base slot
runs after the base's own and is skipped by `preventBaseUIHandler()`, and a behavior that writes an
attribute the base writes throws in development. The base primitive is unchanged. `defineBehavior`
types a behavior; its `slots` may be a function of the slot builder.

```ts
import { defineBehavior, withBehavior } from '@hamur/ui-core'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'

const tracked = defineBehavior({
  name: 'tracked',
  state: () => ({ opens: 0 }),
  api: (context) => ({ countOpen: () => context.set('opens', context.state.opens + 1) }),
  slots: (slot) => ({
    trigger: slot({
      attrs: { 'data-tracked': '' },
      press: (part) => {
        if (part.state.open === true) part.api.countOpen()
      },
    }),
    count: slot({ attrs: { 'data-count': (state) => String(state.opens) } }),
  }),
})

export const trackedPopover = withBehavior(popoverPrimitive, tracked)
```

`@hamur/ui-svelte/primitive` renders it: `usePart(primitive, null, props, $props.id())` makes
a root's instance and shares it with the parts below, the base component's among them (the parts
find their root by the primitive's name, which `withBehavior` keeps), and `usePart(primitive,
slot, props)` with `<Part {part} tag="..." />` renders a part written by hand.

```svelte
<!-- TrackedPopoverRoot.svelte -->
<script lang="ts">
  import { usePart } from '@hamur/ui-svelte/primitive'
  let { children } = $props()
  const uid = $props.id()
  usePart(trackedPopover, null, () => ({}), uid)
</script>

<!-- OpenCount.svelte -->
<script lang="ts">
  import { Part, usePart } from '@hamur/ui-svelte/primitive'
  const part = usePart(trackedPopover, 'count', () => ({}))
</script>

{@render children?.()}

<Part {part} tag="span" />

<!-- The page -->
<TrackedPopoverRoot>
  <Popover.Trigger>Open</Popover.Trigger>
  <OpenCount />
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup>Content</Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</TrackedPopoverRoot>
```

## Beyond upstream

`unstable-carousel-controls` is not an upstream module: it re-exports `carouselControls` from
`@hamur/ui-dom/carousel-controls`, the Embla plugin the styled layer's Carousel item uses
(`packages/ui`, BN-326). It is a subpath like the others (`./*` in `package.json`).

`unstable_useHasFieldRoot()` (`field`, called while a component initializes) is not upstream
either: it says whether a `Field.Root` is above, so the styled layer's `FieldDescription` can be a
plain `<p>` outside a Field, where Base UI's part throws.

`calendar` and `range-calendar` are not in upstream either; the spec is
`docs/design/log/calendar.md`. `Calendar.Grid` takes a `children` snippet with the month,
`{#snippet children(grid)}` (`{ month, label, weeks, weekdays }`), instead of a function child.
The six calendars (`calendar`, `range-calendar`, `month-calendar`, `month-range-calendar`,
`year-calendar`, `year-range-calendar`) are the kinds of one dom primitive layer
(`defineCalendar`, `packages/ui-dom/src/calendar-primitive.ts`) and have one set of parts: each Root is
generated (`src/<id>/parts/`), the other parts are generated once in `src/calendar/parts/`, and
`MonthCalendar.Cell`, `YearRangeCalendar.Year` and the rest re-export those (`GridHeader`,
`GridBody` and `GridRow` are `CalendarSection.svelte`: the keyed slot of the calendar they are in,
a plain element outside one, BN-634).
`src/calendar/calendarParts.svelte.ts` is what they share: the Root's Field link
(`CalendarFieldLink`), the options the Root fills (the text direction, `valueWithoutHandler` for a
`value` without `onValueChange`, the picker's `componentName`) and the hooks of the parts, which give
a Grid its unit and month and a Cell its value through contexts (`context.ts`). Every Root provides
its instance under `calendar` as well as its own name, so a part of any calendar finds it. The
hidden inputs and the status region are rendered after the Root by `CalendarAfter.svelte`.
`Calendar.Day` renders nothing for a hidden duplicate day (the slot's `present`), and the Root
merges the Field's description ids but not `aria-invalid` (a group has no invalid state, D-A5 of the
log). A Cell that mounts already focused (a keyboard move into another page) gets its own `focus`
event from dom's `bindCell` in a microtask: Svelte attaches a part's listeners after the DOM is
patched, where dom's `flushFocus` has already moved focus. `data-filled` on the Root comes from the Field only, as in
React: outside a Field the Root does not write it (decision 156). `CalendarRootImpl.svelte` is what a picker's
Calendar renders: it picks the Root of its `mode` and `unit`.

`date-field`, `time-field`, `date-time-field`, `month-field` and `year-field` are not in upstream
either; the spec is `docs/design/log/date-field-research.md` section 7. They are the five kinds of
one dom primitive layer (`defineSegmentField`, `packages/ui-dom/src/segment-field.ts`) and have one set
of parts: each Root is generated (`src/<id>/parts/`), the Input and Clear are generated once in
`src/date-field/parts/`, and the Segment (`DateFieldSegment.svelte`, an `<input>` for an editable
segment and a `<span>` for a literal) is hand-written; `MonthField.Input`, `TimeField.Segment` and
the rest re-export those. `src/date-field/segmentFieldParts.svelte.ts` is what they share: the Root's
Field link (`SegmentFieldLink`), the options the Root fills (the text direction, the author's
`aria-label`s, the `isFocusInside` a picker supplies through `provideFocusInside`) and, for
MonthField and YearField, the warning for a `value` without `onValueChange`. Every Root provides its
instance under `date-field` as well as its own name, so a part of any kind finds it. The value text
and the hidden input are rendered after the Root by `SegmentFieldAfter.svelte`.

`duration-field` is not in upstream. It is a sixth kind of the same layer (`durationFieldPrimitive`):
its Root is generated (`bun scripts/ui/gen-parts.ts duration-field --framework svelte`) and its Input,
Segment and Clear are DateField's; the value is an ISO 8601 duration string.
`DateField.Input` takes a `children` snippet of `{ segments }` (`{#snippet children({ segments })}`)
instead of a function child; without one it renders every segment. `DateFieldRootImpl.svelte` is
what a picker's Control and a range's Inputs render: it picks the kind's Root and maps the
unavailable predicate to its prop name.

`date-picker` and `date-range-picker` are not in upstream either; the spec is
`docs/design/log/date-picker-research.md` sections 6 and 10, and they compose Popover, DateField and
Calendar. The six pickers (`date-picker`, `date-range-picker`, `month-picker`, `month-range-picker`,
`year-picker`, `year-range-picker`) are the kinds of one dom primitive layer (`definePicker`,
`packages/ui-dom/src/picker-primitive.ts`, BN-501 to BN-503) and have one set of parts. Each picker's
Root is a hand-written one (`DatePickerRoot.svelte` and its five siblings, over the shared
`PickerRoot.svelte`) that renders the Popover's `Root` around the generated Root of the picker's
primitive (`src/<id>/parts/`, no element); `PickerRoot` runs `api.openChange` and
`api.openChangeComplete` before the author's handlers, reaching the instance through a shared object
the generated Root fills. `src/date-picker/pickerParts.svelte.ts` is what the Roots share: the options
the generated Root fills from the Popover (`open` and `popover`, `{ getPopup, setOpen, inside }` over
the Popover's store, plus `inputRef`), and the Root's Field link (`PickerFieldLink`). It provides its
instance under `date-picker` and `date-range-picker`, so a part of either finds it. Preset (generated
once, for `date-picker`), Separator and Clear (generated for `date-range-picker`) are `usePart`s over
that instance. Control, Trigger, Positioner, Popup and Calendar are hand-written wrappers: the
Control (a single picker's) is the segment field of the kind with `getPickerFieldProps`, a range's
Control is `usePart` of the `control` slot with the validity input after it, the Trigger, Positioner
and Popup are Popover's with `getPickerTriggerProps`, `getPickerAnchor` and `getPickerPopupProps`, and
the Calendar is `CalendarRootImpl` with `getPickerCalendarProps`. The user's `onkeydown` on Control
and Popup runs first, then `api.controlKeyDown` and `api.popupKeyDown`. `DateRangePicker.Input` and
`DatePicker.Calendar` take the Field through `provideMutedFieldContext` (state and `disabled` only) or
`provideDefaultFieldContext`, both with `provideDefaultLabelableContext`. `Calendar.Root`'s `keydown`
is the binding runtime's, a listener on the root element itself: Escape that cancels a pending range
stops there, before the Popover's document listener can close the popup.

`month-calendar`, `month-range-calendar`, `year-calendar`, `year-range-calendar`, `month-field`,
`year-field`, `month-picker`, `month-range-picker`, `year-picker` and `year-range-picker` are not in
upstream; the spec is `docs/design/log/month-year-picker.md` (decision 70) and their neutral suites,
with `calendar-views` and `date-picker-views`. The calendars are the generated Roots above, each
over its kind of `defineCalendar` (a unit and whether it selects a range); a month or year root
returns to `defaultValue` on a form reset through the primitive's `onFormReset`. The Root rules (initial page, default view, highlight and validation values,
cancelable setters, Cell and Month/Year part states, the picker's value, page and calendar props)
come from core and dom. `Calendar` and `RangeCalendar` gain
`ViewTrigger`, `MonthGrid`, `YearGrid`, `Month` and `Year`; a grid is present while its view is
shown (the slot's `present`), and `MonthGrid` and `YearGrid` take a `children` snippet of the grid data
(`{#snippet children(grid)}`, `{ year, label, rows }` or `{ first, last, label, rows }`). `Cell`
takes one of `date`, `month` and `year`; `Month` and `Year` read the cell's unit from an optional
context and render a plain span inside a cell of another unit. The fields are Roots over
`DateFieldRootImpl.svelte` with the kind set; the pickers are Roots over
`DatePickerRootImpl.svelte` with a `unit`, which holds the view (returned to `defaultView` on
`onOpenChangeComplete(false)`) and the visible year, and passes the unit's props to the Calendar
part. `Calendar.getMonthOptions` and `Calendar.getYearOptions` are core's functions.

`pagination` is not in upstream either; the spec is `docs/design/log/pagination.md` and the
neutral suite `tests/ui/src/pagination/`. The parts are generated over dom's
`paginationPrimitive` (`bun scripts/ui/gen-parts.ts pagination --framework svelte`); the hooks are in
`paginationParts.svelte.ts` (BN-529, `docs/design/log/as-built/529-svelte.md`). The five controls
render the tag of `getPaginationControlTag` (a link while the Root has `getPageHref`, else a
button) and are keyed by their `$props.id()` for the roving focus, which the primitive's
`rovingFocusRoot` runs while `focusMode="roving"`; the Root gives it the text direction (`setRtl`).
`Pagination.Collection` (`PaginationCollection.svelte`) takes a `children` snippet of
`(entry, index)` (`{#snippet children(entry)}`), each entry rendered in a keyed provider that
gives `Ellipsis` its side. `Pagination.Value` takes a `children` snippet of `{ page, totalPages,
pageSize, start, end, itemCount }` instead of a function child. The Root's `value` and `pageSize`
are also `$bindable`.

`rating` and `rating-display` are not in upstream; the spec is `docs/design/log/rating.md` and the neutral suites `tests/ui/src/rating/` and `src/rating-display/`. Parts only, generated from `ratingPrimitive` and `ratingDisplayPrimitive` (hooks in `ratingParts.svelte.ts`, `ratingDisplayParts.svelte.ts`); the hidden input is `RatingHiddenInput.svelte` after the Root (BN-508, `docs/design/log/as-built/508-svelte.md`).

`file-upload` is not in upstream; the spec is `docs/design/log/file-upload.md` and the neutral
suite `tests/ui/src/file-upload/`. The parts are generated over dom's
`fileUploadPrimitive` (`bun scripts/ui/gen-parts.ts file-upload --framework svelte`; `src/file-upload/parts/`,
types in `types.ts`, hooks in `fileUploadParts.svelte.ts`); `FileUploadController` and the Dropzone's
stay dom's, one per instance. The Root is its Field's control (`FileUploadFieldLink`, written in a pre
effect and synced in an effect, as Tags Input's) and gives sizes and counts a fixed `en-US` locale
until it has hydrated. Its content renders the file input and the status region after the children
(`FileUploadRootContent.svelte`); the Root's `inputRef` reaches the input through a context. A Dropzone
puts its key in a context for the Triggers inside it, a List puts `rejected` in one for its Items, and
an Item puts its `FileUploadPartItem` in one for the parts inside it. `FileUpload.List` takes a
`children` snippet of `(file, index)`, rendered once per file and keyed by it, instead of a function
child; `FileUpload.ItemSize` takes one of `(formattedSize, bytes)` and `FileUpload.ItemError` one of
`(errors)`. `ItemRemove` and `Clear` count as named by their text when the rendered button has
non-blank text, read after the children render (an attachment on the button) and again when `children`
changes; the server and the hydration keep the default name. `ItemPreview` asks the primitive for its
object URL from an effect (`api.attachPreview`), since it renders nothing until it has one.
The Root's focus and blur handlers are the primitive's `focusin` and `focusout`.
`color-picker`, `color-swatch` and `color-swatch-picker` are not in upstream; the spec is
`docs/design/log/color-picker.md` and the neutral suites `tests/ui/src/color-picker/`,
`src/color-swatch/` and `src/color-swatch-picker/`. All three are generated parts over dom's
primitives (`bun scripts/ui/gen-parts.ts color-picker|color-picker-area|color-picker-channel-slider|
color-picker-wheel|color-picker-input|color-swatch|color-swatch-picker --framework svelte`): the
Root, `Value` and `EyeDropper` over `colorPickerPrimitive` (`color-picker/parts/`), and the Area, the
ChannelSlider, the Wheel and `Input` each over a primitive of their own, linked to the picker's
instance by its internal `root` option (`color-picker/area/`, `channel-slider/`, `wheel/`, `input/`).
`ColorPicker.Root` (`ColorPickerRoot.svelte`) renders `PopoverRoot` with the generated Root inside,
as DatePicker does, and shares the picker's instance with the popup's open change through a context
(`provideColorPickerShared`); the Trigger and Popup wrap `PopoverTrigger` and `PopoverPopup`
(`getColorPickerTriggerProps`, `getColorPickerPopupLabel`, `getColorPickerPopupInitialFocus`; the
Popup's `onfocusin` and `onfocusout` run the picker's `focusIn` and `focusOut`), `ChannelInput` wraps
`NumberField`, and `Swatch`, `Portal`, `Positioner` and `Close` are ColorSwatch's and Popover's parts.
The hooks are in `colorPickerParts.svelte.ts`: the Root's options (the popup's `open` and element, the
direction, `formatLocale` and the Root's own names), `ColorPickerFieldLink` for the Field (a write in a
pre effect and again before each sync, since a label registers in the same flush as the first sync),
and `useColorPickerBinding`, the model and actions that `ColorSwatch` and `ColorSwatchPicker` read.
The hidden input is `ColorPickerHiddenInput.svelte`, typed by `getHiddenInputType` as the swatch
picker's. `ColorPicker.Value` takes a `children` snippet of `(value, color)` instead of a function
child. `Trigger` and `EyeDropper` count as named by their rendered text (read after mount; the
EyeDropper hook gives the part an attachment); the server and the hydration keep the generated names.
A thumb renders its range inputs after its children (`ColorPicker<Part>ThumbContent.svelte`); a thumb's
`getAriaValueText` goes to them through a context, and a range input a refused change reached is put
back to the shown value, as Slider's. A thumb outside its Area, ChannelSlider or Wheel throws the
missing-context error it did. `color-swatch` and `color-swatch-picker` are generated parts
(`color-swatch/parts`, `color-swatch-picker/parts`; hooks in `colorSwatchParts.svelte.ts` and
`colorSwatchPickerParts.svelte.ts`, types in `types.ts`): the Root's hook passes the enclosing
`ColorPicker.Root`'s model (and, for the picker, its actions) and the locale to format with until
hydrated, and a `ColorSwatchPicker` outside a `ColorPicker.Root` writes and syncs dom's
`ColorSwatchPickerFieldLink` and renders its hidden input after the Root
(`ColorSwatchPickerHiddenInput.svelte`; BN-510, `docs/design/log/as-built/510-svelte.md`; BN-511,
`docs/design/log/as-built/511-svelte.md`).

`tree` and `tree-select` are not in upstream; the spec is `docs/design/log/tree.md` and the neutral
suites `tests/ui/src/tree/` and `src/tree-select/`. The Tree's parts are generated over
dom's `treePrimitive` (`bun scripts/ui/gen-parts.ts tree --framework svelte`, BN-519,
`docs/design/log/as-built/519-svelte.md`; hooks in `tree/treeParts.svelte.ts`, types in
`tree/types.ts`); `TreeController` stays dom's. The Root's hook writes and syncs dom's `TreeFieldLink`
with the Field, Form, Fieldset and labelable contexts, runs the form sync and the name check with
it, shares the api's Virtualizer registry with a `Virtualizer` among its children, attaches after the
Items it holds and takes its keys after the delegated handlers of the parts inside it (dom's
`keysAfterRows` capability, read by `usePart`). `TreeRootAfter.svelte` renders the status region, the validation input and
one hidden input per entry after the Root's element. An Item gives the parts inside it its
`TreeItemRow` through a context (its depth is its enclosing Item's plus one) and reads its virtualizer
row for `index`; `ItemIndicator` stays mounted through its exit. `Tree.Group` is hand-written
(`TreeGroup.svelte`): an instance of dom's `treeGroupPrimitive` of its own, on Collapsible's panel
runtime, registered with the tree while it is rendered. `TreeSelect.Root` renders `Popover.Root` around the
generated Root of dom's `treeSelectPrimitive` (`bun scripts/ui/gen-parts.ts tree-select --framework svelte`,
BN-520, `docs/design/log/as-built/520-svelte.md`; hooks in `tree-select/treeSelectParts.svelte.ts`, types
in `tree-select/types.ts`): the Popover's `onOpenChange` runs `api.openChange` around the author's, the
hook writes and syncs dom's `TreeSelectFieldLink`, and `TreeSelectAfter.svelte` renders the validation input
and the hidden entries after the Root's children. The Root provides its instance as Tree's, so the Items,
Groups and the rest of Tree's parts are Tree's. `TreeSelect.Trigger`, `Popup`, `Positioner` and `Tree` are
hand-written over the primitive's `api` and attributes (`Tree` renders the `tree` and `treeStatus` slots and
shares the Virtualizer host); the Trigger runs the author's `onkeydown` before the primitive's.
`TreeSelect.Value` takes a `children` snippet of `(value)` and a `placeholder` text or
snippet, and `TreeSelect.Input`'s `onChange` is the `input` event.

`cascader` is not in upstream; the spec is `docs/design/log/cascader.md`. Its parts are generated over dom's
`cascaderPrimitive` (`bun scripts/ui/gen-parts.ts cascader --framework svelte`, BN-520,
`docs/design/log/as-built/520-svelte.md`; hooks in `cascader/cascaderParts.svelte.ts`, types in
`cascader/types.ts`); `CascaderController` is the primitive's runtime. `Cascader.Root` is the
Popover's Root around the generated Root (inline too): the Popover's `onOpenChange` runs `api.openChange`
around the author's, the hook writes and syncs dom's `CascaderFieldLink` and calls `api.sync()` after each
commit, and `CascaderAfter.svelte` renders the validation input and the hidden entries. `Trigger`, `Popup`,
`Positioner` and `Columns` are hand-written (the Columns render the `columns` slot, then the status region,
and hand their id to the Columns and Items inside as `treeId`); `Column` shares its level's Virtualizer
registry with the controller and gives the Items its column, and an `Item` gives the parts inside it its
row. `Columns` takes a `children` snippet of `(columns)`, `Column` one of `(items)` and `Value` one of
`(value, paths)`. A part outside a `Cascader.Root` warns and renders nothing (`renderNothingOutside`,
`internals/outside.ts`, read by `usePart` instead of its missing-root error).

`carousel` is not in upstream; the spec is `docs/design/log/carousel.md` and the neutral suite
`tests/ui/src/carousel/`. The parts are generated over dom's `carouselPrimitive`
(`bun scripts/ui/gen-parts.ts carousel --framework svelte`, `carousel/parts/`; types in
`carousel/types.ts`; BN-534, `docs/design/log/as-built/534-svelte.md`), except the Viewport, which is
hand-written (`CarouselViewport.svelte`) because the prehydration script follows its element. The
Root's hook (`carouselParts.svelte.ts`) attaches the controller from an `$effect` after the Slides,
the Viewport and the Tabs have registered (`internals/lateRoot.svelte.ts`) and runs `sync()` in an
`$effect` over the options, the model, the rotation and `playing`. A Slide's key is its
`$props.id()`; the Slides' indexes, names and the pages follow once they register after mount, and
a hydration first renders what the server did. `Carousel.TabList` takes a `children` snippet of the
pages (`{#snippet children(pages)}`, each `{ index, start, end }`), rendered once: a tab per page is
an `{#each pages as page (page.index)}` inside it, and static tabs ignore the parameter. Upstream's
function child is called for each page, which a Svelte snippet cannot be told apart from static
children. `Carousel.Value` takes a `children` snippet of `{ value, page, pageCount }`. Previous,
Next, AutoplayControl and Tab count as named when they have a `children` snippet. The Root's `value`
and `playing` are also `$bindable`.
`splitter` is not in upstream; the spec is `docs/design/log/splitter.md` and the neutral suite
`tests/ui/src/splitter/`. The parts are generated over dom's `splitterPrimitive`
(`bun scripts/ui/gen-parts.ts splitter --framework svelte`, BN-531,
`docs/design/log/as-built/531-svelte.md`): `Root`, `Panel` and `Separator` (`src/splitter/parts/`,
the public types are `src/splitter/types.ts`). The primitive's controller registers the Panels and
the Separators from their `bind`, in DOM order, so the server and the hydration render each Separator
from the Panel before it and each Panel from its props: its entry in `value` or `defaultValue`, else a percent
`defaultSize`, else the Root's `fallbackShare`. A Svelte Root cannot see the Panels among its
children, so each Panel registers when it renders (`useSplitterPanel`) and the Root's `fallbackShare`
is what the Panels so far leave of 100, shared among those without a size (`getSplitterFallbackShare`
over the Panels rendered so far): the server and the first client render agree, and a Panel after
them that has no size changes the share on the client only. A px `defaultSize` renders
`flex: 0 0 <length>` until the first measurement. After mount the controller resolves the layout and
the Separators' values. The Root's `value` is `$bindable`.
`breadcrumb` is not in upstream; the spec is `docs/design/log/breadcrumb.md` and the neutral suite
`tests/ui/src/breadcrumb/`. The parts are generated over dom's `breadcrumbPrimitive`
(`bun scripts/ui/gen-parts.ts breadcrumb --framework svelte`, BN-529,
`docs/design/log/as-built/529-svelte.md`); the Separator and the Ellipsis render their default text
through `BreadcrumbSeparatorText.svelte` and `BreadcrumbEllipsisText.svelte`. `Breadcrumb.Collection`
(`BreadcrumbCollection.svelte`) renders its `children` snippet once per entry (`entry`, `index`),
keyed by `entry.key`, with no element of its own, from dom's `getBreadcrumbCollectionEntries` and
the Root's `labels`. The development warnings (a Separator `li` inside an Item, a `maxItems` the
kept levels reach) are dom's, so never on the server.
`tour` is not in upstream; the spec is `docs/design/log/tour.md` and the neutral suite
`tests/ui/src/tour/`. The fifteen parts are generated over dom's `tourPrimitive`
(`bun scripts/ui/gen-parts.ts tour --framework svelte`, BN-536, `docs/design/log/as-built/536-svelte.md`;
`src/tour/parts/`, types in `types.ts`, hooks in `tourParts.svelte.ts`): a popover on the popup
layer whose popup is anchored to the shown step's target, with the step model, the spotlight and the
pointer blocker in dom's runtime. The Root's hook gives the `children` snippet
`{ step, index, count, first, last, open }` and tells the runtime of each commit that changed the
step, `open` or `mounted` (a step change moves focus once it rendered; the view resets after the
closing render). `actionsRef` is a `{ current }` object the primitive fills; a ref target is
`{ current }`. The Portal renders the blocker in its container and nothing on the server. The
Previous, Next, Skip, Close and Progress parts render their label through `Tour<Part>Text.svelte`
when no `children` snippet is given. A Backdrop or Spotlight outside the Portal renders as React's
does, without the old throw.
`password-input` is not in upstream; the spec is `docs/design/log/password-input.md` and the neutral suite `tests/ui/src/password-input/`. Parts only, generated by `bun scripts/ui/gen-parts.ts password-input` and `password-input-input --framework svelte` over dom's `passwordInputPrimitive` and `passwordInputInputPrimitive` (`src/password-input/parts/`, `input/`; types in `types.ts`; hooks in `passwordInputParts.svelte.ts`). The Input is a form control linked to its Root's instance (BN-505, `docs/design/log/as-built/505-svelte.md`).

`search-field` is not in upstream; the spec is `docs/design/log/search-field.md` and the neutral suite `tests/ui/src/search-field/`. Parts only, generated from `searchFieldPrimitive` and `searchFieldInputPrimitive` the same way (hooks in `searchFieldParts.svelte.ts`; BN-505).

`image-cropper` is not in upstream; the spec is `docs/design/log/image-cropper.md` and the neutral
suite `tests/ui/src/image-cropper/`. The seven parts are generated over dom's
`imageCropperPrimitive` (`bun scripts/ui/gen-parts.ts image-cropper --framework svelte`, BN-516,
`docs/design/log/as-built/516-svelte.md`; hooks in `imageCropperParts.svelte.ts`, types in
`types.ts`). The Root's hook writes and syncs dom's `ImageCropperFieldLink` with the Field, Form and
labelable contexts (again on a change of the crop, the options and the label id; the sync also
applies the options to the controller), and the hidden JSON input is rendered after the Root's
element (`ImageCropperHiddenInput.svelte`: the Field's validation input and `inputRef`). The Area's
content renders the instructions part after the children, which the Area's `aria-describedby`
names. The controller's listeners, the Area's keys and the Escape of a gesture are dom's, bound to the
elements by the primitive. `actionsRef.current` is the controller's `actions`. The Handles are
`aria-hidden` with no tab index (decision 201).

`angle-slider` is not in upstream; the spec is `docs/design/log/angle-slider.md` (decision 56)
and the neutral suite `tests/ui/src/angle-slider/`. The parts are generated over
dom's `angleSliderPrimitive` (`angle-slider/parts`; types in `angle-slider/types.ts`), and its
runtime does the pointer drag (`ColorPointerController`), the keys, the Field's focus and touch
and the label link. The Root is `useFormControl`'s; the Thumb's hook (`angleSliderParts.svelte.ts`)
hands its input props (`aria-*`, `getAriaValueText`, `inputRef`, `onfocus`, `onblur`,
`onkeydown`, `tabIndex`) to `AngleSliderThumbContent`, which renders the generated `Input` part
after the Thumb's children. The blur and focus that restore `:focus-visible` skip the author's
handlers, and a change the parent did not accept is put back to the shown value. The Value's
text is `AngleSliderValueContent` (`en-US` until hydrated). The development warning for a nameless
input is dom's.

`clipboard` is not in upstream; the spec is `docs/design/log/clipboard.md` (decision 57) and the
neutral suite `tests/ui/src/clipboard/`. The parts are generated from
`clipboardPrimitive` (`clipboard/parts`, the `clipboard` target of `gen-parts.ts`; types in
`clipboard/types.ts`). The Root's content (`ClipboardRootContent.svelte`) renders the `status` slot
(a hidden generated part) after the children, and the Value's (`ClipboardValueText.svelte`) the
value or the `children` snippet. The Trigger's hook is `clipboard/labelled.ts` (the author's
`aria-label` and `aria-labelledby` go to the slot, which writes them). A snippet's text cannot be read before it
renders, so the server writes the Trigger's default `aria-label` (`labels.copy`) unless an
`aria-label` or `aria-labelledby` prop names it; the primitive's `attachTrigger` reads the element
once mounted and on each mutation of its content, and drops the default when the Trigger has text.
The suite's server test of a Trigger with text is skipped for that reason (`clipboardDivergences`
in `test/neutral/divergences.ts`), and the `text` state of the ssr-html space is not rendered for
Svelte.

`qr-code` is not in upstream; the spec is `docs/design/log/qr-code.md` (decision 58) and the
neutral suite `tests/ui/src/qr-code/`. The parts are generated from `qrCodePrimitive`
(`qr-code/parts`; types in `qr-code/types.ts`). The Pattern is hand-written (`svelte.skip`): it
renders its own `<path>` so that it is created in the SVG namespace. The Frame and the
DownloadTrigger take `clipboard/labelled.ts` as their hook. The DownloadTrigger names itself as
Clipboard's Trigger: the server writes `labels.download` unless an `aria-label` or
`aria-labelledby` prop names it, and the primitive drops it once mounted when the button has text
(`qrCodeDivergences` in `test/neutral/divergences.ts`).

`timer` is not in upstream; the spec is `docs/design/log/timer.md` (decision 59) and the neutral
suite `tests/ui/src/timer/`. The seven parts are generated over dom's
`timerPrimitive` (`timer/parts`; types in `timer/types.ts`), with the status region and the Value's
spoken and drawn halves as generated parts the Root's and the Value's content render (`hidden`), so
the Root's last child is the status region. The Root's hook (`timerParts.svelte.ts`) attaches the
controller from an `$effect` after the Label and the Segments have registered
(`internals/lateRoot.svelte.ts`), and runs `sync()` in an `$effect.pre`, as the mirror's layout
effect. `Timer.Value` takes a `children` snippet of `(formatted, time)` instead of a function
child. A part outside a Root renders on a shared detached instance whose `outside` option is set:
no time, a disabled Trigger, and the development warning. A Segment's, SegmentLabel's and
Separator's text is a content component reading the instance; the first two get their `unit` from
a context the hook sets. The Trigger's name follows Clipboard's rule: the server writes the
generated name unless an `aria-label` or `aria-labelledby` prop names it, and the browser reads
its element's text once mounted and on each mutation of its content (`text`, a slot prop the hook
supplies).

`floating-panel` is not in upstream; the spec is decision 60 in
`docs/design/log/floating-panel.md` and the neutral suite
`tests/ui/src/floating-panel/`. The parts are generated over dom's
`floatingPanelPrimitive` (`bun scripts/ui/gen-parts.ts floating-panel --framework svelte`, BN-531,
`docs/design/log/as-built/531-svelte.md`), on the popup layer as Dialog's, Drawer's and Popover's: the
Root is a popup root of the `dialog` family, so it nests with Dialog and Drawer, and `Trigger`,
`Portal`, `Popup`, `Title`, `Description` and `Close` are the Dialog parts of its primitive. The
controller, the Escape scope, the geometry, the stack and the toggles' text are the runtime's; a Maximize
or a Minimize is named by the text its element renders (read after each commit) or by `labels`, and the
server writes the `labels` name. `Body`, `DragHandle`, `ResizeHandle`, `Maximize` and `Minimize` throw
a `FloatingPanelRootContext` error outside a floating panel (`floatingPanelParts.svelte.ts`).
`FloatingPanel.Handle` and `createHandle` are dom's.

`scheduler` is not in upstream; the spec is `docs/design/log/scheduler.md` (decision 63) and the
neutral suite `tests/ui/src/scheduler/`. The 22 parts are generated over dom's
`schedulerPrimitive` (`bun scripts/ui/gen-parts.ts scheduler --framework svelte`, BN-504,
`docs/design/log/as-built/504-svelte.md`; hooks in `scheduler/schedulerParts.svelte.ts`, types in
`scheduler/types.ts`), whose `SchedulerController` is the runtime; the Grid's and the Agenda's maps
are `children` snippets of the primitive's `schedulerGridOf` and `schedulerAgendaOf`. The Root's hook
syncs the controller after each update of the parts, hands `actionsRef` the controller's actions and
gives the Root its `direction` and the prefix of the Events' ids; its content renders the status
region as its last child. `Grid` and `Agenda` are hand-written over the same hooks: their key, pointer,
mouse and click events are held (`holdEventsAfterDelegated`, `internals/elementProps.svelte.ts`) and
reach the controller from a delegated handler of the part, after the delegated handlers of the parts
inside, so a handler that prevents one stops the controller; a `keydown` whose propagation the
controller stopped (Escape during a grab) is also stopped for the document's other listeners, as a
Dialog's in a portal. A part outside a Root warns and throws (`useSchedulerInstance`). A navigation
button is named by the range it goes to unless its children, once rendered, or an `aria-label` name it.

`marquee` is not in upstream; the spec is `docs/design/log/marquee.md` (decision 61) and the neutral
suite `tests/ui/src/marquee/`. The parts are generated over dom's `marqueePrimitive`
(`bun scripts/ui/gen-parts.ts marquee --framework svelte`, `marquee/parts/`; types in
`marquee/types.ts`; BN-534, `docs/design/log/as-built/534-svelte.md`), except the Content
(`MarqueeContent.svelte`), which renders the original and then one `MarqueeContentElement` per copy
in an `{#each}`, each rendering its `children` snippet (or the `render` snippet) again. The Root's
hook (`marqueeParts.svelte.ts`) mounts the controller from an `$effect` after the Viewport and the
Content have registered (`internals/lateRoot.svelte.ts`) and runs `sync()` in an `$effect` over the
options, the snapshot and `playing`; the keyframes are an `InlineStyle` as the Root's first child.
A part outside a Root renders on a shared detached instance whose `outside` option is set, and warns.
The PlayControl's name is the primitive's: it follows the text the element renders once mounted.
The Root's `playing` is also `$bindable`.

`segment-group` is not in upstream; the spec is `docs/design/log/segment-group.md` (decision 62)
and the neutral suite `tests/ui/src/segment-group/`. The Root and the Item are
generated over dom's `segmentGroupPrimitive` and `segmentGroupItemPrimitive`, RadioGroup's and
Radio's primitives extended (`bun scripts/ui/gen-parts.ts segment-group|segment-group-item --framework
svelte`, BN-530, `docs/design/log/as-built/530-svelte.md`); the hooks are in
`segmentGroupParts.svelte.ts`. The Root provides its instance as `radio-group` too, so an Item
links it as a Radio links its group, and a Labelable context without the Field's label and control
id for its subtree, so the Field.Label names the Root only. `SegmentGroupIndicator.svelte` is the
only hand-written part: it writes the prehydration script after the element as Tabs' Indicator
does.
`media-player` is not in upstream; the spec is `docs/design/log/media-player.md` (decision 64) and
the neutral suite `tests/ui/src/media-player/`. Twelve parts are generated over dom's
`mediaPlayerPrimitive` (`bun scripts/ui/gen-parts.ts media-player --framework svelte`, BN-537,
`docs/design/log/as-built/537-svelte.md`; `src/media-player/parts/`, types in `types.ts`, hooks in
`mediaPlayerParts.svelte.ts`): the Root, Media, Controls, the six buttons, SeekBuffered, Time and
Error, plus the hidden status region and the two Time texts. The Root's hook runs the controller's
`sync()` after each commit and snapshot change, `MediaPlayerRootContent.svelte` renders the status
region last, and `MediaPlayerTimeContent.svelte` and `MediaPlayerErrorContent.svelte` render the
Time's texts and the Error's default text. A button is named by what a press does while its text
names nothing, as Clipboard's Trigger is: its hook reads the text from the element once mounted.
Seek and Volume wrap Slider's Root, the thumbs Slider's Thumb (`MediaPlayerSeek.svelte`,
`MediaPlayerVolume.svelte`, `MediaPlayerSeekThumb.svelte`, `MediaPlayerVolumeThumb.svelte`), and the
Control, Track and Indicator parts are Slider's under the new names. A part outside a Root throws
`MediaPlayer.<Part> is rendered outside MediaPlayer.Root`.

`mention-input` is not in upstream; the spec is `docs/design/log/mention-input.md` (decision 66)
and the neutral suite `tests/ui/src/mention-input/`. The parts are generated over dom's
`mentionInputPrimitive` (`bun scripts/ui/gen-parts.ts mention-input --framework svelte`;
`src/mention-input/parts/`, types in `types.ts`, hooks in `mentionInputParts.svelte.ts`), which runs on
the Combobox's runtime and `MentionInputController` beside it, so the parts are the Combobox's family
(`usePart('combobox', ...)`) with the Root state in every part's state. The Root's hook is
`useRootLink(mentionInputKind, ...)`, and `MentionInputAfter.svelte` renders the Combobox's hidden
inputs (without the `inputRef`, which is the text field's) and the status region after the children.
The Input is hand-written (`MentionInputInput.svelte`): a `textarea` of its own, with the Field's
validation props, the id and `inputRef` it takes from the Root; the primitive registers it with the
controller and binds it to the runtime. The Positioner is hand-written: the Combobox's with
`align="start"` and the text direction. The Separator is the Listbox's, wrapped so its `class`, `style`
and `render` get the Root state under its own; `Collection` is Combobox's as it is.

`token-field` is not in upstream. The parts are generated over dom's `tokenFieldPrimitive`
(`bun scripts/ui/gen-parts.ts token-field --framework svelte`; `src/token-field/parts/`).
`TokenFieldAfter.svelte` renders the hidden `<textarea>` and the two status regions after the Root's
children; `TokenFieldInput.svelte` renders the first value's content once and leaves it to the
controller.

`masked-input` is not in upstream; the spec is `docs/design/log/masked-input.md` (decision 67) and the neutral suite `tests/ui/src/masked-input/`. Parts only, generated from `maskedInputPrimitive` (`src/masked-input/parts/`; hooks in `maskedInputParts.svelte.ts`). The Root renders the hidden input as its last child (`MaskedInputRootContent.svelte`) and reports focus from `focusin`/`focusout`; the Guide's `children` snippet gets the part's state through `usePartState` (BN-506, `docs/design/log/as-built/506-svelte.md`).

`currency-input` is not in upstream; the spec is `docs/design/log/currency-input.md` (decision 68) and the neutral suite `tests/ui/src/currency-input/`. Parts only, generated from `currencyInputPrimitive`, built as MaskedInput is (`currencyInputParts.svelte.ts`; BN-506).

`textarea-autosize` is not in upstream; the spec is `docs/design/log/textarea-autosize.md` (decision 69) and the neutral suite `tests/ui/src/textarea-autosize/`. One generated part over `textareaAutosizePrimitive` (`TextareaAutosize` is its Root); a render snippet writes the server's text (BN-507).

`week-calendar` and `week-picker` are not in upstream; the spec is `docs/design/log/week-picker.md`
(decision 71) and the neutral suites `tests/ui/src/week-calendar/` and
`week-picker/`. Both are generated over their dom primitives (`weekCalendarPrimitive`,
`weekPickerPrimitive`, BN-500). `src/week-calendar/weekCalendarParts.svelte.ts` is the Root's Field
link (`WeekCalendarFieldLink`), the text direction, and the hooks that give the Rows, Cells and Days
their grid month, row and cell through contexts; the status region is the Root's last child
(`WeekCalendarRootContent`) and the hidden input follows it (`WeekCalendarAfter`). The Grid's
`children` snippet takes the grid (`weeks`, `weekdays`, `month`, `label`), `WeekPicker.Value`'s takes
the week (`null` when none). `GridHeader`, `GridBody` and `GridRow` are its own keyed slots (`CalendarSection.svelte` with `week-calendar`, BN-634). `WeekPicker.Root`
is the Popover's `Root` around the generated one, with the hidden input as the generated Root's last
child (`WeekPickerAfter`); `weekPickerParts.svelte.ts` is its options from the Popover and its Field
link. `WeekPicker.Calendar` renders no hidden input: it sets a context the WeekCalendar's `After`
reads, so the Root's props stay the public ones. The Popup's touched check listens to `focusout`,
as React's bubbling `onBlur` does.

`transfer-list` is not in upstream; the spec is `docs/design/log/transfer-list.md` (decision 65)
and the neutral suite `tests/ui/src/transfer-list/`. Its parts are generated over
dom's `transferListPrimitive` (`bun scripts/ui/gen-parts.ts transfer-list --framework svelte`):
`Root`, `Source`, `Target`, `Label`, `Filter`, `Empty` and `Action` in `src/transfer-list/parts/`.
Each `List` is an instance of `transferListListPrimitive` of its own (the listbox engine), made by
the hand-written `TransferListList.svelte` the way `Tree.Group` is, with `Item`, `ItemText` and
`ItemIndicator` its parts. `transferListParts.svelte.ts` holds the hooks: the Root's `direction` and
whether the author passed `onValueChange`, its Field link (`TransferListFieldLink`, written before
the parts and synced after the commit with the controller's `sync()`), and the Source and Target,
which give the parts inside them their side and three ids (the List's, the Empty's, the Label's); a
part outside a side warns and takes the available one. `TransferListRootContent.svelte` renders the
children, one hidden input per chosen item, the validation input and the status region inside the
Root's element; the Root resets the Field, Labelable and Fieldset contexts for its parts. The Root
attaches after the Lists and Items, which register with the controller on their own, and is
released before the status region is (`attachRootAfterParts(instance, true)`), so `dispose()` still
empties the region. A List renders its `children` snippet as `(item, index)` for each shown item and
shares its Virtualizer registry with a `Virtualizer` among its children. An Action's own
`aria-disabled` (a `Toolbar.Button`'s) gives way to whether the action applies.

`sortable-list` is not in upstream; the spec is `docs/design/log/sortable-list.md` (decision 72) and
the neutral suite `tests/ui/src/sortable-list/`. The five parts are generated over dom's
`sortableListPrimitive` (`bun scripts/ui/gen-parts.ts sortable-list --framework svelte`, BN-518,
`docs/design/log/as-built/518-svelte.md`; hooks in `sortableListParts.svelte.ts`, types in
`types.ts`); `SortableListController` stays dom's. The Root's hook writes and syncs dom's
`SortableListFieldLink` with the Field, Form and labelable contexts, attaches after the parts it
holds, calls `afterRender()` in an `$effect` that reads the value, the snapshot and the options, and
then gives its parts a Field of their own. `SortableListRootContent.svelte` renders the children, the
`instructions` and `status` parts, one hidden input per entry and the validation input. The List's
content calls its `children` snippet as `(item, index)` for each entry of the value, keyed by item
when the entries are distinct and by index when they are not, so a reorder moves the Item elements.
The Item shares its value and its own `disabled` with the Handle and the MoveButtons in it through
a context; the Handle's keys, including the Escape that keeps a Dialog open, are the primitive's, on
the element itself. A List given static children instead of a per-item snippet renders them once for
every entry of the value.

`json-tree-view` is not in upstream; the spec is `docs/design/log/json-tree-view.md` (decision 73)
and the neutral suite `tests/ui/src/json-tree-view/`. The parts are generated over dom's
`jsonTreeViewPrimitive` (`bun scripts/ui/gen-parts.ts json-tree-view --framework svelte`, BN-519; hooks in
`jsonTreeViewParts.svelte.ts`, types in `types.ts`), whose tree is its own instance: the Root's hook
shares it with the parts as Tree's instance, so ItemContent and ItemToggle are Tree's hooks.
`JsonTreeViewRootContent.svelte` renders the Root's `children` snippet `(node)` for the top-level nodes
(or through the Virtualizer for each row when `virtualized`) and the Empty part with the labels'
`noMatches`; `JsonTreeViewRootAfter.svelte` renders the status region and the type descriptions. The
Group is hand-written (`JsonTreeViewGroup.svelte`): Tree's Group around the node's members, each
rendered by the Root's snippet, nothing while `virtualized`. The Key, Value and Count render the
query's matches in a `<mark>` and the count's text when they get no children, and the Item renders
nothing without a `node`. `expanded` is a plain prop with `onExpandedChange`, as Tree's.

`infinite-scroll` is not in upstream; the spec is `docs/design/log/infinite-scroll.md` (decision 75)
and the neutral suite `tests/ui/src/infinite-scroll/`. The eight parts are generated
over dom's `infiniteScrollPrimitive` (`bun scripts/ui/gen-parts.ts infinite-scroll --framework svelte`,
BN-517, `docs/design/log/as-built/517-svelte.md`; hooks in `infiniteScrollParts.svelte.ts`, types in
`types.ts`). dom's `InfiniteScrollController` decides every load and key. The Root's hook queues
`afterRender()` from an `$effect` that reads the options and the controller's snapshot (a microtask,
so the Articles bound in the same flush are counted), and its content renders the status region
after the children. An Article's mount and unmount queue it too. A Trigger whose side ends hands
focus on to an Article through dom's Trigger binding. An Article, a Trigger
and the state parts are keyed by their `$props.id()`; a Sentinel gives its side to the parts inside
it through a context. The Feed's keys and focus handling are dom's listeners. The Trigger, Loading,
Error and End mount and unmount with the status. `actionsRef` is a `{ current }` object.

`overflow-list` is not in upstream; the spec is `docs/design/log/overflow-list.md` (decision 76) and
the neutral suite `tests/ui/src/overflow-list/`. The parts are generated over dom's
`overflowListPrimitive` (`overflow-list/parts`; types in `overflow-list/types.ts`), and dom's
`OverflowListController` does every measure and write. The Root's hook (`overflowListParts.svelte.ts`)
mounts the controller from an `$effect` of its own, not from the part's attachment: Svelte runs a
parent's attachment before its children's, and a Root with no size keeps the first state it
committed, so the Items must have registered first. It also calls `afterRender()` in an `$effect`
over the options and the snapshot. `OverflowListRootContent` renders the prehydration script as
`{@html}` after the children while `renderBeforeHydration` is set and the instance has not hydrated;
Svelte does not warn for an attribute that differs in a hydration, so no `suppressHydrationWarning`
equivalent exists. The Indicator's `children` snippet gets `{ hiddenCount, label }` from
`OverflowListIndicatorContent`, which reads `alwaysVisible` from a context the part's hook sets.
`HiddenItems` is hand-written (it has no slot): it renders its snippet once per entry of
`getOverflowListHiddenItems`. `actionsRef` is a `{ current }` object, set to `null` when the Root
unmounts. Outside a menubar `Menu.Trigger` takes `composite` from the nearest composite root, as React's
`useButton` does, so a trigger in a `Tabs.List` or a `Toolbar` is not a second tab stop.

`visually-hidden` is not in upstream; the spec is `docs/design/log/visually-hidden.md` (decision 77)
and the neutral suite `tests/ui/src/visually-hidden/`. The part is generated from
`visuallyHiddenPrimitive` (`visually-hidden/parts`, exported as `VisuallyHidden`), so an app
`style` (string or object) is merged over the hidden style. The package re-exports `visuallyHiddenStyle` and
`visuallyHiddenCssText` from core; a Svelte `style` attribute takes the string form,
`style={visuallyHiddenCssText}`.

`skip-nav-link` is not in upstream; the spec is `docs/design/log/skip-nav-link.md` (decision 78) and
the neutral suite `tests/ui/src/skip-nav-link/`. The part is generated from
`skipNavLinkPrimitive` (`skip-nav-link/parts`, exported as `SkipNavLink`): the app's `onclick` runs
before the part's (its `preventBaseUIHandler()` skips it), and the root's hook
(`skipNavLinkParts.svelte.ts`) leaves an app `href` out of the part's props, so it is replaced by
`#targetId`. The primitive keeps `focused` and `pressed` and checks the focus on bind.

`live-announcer` is not in upstream; the spec is `docs/design/log/live-announcer.md` (decision 79)
and the neutral suite `tests/ui/src/live-announcer/`. The part is generated from
`liveAnnouncerPrimitive` (`live-announcer/parts`, exported as `LiveAnnouncer`); its content
(`LiveAnnouncerContent.svelte`) renders the `polite` and `assertive` slots (`svelte.skip`, one `Part`
each)
in place of the app's `children`, and the primitive registers the three elements with dom once all
are bound. No framework code writes the text. `announce` and the `AnnounceOptions` type are
re-exported from the package root.

`hotkeys` is not in upstream; the spec is `docs/design/log/hotkeys.md` (decision 85) and the neutral
suite `tests/ui/src/hotkeys/`. It has no part, hook or attachment: `registerHotkey`,
`matchesHotkey` and `getHotkeyKeys` (dom's, which fill the platform), `isValidHotkey` and the
`RegisterHotkeyOptions`, `HotkeyCallback` and `HotkeyPlatformOptions` types are re-exported from the
package root. Register from `$effect(() => registerHotkey('Mod+K', open))`, or with
`{@attach (node) => registerHotkey('Mod+K', open, { control: node })}`; the returned cleanup is what
the effect or the attachment runs on teardown.

`meter-group` and `progress-group` are not in upstream; the spec is
`docs/design/log/meter-group.md` (decision 55) and the neutral suites
`tests/ui/src/meter-group/` and `src/progress-group/`. The parts are generated from
`meterGroupPrimitive` and `progressGroupPrimitive` (`<id>/parts`) and, for the Item, from the
nested `<id>-item` primitive (`<id>/item`, the `meter-group-item` and `progress-group-item` targets,
`SHARED_MODULES`): the Item's `before` hook (`meterGroupParts.svelte.ts`) hands it the group's
instance as its internal `root` option. The Value and ItemValue content
(`MeterGroupValueText.svelte`, `MeterGroupItemValueText.svelte`, and the Progress ones) format with
`getMeterGroupValueChildren` / `getMeterGroupItemValueChildren` through `useSelect` and
`resolveFormatLocale`, and call the `children` snippet with the formatted and raw value. The
Item's content is `internals/RangePresentation.svelte`. The development warnings run in the
primitive.

`virtualizer` is not in upstream's release; the spec is `docs/design/log/virtualizer.md` and the
neutral suite `tests/ui/src/virtualizer/`. `Virtualizer` is the generated Root over
dom's `virtualizerPrimitive` (`bun scripts/ui/gen-parts.ts virtualizer --framework svelte`, BN-517,
`docs/design/log/as-built/517-svelte.md`; hooks in `virtualizerParts.svelte.ts`, types in
`types.ts`), with dom's `VirtualizerController` kept per instance. Rows are the `children` snippet
`(item, index, props)`; group headers and the end content are the `groupHeader` and `trailing`
snippets. `props.style` is text and the measuring ref is an attachment under a symbol key, so
`<div {...props}>` spreads both; `columnStart` and `columnEnd` are readable and not spread. The Root
is a `<tbody>` in the table layout, with the padding rows in a `<tbody>` before and after it. It
binds in an effect after the spacer, window and rows have written their styles, so the controller
measures the finished DOM. `actionsRef` takes a `{ current }` object, and the same methods are on the
component (`bind:this`). Listbox, Combobox, Autocomplete, Select, Tree, Tree Select, Cascader, Grid
List and DataTable publish a host through Svelte context (`virtualizer/context.svelte.ts`) and use a
Virtualizer rendered inside them.

`focus-trap` is not in upstream; the spec is `docs/design/log/focus-trap.md` (decision 54) and the
neutral suite `tests/ui/src/focus-trap/`. `FocusTrap` is the generated Root over dom's
`focusTrapPrimitive` (`bun scripts/ui/gen-parts.ts focus-trap --framework svelte`, BN-526,
`docs/design/log/as-built/526-svelte.md`): the region's `bind` activates the trap, tracks the
interaction type and re-marks the page after each commit, and its content renders the two focus
guards (generated, not exported) around the children while it is active. `active` is `$bindable`.
`initialFocus`, `finalFocus` and `inside` items take an element or a `{ current }` object.

`signature-pad` is not in upstream; the spec is `docs/design/log/signature-pad.md` (decision 53) and
the neutral suite `tests/ui/src/signature-pad/`. The seven parts are generated over
dom's `signaturePadPrimitive` (`bun scripts/ui/gen-parts.ts signature-pad --framework svelte`, BN-514,
`docs/design/log/as-built/514-svelte.md`; hooks in `signaturePadParts.svelte.ts`, types in
`types.ts`). The Root's hook writes and syncs dom's `SignaturePadFieldLink` with the Field, Form and
labelable contexts (again on a change of the version of the controller's state, the value, the options
and the label id), and its content renders the children and the hidden input, the Field's validation
input; the status region is rendered after it. The Control's content renders the state text after the
children and the Strokes' content one `path` per stroke, the stroke in progress last, through
`svelte:element`. The Control's keys and its pointer session are dom's native listeners on the element,
so its Escape during a stroke stops before a Dialog's listener on the document. A part outside a Root
renders on one instance of its own with the `outside` option: its element without behaviour, warning
once mounted.
`composite` is not in upstream (upstream has the engine only as an internal); the spec is
`docs/design/log/composite.md` and the neutral suite `tests/ui/src/composite/`.
`Composite.Root` and `Composite.Item` are generated over dom's `compositePrimitive`
(`bun scripts/ui/gen-parts.ts composite --framework svelte`, BN-526,
`docs/design/log/as-built/526-svelte.md`), a roving focus group: the Root writes the direction
(`useCompositeRoot`, `src/composite/compositeParts.svelte.ts`), the Items are its keyed slot, keyed by
their `$props.id()` and guessing their index from their render order until the first map
(`guessCompositeIndex`), so the server and the first client render put the tab stop on the Item at the
default index. The app's `tabindex` on an Item is dropped, as the roving one replaces it. The control is
`highlightedIndex` and `defaultHighlightedIndex` (not bindable) with
`onHighlightedIndexChange(index, eventDetails)`; `onLoop` gets the native `KeyboardEvent`. The Root's
keys run on its root element (`handleKeysAtRoot`: after the delegated handlers at and below it, before
the ones above), not on the document as the other roving groups' do, so a key it handled does not reach
an ancestor's handler with `stopEventPropagation`. The neutral test tree matches list children by
position, so three tests that insert an item before the tab stop are divergences; a keyed `{#each}` keeps
the stop on its element. The adapter's internal composite (`internals/composite.svelte.ts`,
`CompositeList.svelte`) is unchanged and stays for Tabs, Menubar, Carousel and the Combobox family: it binds
an item's focus handler to `focusin`, reports it through the controller's `onItemFocus` (`focus-in`) and puts
the controller's `onPointerDown` and `onBlur` (as `focusout`) on the root.

`grid-list` is not in upstream; the spec is `docs/design/log/grid-list.md` and the neutral suite
`tests/ui/src/grid-list/`. The ten parts are generated over dom's `gridListPrimitive`
(`bun scripts/ui/gen-parts.ts grid-list --framework svelte`, BN-518,
`docs/design/log/as-built/518-svelte.md`; hooks in `gridListParts.svelte.ts`, types in `types.ts`);
`GridListController` stays dom's. The Root's hook shares the api's Virtualizer registry with a
`Virtualizer` among its children, attaches after the rows, which register with the controller on
their own, and takes its keys after the delegated handlers of the rows (dom's `keysAfterRows`), so a
control in a row that prevents a key is seen. An Item gives the parts inside it its `GridListRow`
through a context and reads its virtualizer row for `index`; the ids a row reads (`ItemText`,
`ItemDescription`, `GroupLabel`) come from the elements those parts register, so the server markup
already carries `aria-labelledby` and `aria-describedby`. `ItemIndicator` stays mounted through its
exit. The status region renders after the Root's element.

`emoji-picker` is not in upstream. Its parts are generated over dom's `emojiPickerPrimitive`
(`bun scripts/ui/gen-parts.ts emoji-picker --framework svelte`, hooks in `emojiPickerParts.svelte.ts`, types in
`types.ts`). `List`, `Group`, `GroupLabel`, `Row` and `Item` are hand-written: each takes its model (`group`, `row`,
`cell`) as a prop and renders its default content from it, and `List` calls its `children` snippet with
`{ groups, count }`. The Root's hook is `useFormControl` (the hidden input only while `selectable`), and the status
region renders after the Root's element.

`time-picker` and `time-range-picker` are not in upstream. Their Roots are generated over dom's
`timePickerPrimitive` and `timeRangePickerPrimitive` (`bun scripts/ui/gen-parts.ts time-picker|time-range-picker
--framework svelte`) and wrapped in the pickers' `PickerRoot`, with DatePicker's and DateRangePicker's
parts around them. `List`, `Columns`, `Column`, `ColumnLabel` and `Option` are hand-written: `List`
and `Column` render an `Option` per time, or call their `children` snippet with `{ options, empty }`,
an `Option` takes its model as `option`, and `Columns` renders a `Column` per segment of the field
when it has no children.

`sidebar` is not in upstream. Its 23 parts are generated over dom's `sidebarPrimitive`,
`sidebarGroupPrimitive` and `sidebarMenuItemPrimitive` (`bun scripts/ui/gen-parts.ts
sidebar|sidebar-group|sidebar-menu-item --framework svelte`); a Group and a MenuItem make their
instance with the sidebar's (`sidebarParts.svelte.ts`), and the Root's content
(`SidebarRootContent.svelte`) renders the local-storage prehydration script after its children
while hydrating.

`lightbox` is not in upstream. Its 20 parts are generated over dom's `lightboxPrimitive`
(`bun scripts/ui/gen-parts.ts lightbox --framework svelte`); the Viewport
(`LightboxViewport.svelte`) renders its `item` snippet `(item, index)` once per index it keeps
rendered, and the Value (`LightboxValueContent.svelte`) renders "2 of 5" when it has no children.

`availability-grid` is not in upstream. Its 12 parts are generated over dom's
`availabilityGridPrimitive` (`bun scripts/ui/gen-parts.ts availability-grid --framework svelte`); the
hooks are `src/availability-grid/availabilityGridParts.svelte.ts`. The Grid's `children` snippet gets
the layout and ActiveCell's the slot shown; DayHeader and TimeHeader render their content in a
`<button>`.

`calendar-heatmap` is not in upstream. Its 14 parts are generated over dom's
`calendarHeatmapPrimitive` (`bun scripts/ui/gen-parts.ts calendar-heatmap --framework svelte`); the
Grid renders its `children` snippet with the layout, ActiveDay with the day it shows, and a
MonthHeader, WeekdayHeader and LegendItem without children their default text
(`CalendarHeatmapText.svelte`). A LegendItem's key is its level, so the id the Cells point to is the
same on the server and on the client.

`prompt-input` is not in upstream. Root and Submit are generated over dom's `promptInputPrimitive`
(`bun scripts/ui/gen-parts.ts prompt-input --framework svelte`) and the Input over
`promptInputInputPrimitive` (`prompt-input-input`), with the hooks in
`src/prompt-input/promptInputParts.svelte.ts`. The Root renders the status region after its children
(`PromptInputRootContent.svelte`) and the Input the key description after the textarea
(`PromptInputKeyHint.svelte`).

`inline-completion` is not in upstream. Root and Accept are generated over dom's
`inlineCompletionPrimitive` and the Input over `inlineCompletionInputPrimitive`, with the hooks in
`src/inline-completion/inlineCompletionParts.svelte.ts`. The Ghost is written by hand, as the
component writes its content. A `PromptInput.Input` inside the Root takes its suggestions.

`image-compare` is not in upstream. Its parts are generated over dom's `imageComparePrimitive`
(`bun scripts/ui/gen-parts.ts image-compare --framework svelte`), with the hooks in
`src/image-compare/imageCompareParts.svelte.ts`: the Root passes the text direction, and the Handle
renders its `<input type="range">` after its children (`ImageCompareHandleContent.svelte`) with the
Handle's `aria-*` names, `getAriaValueText` and `inputRef` moved onto it.

`phone-input` is not in upstream. Its Root, Trigger, Input, Value, Flag and CallingCode are generated
over dom's `phoneInputPrimitive` (`bun scripts/ui/gen-parts.ts phone-input --framework svelte`),
with the hooks in `src/phone-input/phoneInputParts.svelte.ts`: the Root is a popup root with its own
group element (`rootRest`) and renders the hidden inputs after its children
(`PhoneInputRootContent.svelte`); the picker's parts are the Combobox's.

`voice-recorder` is not in upstream; the neutral suite `tests/ui/src/voice-recorder/` is its spec. Its
parts are generated over dom's `voiceRecorderPrimitive` (`bun scripts/ui/gen-parts.ts voice-recorder
--framework svelte`), with the hooks in `src/voice-recorder/voiceRecorderParts.svelte.ts`.

`payment-card` is not in upstream; the neutral suite `tests/ui/src/payment-card/` is its spec. Its parts are
generated over dom's `paymentCardPrimitive` (Root, Brand) and one primitive for each of Number,
Expiry and Cvc (`bun scripts/ui/gen-parts.ts payment-card --framework svelte`, and
`payment-card-number`, `payment-card-expiry`, `payment-card-cvc`).

`bottom-navigation` is not in upstream; the neutral suite `tests/ui/src/bottom-navigation/` is its spec. Its parts are
generated over dom's `bottomNavigationPrimitive` (Root, List) and, for the Item, the nested
`bottomNavigationItemPrimitive` (Item, Link, Icon, Label, Badge): `bun scripts/ui/gen-parts.ts
bottom-navigation --framework svelte` and `bun scripts/ui/gen-parts.ts bottom-navigation-item
--framework svelte`, with no hooks and no hand-written content.

`alphabet-index` is not in upstream; the neutral suite `tests/ui/src/alphabet-index/` is its spec. Its parts are
generated over dom's `alphabetIndexPrimitive` (`bun scripts/ui/gen-parts.ts alphabet-index --framework svelte`),
with the List's name in `src/alphabet-index/alphabetIndexParts.svelte.ts` and the Bubble's default text in
`AlphabetIndexBubbleText.svelte`.

`citation` is not in upstream; the neutral suite `tests/ui/src/citation/` is its spec. Its parts are
generated over dom's `citationPrimitive` (`bun scripts/ui/gen-parts.ts citation --framework svelte`),
with the keys and the ListItem's source in `src/citation/citationParts.svelte.ts`, the default texts in
the `Citation*Text.svelte` files and a hand-written `CitationTrigger.svelte`, which picks its element.

`drill-down-menu` is not in upstream. Its parts are generated over dom's `drillDownMenuPrimitive`
(Root, Viewport) and `drillDownMenuLevelPrimitive` (Level, Back, Title, List, Item, Link, Trigger):
`bun scripts/ui/gen-parts.ts drill-down-menu --framework svelte` and `bun scripts/ui/gen-parts.ts
drill-down-menu-level --framework svelte`. A Level is given the Root's instance
(`src/drill-down-menu/drillDownMenuParts.svelte.ts`), and `path` is bindable.

`log` is not in upstream. Its parts are generated over dom's `logPrimitive` (`bun scripts/ui/gen-parts.ts log
--framework svelte`), with the key of an Item in `src/log/logParts.svelte.ts`, JumpToEnd's default text in
`LogJumpText.svelte` and a hand-written `LogViewport.svelte`, which renders the prehydration script.

`wheel-picker` is not in upstream. Root, ColumnLabel and Indicator are generated over dom's
`wheelPickerPrimitive` (`bun scripts/ui/gen-parts.ts wheel-picker --framework svelte`); Column and Item
are hand-written over `wheelPickerColumnPrimitive` (`src/wheel-picker/`). The Column takes a
`children(item)` snippet, rendered for each of `items`.

`list-detail` is not in upstream. Its parts are generated over dom's `listDetailPrimitive` (Root, List, Item, Detail,
Title, Back, Empty): `bun scripts/ui/gen-parts.ts list-detail --framework svelte`, with no hooks. `value` is bindable.

`link-card` is not in upstream. Its parts are generated over dom's `linkCardPrimitive` (Root, Link): `bun
scripts/ui/gen-parts.ts link-card --framework svelte`. The Root adds delegated `onclick` and `onauxclick`
(`src/link-card/linkCardParts.svelte.ts`), so a press is read after the handlers inside the card.

`data-table` is not in upstream; the spec is `docs/design/log/data-table.md` and the neutral suite
`tests/ui/src/data-table/`. Its parts are generated over dom's `dataTablePrimitive`
(`bun scripts/ui/gen-parts.ts data-table --framework svelte`) in `src/data-table/parts/`, one instance
with keyed Rows and cells; `dataTableParts.svelte.ts` holds the hooks. The Root shares the api's
Virtualizer registry with a `Virtualizer` among its children (`layout: 'table'`, the collection
`rows`), resets the section, row, column header and checkbox contexts, attaches after its rows and
cells, and calls the api's `sync()` after what it reads changes: the props, the registered parts
(`revision`) and the sort. A section gives its Rows their section (a Row a Virtualizer renders outside
one is a body row); a Row gives the parts inside it a `DataTableRowPart` (its key, section, own props
and a Virtualizer row's rendered columns) and spreads its Virtualizer row's props, its style first;
a ColumnHeader gives its SortTrigger and SortIndicator a `DataTableHeaderPart`; a checkbox gives its
indicator a `DataTableCheckboxPart`, and the indicator stays mounted through its exit. The Empty row
gives its cells a placeholder row, so they take no row state. The status region renders after the
Root's element (`DataTableStatus.svelte`).

`treegrid` is not in upstream; the spec is `docs/design/log/treegrid-research.md` and the neutral
suite `tests/ui/src/treegrid/`. Its parts are generated over dom's `treegridPrimitive`
(`bun scripts/ui/gen-parts.ts treegrid --framework svelte`) in `src/treegrid/parts/`, with the hooks in
`treegridParts.svelte.ts`, built as Data Table's: the Root shares the api's Virtualizer registry with a
`Virtualizer` among its children (the visible rows are its collection), resets the contexts, and calls
`sync()` after the props, the registered parts, the expanded items, the sort or the value change; a
Row takes the `row` its Body gives and hands its parts a `TreegridRowPart`. `Body`'s `children` is a
snippet called once with the visible rows (`TreegridBodyContent.svelte`): render each one's `Row` in an
`{#each rows as row (row.value)}` and put `Empty` or a Virtualizer beside it. The neutral adapter
turns upstream's per-row function child into that snippet. The status region renders after the Root's
element (`TreegridStatus.svelte`).

`stepper` is not in upstream; the spec is `docs/design/log/stepper.md` and the neutral suite
`tests/ui/src/stepper/`. The parts are generated over dom's `stepperPrimitive`
(`stepper/parts`; types in `stepper/types.ts`) and `StepperController` stays dom's. The Root's hook
(`stepperParts.svelte.ts`) writes the direction to the roving group, runs `sync()` in an `$effect`
over the options, the controller's `version` and the value, and holds the Items' registration: the
controller seeds the completed steps of a linear stepper on its first read of the steps, and a
selector reads at each change, so the Items of the first render register in one batch once their
parts have bound, as React's refs do (an Item mounted later registers at once). Each Item gives its
parts its value and flags through a context (the primitive's internal `item` prop), and every part
of an Item passes a key of its own and, for the Title, the Description, the Trigger and the Panel,
the id the controller reads from the element. `Stepper.Trigger` is hand-written: it renders the
generated `trigger` (a button, a tab in `pattern="tabs"`) or the generated `link` (an `<a>` in the
list pattern with `getStepHref`, inside an Item). The Title's content ends with the generated
`titleState` part when the state text is not empty; the Indicator's content is the position unless
it has children; `Stepper.Value` takes a `children` snippet of the values. The status region
is a hand-written part rendered after the Root. Fields outside a Form register in one shared
registry, as upstream's default `FormContext` does, so a Stepper outside a Form validates the
Fields of its step. `Stepper.Panel`'s state has no `transitionStatus` at run time, as in the React
mirror; the element carries `data-starting-style` and `data-ending-style`.

`tags-input` and `tag-group` are not in upstream; the spec is `docs/design/log/tags-input.md` and
the neutral suites `tests/ui/src/tags-input/` and `tag-group/`. The parts are
generated over dom's `tagGroupPrimitive` and `tagsInputPrimitive`
(`bun scripts/ui/gen-parts.ts tag-group|tags-input --framework svelte`); the hooks are in
`src/tag-group/tagGroupParts.svelte.ts`, `src/tags-input/tagsInputParts.svelte.ts` and, for the
tag parts both share, `src/internals/tag-list/tagParts.svelte.ts`. A Tag keys itself by its part's
id and puts its `TagPartTag` in a context; `TagContent`, `TagText`, `TagRemove` and `TagEditInput`
read it and pass it to their slot as `tag`. `TagText` renders `String(value)` with no children
(`TagTextContent.svelte`). Both Roots attach after their Tags (`attachRootAfterParts`), so the
group is not empty before they register. Tag Group's tags are the app's, so its Root reads the
order again (`syncOrder`) from a `MutationObserver` on its subtree, which sees a keyed reorder the
Root itself does not render; Tags Input reads it again after each update of its value. Tags Input's
Root is its Field's control (`TagsInputFieldLink`, written in a pre effect and synced in an effect,
as Editable's); its content renders the hidden input the Field validates and one `nameInput` per tag.
The Input is hand-written (`TagsInputInput.svelte`): it renders the count after the element, with its
id as the Input's `aria-describedby`, and binds before a part that renders it (an Autocomplete's
Input) through the part's `attach` option, so that part's skip of its own handlers does not skip the
Input's. `flush` is `flushSync`, so `TagEditInput` is in the DOM when an edit focuses it. A
`TagEditInput` outside a Tag is never present, so the hook warns for it from an effect. The status
region is `internals/tag-list/TagListStatus.svelte`, rendered after the Root. The tag-group Root's
options are typed `any` in the generated file (`anyOptions`): its generic callbacks take `Value`.

`editable` is not in upstream; the spec is `docs/design/log/editable.md` and the neutral suite
`tests/ui/src/editable/`. The parts are generated over dom's `editablePrimitive`
(`bun scripts/ui/gen-parts.ts editable --framework svelte`); `src/editable/editableParts.svelte.ts`
holds the hooks. The Root's `flush` option is `flushSync`, so the Input is in the DOM when an edit
start focuses it; the primitive calls `instance.settle()` inside it. The Root writes the Field link
in a pre effect and syncs it in an effect; its content renders the hidden input the Field validates
and the `name` input after the children, and `EditableStatus.svelte` the status region after the
Root. A trigger outside a Root renders on a shared detached instance with `outside` set. A
`<textarea>` from `render` is found from the mounted element, so the Input drops `type` once it has
mounted. The Input's Escape is the primitive's listener on the element, so a Dialog's Escape
listener on the document runs after it. `value`, `inputValue` and `editing` are `$bindable`, and the
Root also takes the primitive's `defaultInputValue`. The Preview's `dblclick` handler is passed as
`onDblclick`. `test/editable-idioms.svelte.test.ts` is the idiom audit.

### Color Mode

Color Mode is the light, dark or system choice of the document. It is state, not a component: a store
the app creates once, a script for `<head>` and, for a server, two helpers. The choice is written on
`<html>` (`data-color-mode`, `data-color-mode-preference`, `darkClass`, `style.colorScheme`).

```ts
// color-mode.ts
import { createColorMode } from '@hamur/ui-svelte/color-mode'

export const colorMode = createColorMode()
```

`getColorModePrehydrationScript(colorMode.options)` is the text of a classic `<script>` for
`<head>`, which the app writes with its CSP nonce, after any `theme-color` meta; the app also writes
`<meta name="color-scheme" content="light dark">` once. With `storage: 'cookie'` a server reads the
choice with `readColorModeCookie` and writes it with `getColorModeRootAttributes`.

```svelte
<script lang="ts">
  const state = useColorMode(colorMode, { serverPreference })
</script>

<!-- Read the fields from the object; destructured values do not update. -->
<button type="button" onclick={() => state.setPreference('dark')}>{state.mode}</button>
```

`serverPreference` is the choice the server read; pass the same value on the server and for the first
client render, which both show it before the store's state.

The control is one of the library's own parts: a Menu with a `RadioGroup` (`closeOnClick` on each
item), a SegmentGroup, or a Toggle for two states (`pressed` while `mode` is `'dark'`, with a label
that does not change).

## Build

`bun run build` runs `svelte-package` (`src` → `dist`: the `.svelte` files as sources with `lang="ts"`, which Svelte 5 compiles, `.ts` to `.js`, and `.d.ts` per file), then `scripts/ui/release/finalize.ts`, which writes a publishable `dist/package.json` (`exports` with `types`, `svelte` and `default` per `./<component>`, `sideEffects: false`, workspace versions resolved) and bundles the `@hamur/ui-utils` modules the output imports into `dist/vendor/utils/`. Shipping sources rather than compiled components leaves the server and client compilation to the app. `bun scripts/ui/pack-check.ts --frameworks svelte` installs the packed tarball in a fresh Vite app.

## Tests

`bunx vitest run --project svelte` runs the package's own tests (`test/*.svelte.test.ts`) and the hand-translated upstream tests (`test/upstream`); `NEUTRAL_COMPONENTS=<id,...> bunx vitest run --project neutral-svelte` runs upstream's test files as they are on the Svelte parts. A translated file whose every passed title also passes in its neutral twin, in jsdom and in Chromium, is retired (BN-355): `bun scripts/ui/translated-coverage.ts` lists those files and the titles only a translation covers, which stay in `test/upstream`.

## Decisions

### `render`

`render` is a snippet, `Snippet<[props, state]>`. It receives the merged props (Base UI props, state `data-*` attributes, the user's attributes, event handlers, the ref) and the state, and spreads them on its element:

```svelte
<Switch.Root>
  {#snippet render(props, state)}
    <button {...props} data-on={state.checked}><Switch.Thumb /></button>
  {/snippet}
</Switch.Root>
```

`props.children` is the part's own content snippet. Svelte ignores `children` when it is spread on an element, so it is safe to spread; call `{@render props.children?.()}` to place it. The consumer can also write the content inline, as above. This replaces React's element-or-function `render`; there is no `cloneElement` in Svelte, so there is no element form.

### `class` and `style`

Svelte's own names are used instead of `className`. `class` takes a string, an array or an object (clsx, as in Svelte), or a function `(state) => ClassValue`. `style` takes a string, an object or `(state) => string | object`. Both merge with the part's own values; they do not replace them.

### Refs

`ref` is a bindable prop: `<Switch.Root bind:ref={element}>`. It is set to the DOM element (never a component instance) and back to `null` on unmount. Refs are implemented as a spreadable attachment (`createAttachmentKey`) inside the merged props, so a `render` snippet that spreads `props` gets the ref for free, and so does a component the props are spread onto. Internal refs use the same attachment.

### State and events

- Event details keep the upstream API: callback props `onCheckedChange(checked, details)`, `onValueChange(value, details)`, `onFormSubmit(values, details)`, with `details.cancel()`, `reason` and `event`.
- Native event props use Svelte names (`onclick`, `onkeydown`). They are converted to the neutral React names and merged with the part's handlers, in the same order as the other adapters, so `event.preventBaseUIHandler()` works.
- `checked` and `value` are controlled when defined on the first render, like the other adapters. `bind:checked` is not supported: a bound prop cannot be told apart from a one-way controlled one, and a controlled part must not accept writes it did not approve. Use `checked` with `onCheckedChange`.
- Imperative handles are exported functions on the instance: `Form.validate(fieldName?)` and `Field.Root.runValidation()` (named so it does not clash with the `validate` prop).
- Context is `setContext`/`getContext`; values are objects with getters over `$state` and `$derived`.
- An effect runs before the parts after it in the tree have updated. Code that measures or reads styles where upstream uses a layout effect (after the whole commit) waits for `tick()`: the NavigationMenu trigger measured an empty popup and broke its enter transition otherwise (BN-285).

### Shared helpers (for Dialog and Menu)

- `src/internals/Element.svelte` is `useRenderElement`: tag, state, `mapping`, `props` array (with the `ATTRS` marker), `attrs` (rest props), `render`, `ref`, `refs`, `children`. The props come from `useElementProps` (`src/internals/elementProps.svelte.ts`); `div`, `span` and `button` render as compiled templates (cloned, no `svelte:element` block), other tags through `svelte:element`, and `render` gets the merged props.
- The list items that render many times (`Combobox.Item`) call `useElementProps` and render their own element, without an `Element` component and its block, and apply the ref with `use:element.ref` (one effect, where a ref attachment in a spread creates four). An action runs after the element's children, so only these leaf parts use it (`leaf: true`); a part that contains other parts keeps the ref in the spread, which runs before its children's (with the action everywhere, a portal's container, `Select.GroupLabel` and a Select closed before its popup attached failed three tests). Their hooks share one `onDestroy` (`useLifetime`, `createSelect`) instead of one per selection.
- `src/internals/render.ts` converts neutral props to Svelte attributes and back (`toSvelteProps`, `fromSvelteAttrs`), using the name tables in `@hamur/ui-core` shared with Vue.
- `src/internals/internals.svelte.ts` holds the contexts and hooks that mirror `packages/ui-vue/src/internals.ts`: form, labelable, field, fieldset, ids, value-changed, transition status, and `useReactiveHost`, core's `ReactiveHost` (raw `$state` cells, `tick()`, `onDestroy`) that `createControllableState` runs on, through `useControllableState(options)`. Every controlled pair takes it there, with upstream's component and state names for the warnings: the Combobox root's two (BN-292), the popups' (BN-293), and Collapsible, Accordion, Tabs, Toggle, ToggleGroup, Switch, Checkbox, CheckboxGroup, RadioGroup, NumberField, Slider, OTPField and Listbox (BN-294); the package has no controlled-state helper of its own. A popup Root's `open` and `triggerId` reach the store's `openProp` and `triggerIdProp` through `syncStoreControlledProps` in `src/internals/popups.svelte.ts`, which calls dom's `syncControlledProp` (upstream's `useControlledProp`) in a pre-effect from the first render on.

### Popups (Dialog, Menu)

- `open` follows the same rule as `checked`: controlled when defined on the first render, paired with `onOpenChange(open, details)`. There is no `bind:open`.
- `Dialog.Root` passes the active trigger's payload to its `children` snippet: `{#snippet children({ payload })}`. `actionsRef` and `handle` are plain props; `Dialog.createHandle()` makes a detached-trigger handle.
- `Portal` takes `container` as an element, a `{ current }` object, a function or `null`. It renders its element in place, so context and snippets keep working, and then moves that element to the container's end, as React appends a portal's children, also when the container is the element it rendered in (a Select's hidden input that follows the Portal stays before the portal node). Its children render after the move. The outside focus guards and the `aria-owns` span stay where the Portal is declared, before whatever follows it there, and move after the portal node only when nothing follows. A `{ current }` object is read again when the Portal's own props or reactive state change, not on every parent render.
- On the client `Element` applies the merged `style` declaration by declaration (an attachment), not as one string, because Svelte writes a changed `style` string as a whole and would drop what other code wrote on the element, such as the hover interaction's `pointer-events`. An element's first style is one `cssText` write, so the `style` attribute holds the browser's serialization as React's leaves it (`border: 0px`, and in Chromium `user-select` without `-webkit-user-select`), not the text as written (BN-307). The anchor positioner still keeps the `--available-*` and `--anchor-*` size variables in state and renders them with the rest of its styles. `Select.Positioner` renders upstream's `100vw`/`100vh` seeds instead, so, as in React, they are written again only when the key comes back (an aligned popup's style lacks them) and `size()`'s pixels stay otherwise. The positioner keeps its middleware until a new one differs by Floating UI's `deepEqual` (functions by their source), as `useFloating` does, and a positioner mounted closed is not positioned until it opens. On the server the style is a plain attribute.
- A `Portal` into a shadow root mounts Svelte's delegated event listeners on that root, and popups forward their capture handlers up the component tree (`usePopupBubbling`), so dismiss logic sees a press inside a portaled nested popup, as with React's synthetic events.
- Development-only checks use `isDevelopment()` (`src/internals/dev.ts`): `DEV` from `esm-env` plus `process.env.NODE_ENV` when it exists.
- `useAnimationsFinished` (`src/internals/animations.svelte.ts`) cancels the earlier pending call and can batch `getAnimations()` lookups (`createAnimationsFinished` in `@hamur/ui-dom`).
- `useOpenChangeComplete` runs a close that completes at once (no animations, or none to wait for) from a later pass of the same flush, not from the effect that started the wait: upstream's runs from a passive effect, after every layout effect of the commit that closed the popup. Run in the same pass, a submenu closed by hovering a parent item unmounted before the parent menu moved focus to that item, and its return focus took focus back to the submenu trigger (or the menu's trigger), so the item lost its highlight. An open completion still runs in the pass that mounts the popup (upstream's popup conformance tests check it in that commit).

## Known differences

- Opening a large Menu is still slower than upstream React, though less (200 items, warm, interleaved: 7.6 ms against 4.5; 10.6 before #192). Why: each item is a component whose hooks create derived values and effects as it mounts (store selections, list registration, the spread-attribute effect and the ref action), and Svelte runs those effects in the flush the open timer waits for, where React's commit leaves its passive effects for later. The rendering overhead #192 targeted is gone: the items render their own compiled template (see "Shared helpers"); what remains is in the item hooks. Close is faster than React's (2.2 ms against 6.0), and mounting many simple parts too (1000 Switches: 63 ms against 125). What to do: nothing for typical menus.
- A form control's root renders the hidden input of a slot with a presence rule (a Switch's and a Checkbox's `uncheckedInput`) only while the rule holds, behind `control.shows(slot)` from `useFormControl`: a control without a `name` and `uncheckedValue` builds no part for it (BN-661).
- `Field.Root` and `Form` take upstream's `actionsRef` (`validate()`, `validate(fieldName?)`); the `FieldRootActions` and `FormActions` types are exported.
- A Portal `container` given as a ref object must have a reactive `current` (a `$state` object) for the portal to follow a replaced element; React reads the ref on every render.
- Svelte's `autofocus` focuses an element only when nothing else has focus; React's `autoFocus` always focuses on mount.
- A popup opened by an event appears in the DOM a microtask after the event finishes dispatching, not while its listeners still run (React renders a discrete event's update during dispatch).
- Svelte delegates events to the root, so handlers rely on the event's `composedPath()`; an event whose path is emptied reaches no part's handler.
- Keyboard text navigation (typeahead) matches an item's `textContent` as upstream does, without trimming. A label written on its own line in a template gets leading whitespace (JSX drops it, Svelte templates keep it), so typing its first letter does not find it. Keep the text next to its tags or set the item's `label`.
- Ids come from `$props.id()`, which the server writes into its markup and the hydration reads back, so a server render and its hydration give the same ids (`base-ui-s1`, where a client-only render gives `base-ui-c1`). `$props.id()` only works at the top level of a component, so each part calls it and opens an id scope (`useIdScope(uid)` in `src/internals/internals.svelte.ts`); the ids the hooks it calls create are `base-ui-<uid>`, then `base-ui-<uid>-2`, and so on. A hook called outside a part's setup falls back to a module counter (`base-ui-svelte-N`).
- Server rendering and hydration (BN-176): every part renders with `render` from `svelte/server` and hydrates with `hydrate` from `svelte` without a warning, leaving the server markup as it is. A layout effect upstream, which runs after React's hydration and never on the server, is `useLayoutPreEffect`: a `$effect.pre` whose first run waits until the part mounted when it hydrates. That is how a label link (`aria-labelledby`, `Field`'s `data-filled`) and a combobox's form ownership appear after the hydration, as upstream's do. `useIsHydrating(uid)` is upstream's `useIsHydrating`: true on the server and through the hydration, false once the part mounted. It keeps a portal out of the hydration (`FloatingPortal` mounts it after), the pre-hydration scripts of `Tabs.Indicator` and `Slider.Thumb` in place until mount, and the `en-US` locale of `Progress`, `Meter` and `Slider` until mount. `preEffect` and `watchPre(..., { server: true })` run their first pass on the server too, for state seeded during render (a `Menu.Trigger`'s `aria-expanded` for a default-open menu). Svelte runs `onDestroy` at the end of a server render, so teardown code there must not assume a browser. `test/server-rendering.svelte.test.ts` server-renders, hydrates and client-renders a basic composition of each part (`test/ssr/compositions`), and `test/server-rendering.showcase.svelte.test.ts` does the same for the showcase's Svelte examples; both compile a server copy of the package inside the test run (`test/ssr/serverGraph.mts`, the `?bnssr` query). The neutral run renders upstream's `renderToString` tests with that server copy (`test/neutral/server.ts`) and hydrates them with Svelte's `hydrate`. What stays out: a hydration held back by a suspending component (`React.Suspense`), and the React 17 `useId` fallback, which mocks React.
- `aria-labelledby` fallback detection runs on mount and when the props it depends on change, not on every commit.
- `ToggleGroup` and `RadioGroup` are parts only, generated by `bun scripts/ui/gen-parts.ts toggle-group|radio-group --framework svelte` over dom's `toggleGroupPrimitive` and `radioGroupPrimitive` (`src/toggle-group/parts/`, `src/radio-group/parts/`); each is the generated Root, which also takes `bind:value`. They are roving-focus groups (`rovingFocusRoot`, BN-450, BN-483): the Toggles and Radios link the group's instance (`useInstance('toggle-group')`, `useInstance('radio-group')`, then `setGroup`) and join its engine, so the groups have no context of their own. The hooks (`useToggleGroup` in `src/toggle-group/toggleGroupParts.svelte.ts`, `useRadioGroup` in `src/radio-group/radioGroupParts.svelte.ts`) write the direction (`setRtl`), the Toolbar and Toolbar.Group (`setToolbar` with the Toolbar's engine: roving focus is off in a Toolbar, whose engine the group's toggles join), and give `RadioGroupFieldLink` the Field, Form, labelable scope and Fieldset legend. A part whose instance has a roving engine binds after its items (`usePart`: the list then starts with every item, so a checked radio holds the first tab stop); a binding made before them would decide the stop from the first item alone. A `render` snippet receives a toggle's props under Svelte's attribute names (`tabindex`), where upstream's test reads `tabIndex`.
- `Checkbox` and `CheckboxGroup` are parts only, generated by `bun scripts/ui/gen-parts.ts checkbox --framework svelte` and `checkbox-group` over dom's `checkboxPrimitive` and core's `checkboxGroupPrimitive` (`src/checkbox/parts/`, `src/checkbox-group/parts/`); `CheckboxGroup` is the group's generated Root. The roots call a hook instead of `useFormControl` (`useCheckboxRoot` in `src/checkbox/checkboxParts.svelte.ts`, `useCheckboxGroup` in `src/checkbox-group/checkboxGroupParts.svelte.ts`): the checkbox writes the enclosing group's instance (`useInstance('checkbox-group')`) and Field.Item's `disabled` into its instance with `setParent`, then runs `useFormControl`; the group gives dom's `CheckboxGroupFieldLink` what it read of its Field, Form and labelable scope (`write` in a pre-effect, `sync` in an effect). `bind:checked` and `bind:value` (the group's) work. `src/checkbox/context.ts` only gives upstream's Indicator test a context that holds a state: it makes an instance from it.
- `useFormControl` is dom's `FieldControlLink` for every form control (Input, Switch, Checkbox, Radio, Slider, NumberField, OTPField): the link's `write` runs in a pre-effect (once on the server) and its `sync` in an effect, after the hidden input is bound (the input's `id` reaches the DOM a microtask after the state that names it, so a label lookup that finds nothing runs again). It honours every `fieldControl` key: `grouped`, `groupBlur`, `ownsControlId`, `registration`, `focusParts`, `filled`, `idOnRoot` and `defaultControlId`.
- `OTPField` is parts only, generated by `bun scripts/ui/gen-parts.ts otp-field --framework svelte` over dom's `otpFieldPrimitive` (`src/otp-field/parts/`): the Root with its hidden input and Input (the `slot` slot). `Separator` is the Separator part. `useOTPFieldRenderer` (`otpFieldParts.svelte.ts`) gives the root's `renderer` option (the direction provider's value, `base-ui-<uid>` for the first input, the Root's `aria-labelledby`) and provides the composite list the inputs register with; `useOTPFieldInput` gives each input its index as the part's `key`. A keyed part's binding is made again when its key changes (a leading input unmounting renumbers the others). The root is `eager: 'event'`: after an event one part handled, every part's shown `value` is written to its element, the form control gives the Field the new value, and then the parts' `watchProps` listeners run (focus moves, `onValueComplete` and the auto-submit), before the next event of the same task. The Root takes no `inputRef` (`inputRef: false` in the generator data). `nameComponent` gives the missing-root error `OTPField`, not `OtpField`.
- `NumberField` is parts only, generated by `bun scripts/ui/gen-parts.ts number-field --framework svelte` over dom's `numberFieldPrimitive` (`src/number-field/parts/`): the Root with its hidden `type="number"` input, Group, Input (the `control` slot, `names`), Increment, Decrement and ScrubArea. `ScrubAreaCursor` is hand-written (`NumberFieldScrubAreaCursor.svelte`, `skip`): it renders while the scrub area's context says so and moves its element to the body of its document. `useNumberFieldScrubArea` gives the Cursor `NumberFieldScrubAreaContext` (`context.ts`) from the instance's flags. The root is `eager` (`commitEagerly`): a part's `watchProps` listeners run as soon as what it read changes, so the next event of the same task steps from the new value, as after React's `flushSync`; and `usePart` writes a text control's shown `value` back to the element right after its own `input` handling (a refused character does not stay) and before a commit, and binds no `change` listener on it (the `input` event is the change).
- `Radio` is parts only, generated by `bun scripts/ui/gen-parts.ts radio --framework svelte` over dom's `radioPrimitive` (`src/radio/parts/`). The root calls `useRadioParent` (`src/radio/radioParent.svelte.ts`): it links the enclosing RadioGroup's instance (`setGroup`), writes the Field's and Field.Item's values with `setParent`, and then runs `useFormControl`; the group's value, flags, roving focus and input registry are read from the group by the primitive. A part's attachment (`usePart`'s `bind`) runs untracked: the group's registry reads reactive state a binding must not re-run for.
- `Field`, `Fieldset` and `Form` are parts only, generated over dom's `fieldPrimitive` and core's `fieldsetPrimitive` and `formPrimitive` (`src/field/parts/`, `src/fieldset/parts/`, `src/form/parts/`). The renderer-filled options (`form`, `fieldsetDisabled`, `labelable`, `parentDisabled`) are `internal` descriptors: the root's `before` hook (`useFieldOptions`, `useFieldsetOptions`) returns them from the contexts, and no part takes them as a prop. `provideFieldContext`, `provideFormContext` and `provideFieldsetContext` (`internals.svelte.ts`) give the controls the contexts they read, over `api.context`. `Field.Root.runValidation()` and `Form.validate()` are generated `methods` of the root. `Field.Control` is the Input; `Field.Validity` and the Error's message list are hand-written. `bind:value` works on `Field.Control`. Svelte runs a part's effect before its descendants have reacted, so the Form's focus of the first invalid field and the Field's publishing of its name wait a tick (`formParts.svelte.ts`, `fieldParts.svelte.ts`), as React's child effects run first.
- `Checkbox.Root`'s Enter handling (`handleCheckboxKeyDown`) cancels the native Enter behavior on the native event, so an ancestor's `keydown` handler sees `event.defaultPrevented === true`; React's synthetic flag stays `false`, which upstream's "ancestor prevents default" test reads. Calling `preventDefault()` in the ancestor still keeps the form from submitting. `inputRef` is a `{ current }` object or a callback, as `Switch.Root`'s.
- A parent `Checkbox`'s `aria-controls` is the group's state: each child registers its rendered element id from its root's `bind` (after the children mount), and the parent's part reads it.
- A `Radio` inside a group links the group's instance (`setGroup`) and reads its value from it; after a canceled, read-only or controlled change dom puts the other radios of the name back (the browser unchecks them before the state follows). A `Radio` outside a group is checked only when its `value` is the empty string, as upstream.
- `RadioGroup`'s focus-out and arrow-key handling are the primitive's `focusout` and `keydown` listeners (React's `onBlur` also reports focus leaving a descendant, which in the DOM is `focusout`). `inputRef` merges like upstream's `useMergedRefs`: a ref callback may return a cleanup, and a new `inputRef` detaches the old one before attaching to the current radio. The composite root the Toolbar still uses (`useCompositeRoot`) listens to `focusin` and `focusout` and selects the text of a focused native input.
- `Avatar.Image` reads `srcset`, `crossorigin` and `referrerpolicy` (Svelte's attribute names), and also the camelCase names. A `keepMounted` image that is already complete when it first renders (painted before the hydration) mounts without the `data-starting-style` phase, through the shared `useTransitionStatus`'s `setMounted`, as upstream's.
- `Progress.Value` (and `Meter.Value`) `children` is a snippet with two parameters, `{#snippet children(formattedValue, value)}`, instead of a function child.
- `Progress`/`Meter` format with the `en-US` locale on the server and through the hydration, and with the visitor's runtime locale once mounted, as upstream (`resolveFormatLocale` with `useIsHydrating`).
- A Svelte element that renders dynamic content keeps empty text nodes as anchors, so `childNodes` of an empty `Progress.Value` is not empty; `textContent` is.
- `Collapsible` is parts only, generated by `bun scripts/ui/gen-parts.ts collapsible --framework svelte` over dom's `collapsiblePrimitive` (`src/collapsible/parts/`): the status, the size variables, `hiddenUntilFound` and the exit are the primitive's, the Root passes `renderer: { flushSync }` and has `bind:open`. `Tree.Group` is an instance of dom's `treeGroupPrimitive`, which runs on Collapsible's own panel runtime; its updates reach the DOM in a microtask, so a test that polls for the one-frame `data-ending-style` after `await user.click()` can miss it.
- `Collapsible.Panel` (`src/collapsible/collapsibleParts.svelte.ts`) wraps the author's `style` so `animation-name: none` from `getCollapsiblePanelAnimationOverride` comes last, and drops an empty `id`.
- `useDirection()` (`@hamur/ui-svelte/direction-provider`) returns an object with a `value` getter (`useDirection().value`), not the direction string React returns: a string would be read once at component setup and would not follow the provider's `direction`. Read `.value` in a template or a `$derived`. Call it during component setup, as `getContext`. `DirectionProvider` and `CSPProvider` are generated Roots over primitives with no slot (`src/direction-provider/parts`, `src/csp-provider/parts`): they render no element and call no `$props.id()`, and `useDirection`, `useProvidedDirection` and `useCSPContext` read the nearest instance's options (`useInstance` and `useSelect`). The neutral run reads the hook through `.value` in a shim (`test/neutral/shims/direction-provider.ts`).
- `CSPProvider` takes `nonce` and `disableStyleElements` as upstream; an inner provider replaces the outer one (`resolveCSP`), the two are not merged. `ScrollArea.Root` renders its inline `<style>` (it hides the native scrollbars) through `src/internals/InlineStyle.svelte`, and `Select.Popup` renders one the same way. A part that needs one renders `src/internals/InlineStyle.svelte`, which applies the `nonce` and renders nothing when `disableStyleElements` is true; a bare `<style>` inside a Svelte template is raw text and cannot bind either, and `{@html}` inside a `<svelte:element this="style">` puts the hydration markers in the raw text, so the whole element is one `{@html}` (the nonce escaped as an attribute). The neutral run of upstream's CSPProvider tests renders the real ScrollArea and Select.
- `useRender(params)` (`@hamur/ui-svelte/use-render`) takes upstream's parameters (`render`, `ref`, `state`, `stateAttributesMapping`, `props`, `enabled`, `defaultTagName`) but cannot return an element: Svelte has no element values. It returns `null` (when `enabled` is `false`) or `{ component, props }`, rendered with `<element.component {...element.props} />` (the content goes in a `children` snippet). The other differences:
  - `render` is a snippet `(props, state)`, not an element or a function; `props` takes Svelte's names (`class`, `onclick`), not `className` and `onClick`.
  - `ref` is a callback, a `{ current }` object or a list of them; the callbacks get `null` on teardown.
  - `defaultTagName` is any tag name string (there is no `JSX.IntrinsicElements`).
  - `enabled` is read once, when the hook is called. Call the hook during component setup; the other parameters are read lazily, so pass an object with getters (as `$props()` values or `$state`) to keep the element in step with them.
  - The `useRender.Parameters`, `useRender.ReturnValue`, `useRender.RenderProp` (the snippet type) and `useRender.State` types exist; `useRender.ElementProps` and `useRender.ComponentProps` (React component prop types) do not.
  - The neutral run of upstream's tests renders the result through a shim (`test/neutral/shims/use-render.ts`) that converts a neutral element or function `render` and React prop names, then calls the real hook.
- `useMediaQuery(query, options)` (`@hamur/ui-svelte/unstable-use-media-query`) wraps `createMediaQuerySource` of `@hamur/ui-dom` and returns `{ readonly value: boolean }`, not a boolean, so the reading follows the browser's `change` events. Call it during component setup (it creates a `$derived` and an `$effect`). `query` and `options` can be functions that return them (`() => query`) to follow reactive state; the source is created again, and the subscription replaced, when they change. On the client the first reading is the browser's answer at once (`getSnapshot`), not the server snapshot React renders first: a hook has no `$props.id()` to tell a hydration from a client-only render. Svelte's hydration does not compare text, so the text follows the browser's answer without a warning. The server (`BROWSER` false) reads `ssrMatchMedia`, `noSsr` and `defaultMatches` as upstream. The neutral run reads the hook through `.value`, in an effect root, in a shim (`test/neutral/shims/unstable-use-media-query.svelte.ts`), which calls the server copy of the hook while the server copy renders.
- `NumberField.Input` reads Svelte's `oninput` where React's `onChange` fires (the native `input` event), so a consumer's `oninput` handler that calls `preventDefault()` keeps the change out, and the input shows the state's text again. `focus` and `blur` are not cancelable DOM events: a consumer's `onfocus` or `onblur` handler calling `preventDefault()` does not stop the part's own handler, where React's synthetic event reports `defaultPrevented`.
- `NumberField.Root` writes the hidden number input's `value` property and its `value` attribute (`defaultValue`): the attribute is the base of the browser's step validation when `min` is not set, as with React, which writes both.
- `NumberField.ScrubAreaCursor` renders in place and then moves its element to the owner document's `body` (React portals it there); an unmount removes the moved element. `NumberField.ScrubArea` applies its scrubbing state with `flushSync`, because the scrub controller moves the cursor right after the state changes.
- `NumberField` handlers read the live state when an event runs, and keep the value a dirty typed text was synced to for the rest of that interaction (a microtask), so two clicks or key presses in one task step from each other's result, as React does when its renders are flushed between events.
- `Slider.Value` `children` is a snippet with two parameters, `{#snippet children(formattedValues, values)}`, instead of a function child. `Slider.Thumb` takes the input's handlers as Svelte's `onfocus`, `onblur` and `onkeydown` (they run on the nested range input, not on the thumb element), and forwards `inputRef` as a `{ current }` object or a callback.
- `Slider` keeps the thumb input's `value` in step with the slider: an `input` event the parent did not accept (a controlled `value` that stays) is put back right after the handler, as a controlled React input restores itself. The control's gesture controller reads the slider's state when an event runs; its effects do not subscribe to it, so a state change during a drag (`dragging`, for one) does not end the gesture.
- `Slider` pre-hydration (`thumbAlignment="edge"`): the inline script and the hidden inset thumb are rendered on the server and kept through the hydration (`useIsHydrating`), then removed once mounted, as upstream.
- A `Slider.Control` `render` snippet cannot drop the control's ref: the ref is an attachment in the spread props, where React puts it in `props.ref`.
- `OTPField` handles `input`, where React's `onChange` fires. Each slot shows its character as a controlled React input does: text a handler did not accept (a rejected character, a canceled change) is put back when the handler ends. A commit that moves focus ends with `flushSync`, so the next slot has focus before the next event, as React flushes a discrete event's effects; back-to-back events in one task land in the slots a person would reach. Handlers read the value when the event runs. As with `NumberField.Input`, a consumer's `preventDefault()` in `onfocus` or `onblur` is not seen by the part (those events are not cancelable). A consumer's `oncompositionstart` and `oncompositionend` chain with the part's; the part merges them under the keys `onCompositionstart` and `onCompositionend`, which is what a Svelte attribute converts to.
- `OTPField.Separator` is the `Separator` part. `length` must match the number of rendered `OTPField.Input` parts, as upstream; the dev warning reads the slot count after the slots registered.
- `.svelte` files are not formatted by oxfmt; they follow the same style by hand.
- `Tabs` is parts only, generated by `bun scripts/ui/gen-parts.ts tabs --framework svelte` over dom's `tabsPrimitive` (`src/tabs/parts/`: Root, List, Tab, Panel; the public types are `src/tabs/types.ts`). The Indicator is `src/tabs/TabsIndicator.svelte`, the generated part with the pre-hydration script after it (`useIsHydrating`, the CSP nonce). The list is the roving root (`rovingFocusRoot` on the `list` slot) and the tabs are keyed slots of the Root's instance; `useTabsTab` and `useTabsPanel` (`src/tabs/tabsParts.svelte.ts`) give a part its `key` (`$props.id()`) and its `id` (the author's, else `base-ui-<uid>`), `useTabsList` provides the marker a Tab and the Indicator require (`Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.`), and `useTabsRoot` writes the direction. A panel's `aria-controls` target is its rendered id (the author's when given); upstream's pointed at a generated one even then. A roving root binds in an effect after its items, then flushes Svelte in a microtask, so a popup's initial focus finds the tab stop (a Tabs in a Dialog or Popover).
- `Toolbar` is parts only, generated by `bun scripts/ui/gen-parts.ts toolbar --framework svelte` over dom's `toolbarPrimitive` (`src/toolbar/parts/`: Root, Group, Button, Input, Link, Separator; the public types are `src/toolbar/types.ts`). Its roving focus is the engine of BN-450 (BN-484): the buttons, inputs and links are repeated slots of the Toolbar's instance, told apart by the `key` their hook (`useToolbarItem` in `src/toolbar/toolbarParts.svelte.ts`) gives them (`$props.id()`), with the enclosing Toolbar.Group's disabled state as `groupDisabled`. `useToolbarRoot` writes the direction and provides what the components inside read: `useToolbarRootContext` (Select, ToggleGroup), the composite root context and the composite list context, both backed by the engine (`rovingCompositeRoot`, `rovingCompositeList`). A `Toolbar.Button` `render` snippet receives `disabled` only while the item is disabled (React drops `disabled={false}` from the DOM; a Svelte spread would write `disabled="false"` on a plain element), and the primitive removes the native `disabled` attribute a rendered button (`Menu.Trigger`) sets itself, so a focusable disabled item stays focusable. A part rendered through another part's `render` spread binds through one composed attachment, kept while the outer binding is the same (a new one at each evaluation bound the part again, and two registrations of one element then renamed each other's metadata without end). The roving root's `keydown` listens on the document after the delegated handlers, so a Select popup inside it that stops a navigation key keeps it from the Toolbar. (A stop by a listener on the root itself does not count for a popup's handlers, but does for the roving group.) A part with a `render` function evaluates its attributes afresh each time, so the function is called as React calls it. `Menu.Popup` does not stop toolbar navigation keys: a popup is portaled to the body in the DOM, so its key events never reach the toolbar (React's reach it through the portal).
- `Tabs.Root` warns (`Base UI: A component is changing the default value state of an uncontrolled Tabs ...`) when `defaultValue` changes after mount, through core's `createControllableState` as upstream's `useControlled` does; the selection stays. A tab's `click` handler ignores a non-primary button (React's `onClick` never fires for one; a native `click` can carry `button: 2`). A `Tabs.Tab` is a composite item of the list (`useCompositeItem`, whose `index` getter the tab reads to keep the highlight on the selected tab); a disabled tab stays focusable, so the list passes no `disabledIndices`. `Tabs.Panel` unmounts through the shared `useTransitionStatus`, so an inactive panel leaves the DOM after its exit transition, not in the update that deselects it. `Tabs.Indicator`'s pre-hydration script is rendered on the server, right after the indicator, which it reads as its previous sibling, and kept through the hydration (`useIsHydrating`), then removed once mounted. The Suspense, react-router and `toErrorDev` cases of upstream's tabs tests are named divergences.
- `Accordion` is parts only, generated by `bun scripts/ui/gen-parts.ts accordion|accordion-item --framework svelte` over dom's `accordionPrimitive` and `accordionItemPrimitive` (`src/accordion/parts/`: Root; `src/accordion/item/`: Item, Header, Trigger, Panel; the public types are `src/accordion/types.ts`). The Item is a Collapsible on Collapsible's own panel runtime, given the Root's instance as its `root` option (`useAccordionItem` in `src/accordion/accordionParts.svelte.ts`, which also gives it a generated `value` and throws upstream's `AccordionRootContext` error outside a Root); a Header, Trigger or Panel outside an Item throws upstream's `AccordionItemContext` error. The trigger's id is the author's, else `base-ui-<uid>`; the panel's is the author's, else the one the primitive names from the first render (the server's `aria-controls` points at it); the panel writes `animation-name: none` after the author's style while the panel's open animation is suppressed. `Accordion.Root`'s `value` is the array of the open items' values (`bind:value` works); `orientation` and `loopFocus` are deprecated as upstream and do nothing. The panel's `--accordion-panel-height` and `--accordion-panel-width` follow the same measurement as Collapsible's. The `React.Activity` case and the closing-panel transition title of upstream's accordion tests are named divergences (the transition one has its own Chromium test in `test/accordion.svelte.test.ts`).
- `ScrollArea` is parts only, generated by `bun scripts/ui/gen-parts.ts scroll-area --framework svelte` over dom's `scrollAreaPrimitive` (`src/scroll-area/parts/`: Root, Viewport, Content, Scrollbar, Thumb, Corner; the public types are `src/scroll-area/types.ts`). The primitive runs the root and viewport controllers over the elements the slots' `bind` attach, and keeps the state they write; `useScrollAreaRoot` gives the root's generated `rootId` and `useScrollAreaRenderer` its direction (`renderer: { rtl }`), and the root renders `ScrollAreaStyle.svelte` (the `InlineStyle` that hides the native scrollbars; it does not render when the `CSPProvider` sets `disableStyleElements`) before its part (`gen-parts` `preface`). The viewport hook puts `base-ui-disable-scrollbar` before the author's class; the Content, Scrollbar and Thumb hooks provide and check the contexts that give upstream's errors, and the Thumb takes its Scrollbar's orientation. The root listens to `pointerover` and `pointerout` (leaving when the related target is outside the root), where React derives `onPointerEnter` and `onPointerLeave` from the same bubbling events; the hover check reads `event.target`. An author's `aria-hidden={undefined}` removes the scrollbar's and the corner's `aria-hidden`; the generic renderer does it for `aria-hidden` only. The two upstream tests that fake a `composedPath()` or dispatch `pointerover` are named divergences (their assertions are covered with real events in `test/scroll-area.svelte.test.ts`).
- The popup viewports (Menu, Popover, Tooltip, PreviewCard) wrap their content in `div[data-current="true"]` and the previous trigger's clone in `div[data-previous="true"]`, the strings React writes for a boolean `true` attribute. `PreviewCard.Arrow` has no `instant` state (upstream's has none); Tooltip's arrow has one, as upstream.
- A `render` snippet spread onto another part (`<Menu.Trigger {...props}>`) hands that part the outer part's ref as an attachment (a symbol key). `Element` keeps those attachments and runs them after its own, so the outer part's ref (its composite registration, for one) reaches the element; the outer part wins when two parts register the same element.
- `Drawer.Root` is the generated root of `drawerPrimitive` (see Popups above); `useDrawerRootContext()` (`src/drawer/context.ts`) is dom's `drawerContext(instance)`, and the nested swipe progress is read with `nestedSwipeProgressStore.getSnapshot()` and `subscribe()` instead of `useSyncExternalStore`.
- The swipe handlers of `Drawer.Viewport` and `Drawer.SwipeArea` are the runtime's and read the native event (Svelte passes no synthetic event), and run before the handlers a consumer puts on the part. Svelte delegates `touchstart`, `touchmove` and `touchend` to the root and finds the handlers on `composedPath()`; a touch event whose path is emptied reaches no handler.
- Layout effects and passive effects are one phase in Svelte (`useEffectOn`, after the DOM update): the drawer reports its open state to `Drawer.Provider`, to its parent drawer and to the viewport's swipe state in that phase, not before React's passive effects. The upstream tests that compare the order of the two are listed in `test/neutral/divergences.ts` (`drawerDivergences`).
- A keydown that the popup stops (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`) does not reach a Svelte handler on an element around the portal's container, as in React's tree; a handler added with `addEventListener` on such an element still hears it.
- `Toast.useToastManager()` returns an object whose `toasts` is a getter: read `manager.toasts` where it is used (a template, a derived), and do not destructure it. A toast's `title`, `description` and `actionProps.children` are text or snippets (`Snippet<[]>`), not React nodes. `Toast.Title`, `Toast.Description` and `Toast.Action` render when they have children, when the toast has the matching content, or when they have a `render` snippet: a snippet cannot be asked whether it renders anything, so a `render` snippet with no content still renders its element.
- `Toast.Viewport` listens to `mouseover` and `mouseout` (the runtime's hover), as React's `onMouseEnter` and `onMouseLeave` also report the pointer entering or leaving a toast inside the viewport; a `mouseout` whose `relatedTarget` is inside the viewport is ignored. A test that simulates a pointer must fire `mouseover` with `mouseenter`, as a browser does. `focus` and `blur` are `focusin` and `focusout`.
- A list of toasts is keyed with `{#each manager.toasts as toast (toast.id)}`; without the key Svelte reuses the elements by position, which moves a toast's swipe and height state to another toast when the list changes.
- `NavigationMenu` is generated parts over dom's `navigationMenuPrimitive` (`bun scripts/ui/gen-parts.ts navigation-menu --framework svelte`, BN-493; `src/navigation-menu/parts/`, the public types are `src/navigation-menu/types.ts`). The runtime holds the value, the per-trigger hover, click and safe-polygon interactions, the list's dismissal, the focus guards, the shared popup size and each content's transition; the old store, contexts, size and list-interaction components are gone. `src/navigation-menu/navigationMenuParts.svelte.ts` has the hooks the generated parts call: `useNavigationMenuRootOptions` (the root's floating node id as `renderer.nodeId`) and `useNavigationMenuRoot` (registers that node in the tree, provides it to the parts below and gives the tag, a `div` when nested), the item hooks (an item's `value`, or `base-ui-<uid>`, keys its trigger, icon and content), `useNavigationMenuList` (the dismissal's capture handlers call the runtime's `listCapture`, and a press in a popup rendered below the list, a dialog in a content, counts as inside through `usePopupBubbling`) and `useNavigationMenuPositioner` (the positioner takes the root's node, as React's). `Trigger`, `Content` and `Viewport` are hand-written over `usePopupTrigger` and `usePart`. `Content` renders where its item is and moves its element into the viewport (the popup's viewport, or the inner element of an inline viewport) once the runtime reports it, so it keeps the item's context and snippets; a `keepMounted` content renders in place, hidden, until a viewport was seen. A `NavigationMenu.Link`'s props are typed with `HTMLAnchorAttributes`. The nested menu is an instance of its own whose `renderer.parent` is the enclosing one.
- `Select.Value` `children` is a snippet with the value as its parameter, `{#snippet children(value)}`, instead of a function child; `placeholder` and the labels of `items` are a string or a snippet (React takes any node). Multiple labels are joined with `', '` as upstream.
- `Select.Separator` and `Listbox.Separator` are the shared listbox separator (`src/internals/ListboxSeparator.svelte`).
- `useSelectRootContext()` returns the root as an adapter over the primitive's popup store (`state` is the store's state with the Select's `id` and `disabled`; `context`, `subscribe`, `setState`, `update`, `set`, `select`, `setOpen`, `resetOnUnmount` and `clearPositioning` are kept), not the `SelectStore` class: the Select-specific state keys and context refs are gone (Decision 96, `BREAKING.md`).
- `Menu` and `ContextMenu` are generated parts over `menuPrimitive` and `contextMenuPrimitive` (`bun scripts/ui/gen-parts.ts menu --framework svelte`, `context-menu`; BN-491). The old store, the contexts and the filter controllers (`context.svelte.ts`, `filter.svelte.ts`, `MenuFilterDropdown`, `MenuRootInternal`) are gone; the runtime (`menuRuntime`) holds them. `src/menu/menuParts.svelte.ts` has the hooks the generated parts call: `useMenuRootOptions` (the menu it is nested in as `renderer.parent`, the Menubar as the `menubar` link, the filter of the `Menu.FilterProvider` directly above, `rootId` from `$props.id()` so the server markup and the client's agree), the item hooks (an item's key is its `id` or `base-ui-<uid>`, `filterGroup` is the nearest group's key), the indicator hooks (`useExit`; an indicator takes its own `key`, as a keyless slot's parts share one handle and write each other's props), and `useMenuFilterPart` (`Menu.Input`, `Clear` and `Empty` throw outside a `Menu.FilterProvider`). Hand-written over the generic hooks: `Trigger` (a Menubar's trigger is a composite item with `role="menuitem"`; `keyboardEventRelay` goes to the runtime whenever a composite root is above, so a trigger in Tabs or a Toolbar writes no `tabindex`), `SubmenuRoot`, `SubmenuTrigger`, `Group`, `RadioGroup` and `GroupLabel` (a group renders with no root, on a standby instance, as React's), `FilterProvider`, `Separator` and `ContextMenu.Trigger`. `ContextMenu` re-exports the Menu parts over its own instance (the instance context is one family, `menu`).
- `Menubar` is the generated Root over dom's `menubarPrimitive` (`bun scripts/ui/gen-parts.ts menubar --framework svelte`, BN-492; `src/menubar/parts/`, the public types are `src/menubar/types.ts`), and `useMenubarContext` is unchanged. Its triggers are Menu instances, so `useMenubarRoot` (`src/menubar/menubarParts.svelte.ts`) writes the direction and the root id (the author's `id` or `base-ui-<uid>`), and provides what the menus inside read: `MenubarContextKey` (a context over the options and state, reactive as `useSelect` is, with the live `setHasSubmenuOpen`, `contentElement` and `allowMouseUpTriggerRef`), the primitive's floating tree and node, and the composite root and list contexts backed by its roving group (`rovingCompositeRoot`, `rovingCompositeList`), which `Menu.Trigger` reads as a Toolbar's items do. The highlight that follows focus and the pointer, the open-submenu tracking and the modal cutout element are the primitive's.
- A popup root adds `usePopupRoot`'s `options().renderer` to its renderer (`gen-parts` `rootOptions`), which is how a menu hands the runtime its parent link. `Menu.Popup` and `Menu.List` give the runtime `named` (an author's `aria-label`); `Menu.Popup` does not take `initialFocus` (the primitive's, not in React's types; `gen-parts` `omit`). `Menu.Root`'s `onItemHighlighted` details are `{ reason, event, label }`, as the runtime reports them (the old type named an `index` the old code never passed). `ref` on `Menu.Trigger`, `LinkItem`, `Backdrop`, `Input`, `Clear` and `ContextMenu.Trigger` is typed by the tag's element (`gen-parts` `typedRef` takes a list of slots; the two hand-written triggers type it in `types.ts`).
- `src/menu/context.svelte.ts` keeps the three names the neutral shims and the upstream tests import: `provideMenuGroupContext`, `provideMenuRadioGroupContext` and `useMenuRootContext()` (`{ store }` is the runtime's store). A part whose slot can turn absent (a `present` rule: a filtered item, a conditional indicator) and starts present stays rendered until its attachments have run (`Part.svelte`; any other part creates no effect for it), so an item the query hides at once still renders its children once, as React's, and its text is read from the element; set `label` on an item whose text must be known with no render. A part's attributes are the same object while their values did not change (`usePart`), so an item whose evaluation rewrote the values it had (the `tabindex` when the menu opens) does not compute its class and style again. A part mounted later with `autofocus` (or `autoFocus`) is focused when it binds, as Vue's, since the attribute only acts while the page loads. A popup's handlers (`onkeydown` on `Menu.Popup`) hear a key that a listener on the document stopped (the Escape dismissal), as React's do: `afterDelegated` asks dom's `trackStops` where the stop happened.
- `Part.svelte` renders a part through one `{#if}` chain with `div`, `span`, `button` and `input` as compiled templates (the other tags through `svelte:element`; 1000 Switches keep 20,047 nodes, 28,043 before `span` and `button` had templates, BN-192), which leaves 4 nodes beside each item of a list (a popup of 200 items had 1,805 child nodes, 1,003 now; `compareDocumentPosition` walks them when the engine orders the items on a key, BN-583, `log/as-built/583.md`). Keep an extra `{#if}` or `svelte:element` around a part's element out of `Part.svelte`.
- `Combobox.List` renders its children once. Upstream's list also takes a function child that it calls for each filtered item; Svelte cannot tell a snippet that takes a parameter from one that does not (every snippet has one declared argument in dev), so the per-item template goes in a `Combobox.Collection` inside the list: `<Combobox.List><Combobox.Collection>{#snippet children(item, index)}...{/snippet}</Combobox.Collection></Combobox.List>`. The same holds for `Autocomplete.List`.
- `Combobox.Value` and `Autocomplete.Value` take a `children` snippet with the value as its parameter, as `Select.Value`; `placeholder` and the labels of `items` are a string or a snippet. They render no element of their own.
- `Combobox.useFilteredItems()` returns a live read-only view of the filtered items (each access reads the current list), since a Svelte hook runs once at setup; read it in markup or a `$derived`. `useComboboxRootContext()` returns the combobox store (`store.read(key)`, `store.use(key)`).
- `Combobox` and `Autocomplete` are generated parts over dom's `comboboxPrimitive` and `autocompletePrimitive` (`bun scripts/ui/gen-parts.ts combobox|autocomplete --framework svelte`, BN-490; `combobox/types.ts`, `autocomplete/types.ts`). `src/combobox/comboboxParts.svelte.ts` has the hooks the generated parts call: `useComboboxRootOptions` (the root's `id` through `useLabelableId`, the Field's `name`, and the renderer's `rendering` flag, which holds the runtime's effects of a change the root writes until the root's commit effect calls `api.commit()`), `useComboboxRoot` (the `ComboboxFieldLink`, the `connected` commit and the Virtualizer host over the filtered items), the item hooks (`useOptionIndicator`, `useOptionGroup` and `useOptionGroupLabel` over `internals/options.svelte.ts`; a Group's `items` and a Row are contexts the `Collection` and the item read), `useComboboxClear` (`useExit`), and the live-region hooks of `Status` and `Empty` (`markInitialLiveRegionText`, `Empty` renders its children while the list is empty). `ComboboxInputs.svelte` is the hidden input (a part of the `hiddenInput` slot, `raw`: the runtime restores its value and listens to its `input` itself) and one `<input type="hidden">` per value of a multiple combobox. Hand-written: `Trigger` (the Field's control id while the input is in the popup, `getValidationProps`), `Input` (inside the popup when a Positioner is above it), `Label`, `Value`, `Collection` (`ComboboxCollectionView.svelte`) and the shared `Separator`. `Autocomplete` renders `Root`, `Value` and the Combobox's parts, one family (`nest`); its `List` is the Combobox's. `useComboboxRootContext()` is an adapter over the instance and its popup store (`rootContext.ts`, `read(key)` is the reactive read of one key, Decision 106).
- Combobox's parts take their documented defaults from core's spec, as `COMBOBOX_DEFAULTS.<Part>.<prop>` (`packages/ui-core/src/spec/combobox.ts`, BN-295); the shared root's internal defaults stay literals, and its Autocomplete-only `keepHighlight` and `submitOnItemClick` read `AUTOCOMPLETE_DEFAULTS.Root` (BN-296).
- Dialog, AlertDialog, Drawer, Popover, Tooltip, PreviewCard, Menu, ContextMenu, Menubar, NavigationMenu, Toast, Select and Autocomplete read their documented defaults the same way, as `<ID>_DEFAULTS.<Part>.<prop>` (BN-296), trigger delays included. A part that reuses another component's file reads that component's spec (Drawer's Trigger, Portal and Close read `DIALOG_DEFAULTS`, ContextMenu's parts read `MENU_DEFAULTS`; the values are equal). Where two parts share one file (`MenuItemIndicator` behind the checkbox and radio indicators, `SelectScrollArrow` behind both scroll arrows), each part's wrapper declares its own `keepMounted` default. Undocumented and internal defaults (`disabled` on Dialog's Trigger and Close, `defaultTriggerId`, Select's `defaultValue`) stay literals, and the positioners' `side`/`align` come from shared code except where a part sets its own (Tooltip, NavigationMenu, Toast).
- The other 26 components read their documented defaults the same way (BN-297). A file shared by two parts keeps its literal, as react-next's does: `NumberFieldStepperButton`'s `nativeButton` (Increment and Decrement) and the `defaultOpen` fallback of Collapsible Root. Defaults upstream does not document stay literals (`disabled` on Button, Tabs Tab, Field Control, Fieldset Root, Toolbar Root and Radio Root, Radio Root's `readOnly` and `required`, OTP Field Root's `defaultValue`, Slider Value's `aria-live`).
- `Combobox.Root`'s props are upstream's (BN-253): `keepHighlight` and `submitOnItemClick` are on `Autocomplete.Root` only, and `filterQuery` and `fillInputOnItemPress` are internal to the shared root. `Autocomplete.Root` renders `AriaCombobox` itself and sets them there, so no internal channel is needed. `Menu.Popup` and `ContextMenu.Popup` take no `initialFocus`, as upstream's `Menu.Popup.Props`; a filter root's own focus target reaches the popup through its context (`useMenuFilterPopup`), the way upstream's `MenuPopupPlain` gets it.
- `useClick` drops a press while its `enabled` option is false (the handlers stay attached), as the Vue adapter does; upstream's `useInteractions` drops the props of a disabled interaction instead. Combobox's `openOnInputClick={false}` relies on it.
- `Listbox` and `Select` are generated parts over dom's `listboxPrimitive` and `selectPrimitive` (`bun scripts/ui/gen-parts.ts listbox|select --framework svelte`; `src/listbox/parts/`, `src/select/parts/`; the public types are `types.ts` in each). The Listbox root hook (`useListboxRoot`) writes the Field link (`ListboxFieldLink`), the direction and the name check, and provides the Virtualizer host over the api's registry; the root renders `ListboxInputs.svelte` after its part (gen-parts `after`: the hidden inputs). `Select.Root` renders no element: `useSelectRoot` does the same for `SelectFieldLink` (the trigger is the control; the label id reaches it through the root's ids context) and `SelectInputs.svelte` renders the hidden inputs and the autofill. `Select.Trigger`, `Select.Value`, `Select.Label` and the two scroll arrows are hand-written over the generic hooks (`usePopupTrigger`, `usePart`); each arrow wraps its generated part (`ScrollUpArrow`, `ScrollDownArrow`: a slot per direction) and names its direction in a context for the triangle. The items, indicators, groups and group labels of both share `src/internals/options.svelte.ts` (the item's value for its indicator, the group's label id, the indicator's exit through `useMountTransition`). An indicator renders `✔️` and a scroll arrow its triangle when it has no children (`IndicatorContent`, `SelectScrollArrowContent`). A `Select.Positioner` renders without a `Select.Portal` (`portalOptional`, as upstream's tests render it). `Listbox.Root`'s `value` is bindable now (`bind:value`), as the generated roots'; `Select.Trigger` gains `data-required`, and `Listbox.Root`'s `onHighlightChange` and `onItemHighlighted` take `any` values. The `select store synchronization` test stays a named divergence.

## Old paths removed (BN-453)

The defaults read from core's spec are literals since core's `spec` is gone. The internals no part imported are deleted: `FloatingFocusManager.svelte`, `FloatingNode.svelte`, `PopupViewport.svelte`, `ValueItemIndicator.svelte`, `animations.svelte.ts`, `interactions.svelte.ts` and `pressAndHold.svelte.ts`. `popups.svelte.ts` and `positioning.svelte.ts` are deleted too (BN-641).

## Popup glue removed (BN-641)

Every popup part renders on `src/internals/primitive-popup.svelte.ts`, so `src/internals/popups.svelte.ts` and `src/internals/positioning.svelte.ts` are deleted. What parts still read from them moved: `usePopupBubbling` and `usePortalBubbling` to `src/internals/portal-bubbling.ts`, `useOpenChangeComplete` to `src/internals/valuePopup.svelte.ts` (its one user, `useMountTransition`), and the positioner prop types (`AnchorPositioningProps`, `AnchorProp`) to `src/internals/positionerProps.ts`. `ValuePopupStore` and `useAnchoredScrollLock`, which no part used, went with them (`docs/design/log/as-built/641.md`).

## Announcement Banner

`import { AnnouncementBanner } from '@hamur/ui-svelte/announcement-banner'`: `Root`, `Region`, `Item`, `Close` and `Status`.

```svelte
<AnnouncementBanner.Root items={[{ value: 'outage', priority: 1 }, { value: 'release' }]}>
  <AnnouncementBanner.Status />
  <AnnouncementBanner.Region>
    <AnnouncementBanner.Item value="outage">
      Uploads are failing. <AnnouncementBanner.Close />
    </AnnouncementBanner.Item>
    <AnnouncementBanner.Item value="release">
      Version 4 is out. <AnnouncementBanner.Close />
    </AnnouncementBanner.Item>
  </AnnouncementBanner.Region>
</AnnouncementBanner.Root>
```

`items` is the queue (`AnnouncementBannerMessage`), `{ value, priority?, announcement?, dismissible? }`; the Root shows the one with the highest priority that is not dismissed. It is a `region`, not the `banner` landmark. `dismissed`, `defaultDismissed`, `storageKey`, `storage`, `finalFocus`, `labels` and `actionsRef` are the Root's too. `readAnnouncementBannerStorage(cookieHeader, key)` reads the dismissed values of `storage="cookie"` on a server. With `storage="local"` the Root renders an inline script as its last child in server HTML, with the nonce of the CSP provider, so a dismissed message is not painted. `bind:dismissed` follows the dismissed values.

## Sticky

`import { Sticky } from '@hamur/ui-svelte/sticky'`: one part, a `<div>`, generated over dom's `stickyPrimitive`
(`bun scripts/ui/gen-parts.ts sticky --framework svelte`); `render` gives another element.

The app's CSS pins the element; the component reports `data-stuck`, stacks the layers of one scroll
container through `--sticky-offset`, and writes the container's scroll padding.

```css
[data-slot='sticky'] {
  position: sticky;
  top: var(--sticky-offset, 0px);
}
[data-slot='sticky'][data-side='bottom'] {
  top: auto;
  bottom: var(--sticky-offset, 0px);
}
```

The part renders one `<style>` with the CSP provider's nonce. With `disableStyleElements`, put its rules
in the app's stylesheet:

```css
[data-sticky-scroller] {
  --sticky-focus-scroll-padding: initial;
}
[data-sticky-scroller='0']:has([data-sticky-layer='0']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='1']:has([data-sticky-layer='1']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='2']:has([data-sticky-layer='2']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller='3']:has([data-sticky-layer='3']:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
[data-sticky-scroller]:not([data-sticky-scroller='']):has([data-base-ui-portal]:focus-within) {
  --sticky-focus-scroll-padding: 0px;
}
```

## Table of Contents

`import { TableOfContents } from '@hamur/ui-svelte/table-of-contents'`: `Root`, `List`, `Item` and `Link`; the Root takes `value`, `defaultValue`, `onValueChange`, `focusTarget` and `labels`.

```svelte
<TableOfContents.Root>
  <TableOfContents.List>
    <TableOfContents.Item>
      <TableOfContents.Link href="#install">Install</TableOfContents.Link>
      <TableOfContents.List>
        <TableOfContents.Item>
          <TableOfContents.Link href="#options">Options</TableOfContents.Link>
        </TableOfContents.Item>
      </TableOfContents.List>
    </TableOfContents.Item>
  </TableOfContents.List>
</TableOfContents.Root>
```

The Root is a `<nav>` named "On this page" (`labels`, `aria-label` or `aria-labelledby` replace it);
the current Link has `aria-current="location"`, and it and its Item have `data-active`. The browser
follows a Link, so the page scrolls as its CSS says (`scroll-behavior`, `scroll-padding-top`,
`scroll-margin-top`); a Root that scrolls itself needs `overflow-y: auto` or `scroll`.

## Header

`import { Header } from '@hamur/ui-svelte/header'`: `Header.Root`, a `<header>`, and `Header.Row`, a
`<div>` with a `scrollPolicy` of `sticky`, `static`, `hide` or `compact`, generated over dom's
`headerPrimitive` and `headerRowPrimitive` (`bun scripts/ui/gen-parts.ts header --framework svelte`,
and `header-row`); `render` gives another element.

The app's CSS pins the Root and moves the Rows; put the background on the Rows, since the Root keeps
its expanded height while a Row is compact. `data-hidden` means a Row is moved out but still focusable,
never `inert`.

```css
[data-slot='header'] {
  position: sticky;
  top: calc(var(--sticky-offset, 0px) - var(--header-static-height, 0px));
  z-index: 1;
  min-block-size: var(--header-expanded-height, 0px);
  pointer-events: none;
}
[data-slot='header-row'] {
  position: relative;
  pointer-events: auto;
  background: Canvas;
}
[data-slot='header-row']:not([data-scroll-policy='hide']) {
  z-index: 1;
}
[data-slot='header-row'][data-shifted] {
  translate: 0 calc(-1 * var(--header-row-shift));
}
@media (prefers-reduced-motion: no-preference) {
  [data-slot='header-row'] {
    transition: translate 0.3s;
  }
}
```

The Root renders one `<style>` with the CSP provider's nonce, holding Sticky's rules. With
`disableStyleElements`, put those (see Sticky) and these in the app's stylesheet:

```css
[data-slot='header']:focus-within:not(:active) [data-scroll-policy][data-shifted] {
  translate: none !important;
  transition: none !important;
}
[data-slot='header']:not(:active):has([data-scroll-policy='static']:focus-within) {
  --header-static-height: 0px !important;
}
```

## Repeater

`import { Repeater } from '@hamur/ui-svelte/repeater'`: `Repeater.Root`, `.List`, `.Item`, `.Add`,
`.Remove`, `.Handle`, `.MoveButton` and `.Undo`. The List's `children` snippet gets the item and its
row (`bun scripts/ui/gen-parts.ts repeater --framework svelte`).

An array value of rows that the user adds, removes and moves. Fields inside an Item are ordinary
fields, named by the row (`name="lines"` gives `lines.0.price`), so what was typed in a row stays
with it when rows move. `getItemKey` keys a row (by default a string or number item, else its
`id`), `createItem` makes the item Add appends, `min` and `max` bound the count, and `actionsRef`
has `add`, `remove`, `move` and `undo`. A removed row stays in the page, hidden, while Undo can
bring it back: until another change of the rows, a submit or a reset. The status region announces
each change and `labels` replaces its texts.

The component writes no style of its own. A removed row has `hidden`, which a `display` of yours would override, and the moving row is the app's to draw:

```css
[data-slot='repeater-item'][hidden] {
  display: none;
}
[data-slot='repeater-item'] {
  translate: var(--sortable-item-translate-x, 0) var(--sortable-item-translate-y, 0);
}
```

## Search Highlight

`import { SearchHighlight } from '@hamur/ui-svelte/search-highlight'`: `SearchHighlight.Root` around
`.Search` (a Search Field whose value is the query: put its Input, Icon and Clear inside), `.Content`
(the region that is searched), `.Count`, `.Previous` and `.Next`.

The parts other than `Search` are generated over dom's `searchHighlightPrimitive` (`bun scripts/ui/gen-parts.ts search-highlight --framework svelte`). `Count` takes a `children` snippet of its state.

Matches are painted with the CSS Custom Highlight API, so the elements in the Content are not changed.
Enter goes to the next match and Shift+Enter to the previous one; a step scrolls the match into view
and opens a closed `<details>` or `hidden="until-found"` element around it. The Root's last child is a
status region that announces the number of matches. A Field, Form or Fieldset has no effect on
the search, and still has its own fields in the Content. An element with `data-search-highlight-ignore` is not searched.

The page styles the two highlights:

```css
::highlight(search-highlight) {
  background-color: #fde68a;
  color: black;
}
::highlight(search-highlight-current) {
  background-color: #f97316;
  color: black;
}
```

## Section Nav

Links to the sections of one place, with the current one marked: `Root`, `List`, `Item`, `Link` and
`Indicator`. Name the Root with `aria-label` or `aria-labelledby`; it has no default name.

```ts
import { SectionNav } from '@hamur/ui-svelte/section-nav'
```

```svelte
<SectionNav.Root aria-label="Repository">
  <SectionNav.List>
    <SectionNav.Item>
      <SectionNav.Link href="/code" active>Code</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Item>
      <SectionNav.Link href="/issues">Issues</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Indicator renderBeforeHydration />
  </SectionNav.List>
</SectionNav.Root>
```

The Root takes `navigationKeys` (Left, Right, Home and End between the Links, on by default; every Link
stays a tab stop) and `scrollActiveIntoView` (on by default, for a List with `overflow-x: auto`). The
List gets `data-overflow-x-start` and `data-overflow-x-end` while it scrolls. Put the Indicator last in
the List, give the List a `position`, and place the Indicator with `--active-link-left` and
`--active-link-width`; `data-resizing` says to drop its transition for that frame.

For a More menu, give Overflow List's Root the List's element and its Items the Items' elements, pin
the active Item, and put the More trigger in an `li` before the Indicator. That `li` is Overflow List's
Indicator, which holds the trigger; Section Nav's Indicator marks the current link.

## Loading Overlay

`import { LoadingOverlay } from '@hamur/ui-svelte/loading-overlay'`: `LoadingOverlay.Root`,
`.Content` and `.Overlay`, each a `<div>`, generated over dom's `loadingOverlayPrimitive`
(`bun scripts/ui/gen-parts.ts loading-overlay --framework svelte`).

Once `loading` has lasted `delay` (200 ms) the Overlay is rendered and the Content is `inert`, for at
least `minDuration` (500 ms). Focus inside the Content moves to the Root and returns afterwards
(`finalFocus`). The Root's last child is a status region that announces `labels.loading` and
`labels.loaded`; nothing rendered inside the Content while it is blocked is announced.

The component writes no layout style, so the app positions the two:

```css
[data-slot='loading-overlay'] {
  position: relative;
}
[data-slot='loading-overlay-overlay'] {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 70%);
}
```

## Save Bar

`import { SaveBar } from '@hamur/ui-svelte/save-bar'`: `SaveBar.Root`, `.Bar`, `.Status`, `.Save` and
`.Discard`. The Root renders no element; give it the forms to track in `forms`. Render the Status
beside the Bar, never inside it, and give it no content. Position the Bar in your CSS and hide it
with `[data-hidden]`. `actionsRef` gives `save`, `discard`, `check`, `commit` and `isDirty`.

Its parts are generated over dom's `saveBarPrimitive` (`bun scripts/ui/gen-parts.ts save-bar
--framework svelte`); the Bar is written by hand, for `STICKY_CSS` before it.

## Reasoning Disclosure

`import { ReasoningDisclosure } from '@hamur/ui-svelte/reasoning-disclosure'`: `ReasoningDisclosure.Root`, `.Trigger`, `.Time`, `.Panel`, `.Viewport` and `.Status`, over dom's
`reasoningDisclosurePrimitive`. A block for the output of a run, such as the reasoning of an assistant
or a tool call.

The app gives `status` (`running`, `done` or `error`). The block opens while the run goes on and closes
`closeDelay` after it is done, unless the reader has opened, closed or used it. Time says how long the
run has taken (`duration` for a stored message), the Viewport stays at its end while running, and the
Status says once that the run ended; place it outside the Trigger and the Panel, and leave it out
inside a Log.

## Rolling Number

`import { RollingNumber } from '@hamur/ui-svelte/rolling-number'`: one part, a `<span>`. Its Root is
generated over dom's `rollingNumberPrimitive` (`bun scripts/ui/gen-parts.ts rolling-number --framework svelte`)
and renders the places itself.

The digits that differ roll when `value` changes, up when it grows and down when it shrinks
(`trend`); `animated={false}` or reduced motion swaps them at once. A visually hidden copy holds the
newest value as text for screen readers and copying; the drawn digits are `aria-hidden`. `announce`
says a new value once it has been still for `announceDelay` (1000 ms). `format` takes
`Intl.NumberFormat` options. A server-rendered app passes `locale`, else the number is formatted in
`en-US` until the page has hydrated. A formatted text with bidi controls or right-to-left letters
is drawn as one text and does not roll.

The component moves nothing by itself; the app's CSS does. This rolls the digits:

```css
[data-slot='rolling-number'] {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
[data-slot='rolling-number-glyph'] {
  transition:
    translate 300ms,
    opacity 300ms;
}
[data-slot='rolling-number-glyph']:is([data-starting-style], [data-ending-style]) {
  opacity: 0;
}
[data-direction='up'] [data-starting-style] {
  translate: 0 1em;
}
[data-direction='up'] [data-ending-style] {
  translate: 0 -1em;
}
[data-direction='down'] [data-starting-style] {
  translate: 0 -1em;
}
[data-direction='down'] [data-ending-style] {
  translate: 0 1em;
}
```

## Message Thread

`import { MessageThread } from '@hamur/ui-svelte/message-thread'`: a conversation over Log. `Root`,
`Viewport` (name it with `aria-label`), `Content` and `Status` hold it; each message is a `Message`
with an `Author`, a `Time` and a `Body`; `DateSeparator` and `UnreadMarker` sit between messages;
`Branches` with `BranchPrevious`, `BranchCount` and `BranchNext` step through a message's
alternative replies; `JumpToEnd` returns to the end.

`getMessageThreadRows(messages, { getId, getAuthor, getDate, timeZone, unreadId, groupGap })` gives
the rows to render, with their keys. Pass `locale` and `timeZone` to the Root with server rendering.
The Root's `actionsRef` gives `scrollToEnd()`, `scrollToMessage(id, { focus })` and
`scrollToUnread()`. Only a Body is announced; `data-log-ignore` leaves an element out.

## Camera Capture

`import { CameraCapture } from '@hamur/ui-svelte/camera-capture'`: `CameraCapture.Root`, `.Video`, `.Preview`, `.StartTrigger`, `.CaptureTrigger`,
`.RetakeTrigger`, `.ConfirmTrigger`, `.StopTrigger`, `.DeviceSelect` and `.ErrorMessage`.

```svelte
<CameraCapture.Root onCapture={(file) => upload(file)}>
  <CameraCapture.Video />
  <CameraCapture.Preview />
  <CameraCapture.ErrorMessage />
  <CameraCapture.StartTrigger>Start camera</CameraCapture.StartTrigger>
  <CameraCapture.CaptureTrigger>Take photo</CameraCapture.CaptureTrigger>
  <CameraCapture.RetakeTrigger>Retake</CameraCapture.RetakeTrigger>
  <CameraCapture.ConfirmTrigger>Use photo</CameraCapture.ConfirmTrigger>
  <CameraCapture.StopTrigger>Stop</CameraCapture.StopTrigger>
  <CameraCapture.DeviceSelect />
</CameraCapture.Root>
```

The camera is requested on a press of the StartTrigger (or with `autoStart`), never while rendering,
and it is let go on Stop, on Confirm, on `disabled`, on unmount, on `pagehide` and when the Root is no
longer displayed. ConfirmTrigger hands the photo to `onCapture` as a `File`. A camera can be refused or
missing, so offer a file input beside it (File Upload takes the photo through `actionsRef.add(files)`).
It needs a secure context (HTTPS or localhost).

```css
[data-slot='camera-capture-video'],
[data-slot='camera-capture-preview'] {
  width: 100%;
  aspect-ratio: var(--camera-capture-aspect-ratio, 4 / 3);
  object-fit: cover;
}
```

## Stories

`import { Stories } from '@hamur/ui-svelte/stories'`: `Stories.Root`, `.Progress`,
`.ProgressSegment`, `.AutoplayControl`, `.MuteButton`, `.Viewport`, `.Item`, `.Previous` and `.Next`.
The parts are generated (`bun scripts/ui/gen-parts.ts stories --framework svelte`); `value`,
`playing` and `muted` can be bound.

One group of timed stories, of which the current one is shown. An item follows its `video` or
`audio`, or lasts `duration` milliseconds. A press on the Viewport or a zone, focus in the Viewport,
loading, a hidden page and a Root off the screen hold it; the AutoplayControl, keyboard focus and
reduced motion stop it. Render the AutoplayControl first. The current ProgressSegment carries
`--stories-progress` (0 to 1), which the server does not write, so read it as
`var(--stories-progress, 0)`.

```css
[data-slot='stories-progress-segment']::after {
  content: '';
  display: block;
  height: 100%;
  transform: scaleX(var(--stories-progress, 0));
  transform-origin: left;
}

[data-slot='stories-progress-segment'][data-complete]::after {
  transform: none;
}
```

## Swipe Actions

`import { SwipeActions } from '@hamur/ui-svelte/swipe-actions'`. `bind:openSide` binds the open side.

Not in upstream. A row whose Content swipes sideways over the actions of its two sides: `Root`,
`Content`, `Actions` (`side`, `end` by default), `Action` (`fullSwipe`, `closeOnClick`) and
`Trigger`, the button that opens a side for those who do not swipe. Place the Trigger inside the
Content. The Root writes `--swipe-actions-offset`, `--swipe-actions-size` and
`--swipe-actions-progress`; your CSS moves the Content:

```css
[data-slot='swipe-actions'] {
  position: relative;
  overflow: clip;
}
[data-slot='swipe-actions-content'] {
  position: relative;
  z-index: 1;
  background: Canvas;
  translate: var(--swipe-actions-offset, 0) 0;
  transition: translate 200ms;
}
[data-slot='swipe-actions-content'][data-swiping] {
  transition: none;
}
[data-slot='swipe-actions-actions'] {
  position: absolute;
  inset-block: 0;
}
[data-slot='swipe-actions-actions'][data-side='start'] {
  inset-inline-start: 0;
}
[data-slot='swipe-actions-actions'][data-side='end'] {
  inset-inline-end: 0;
}
```

## Animated Image

`animated-image` is not in upstream: an image that animates, with a control that stops it. The parts are generated over dom's `animatedImagePrimitive`
(`bun scripts/ui/gen-parts.ts animated-image --framework svelte`, `src/animated-image/parts/`), with
the hooks in `animatedImageParts.svelte.ts`. `AnimatedImageImage.svelte` renders a `<picture>` with
the `<source>` around the `<img>` when it has a `stillSrc`.

## Zoomable View

`import { ZoomableView } from '@hamur/ui-svelte/zoomable-view'`: `ZoomableView.Root`, `.Viewport`,
`.Content`, `.ZoomIn`, `.ZoomOut`, `.Reset`, `.Pan` (with a `direction`) and `.Value`. `bind:zoom`
follows the zoom; for a picture, render the Content as an `img`. The parts are generated from the
primitive (`bun scripts/ui/gen-parts.ts zoomable-view --framework svelte`).

A picture or any box that is zoomed and panned in place: by wheel, pinch, double tap, drag, keys
and buttons. Fitted, the page keeps one finger, the plain wheel and the arrow keys. The Root's last
children are the hidden instructions of the Viewport and the status region that says the zoom after a
step. Every gesture has a key or a button, so render the Pan buttons where the content can be zoomed.

The component writes no layout style: the app sizes and clips the Viewport and transforms the
Content.

```css
[data-slot='zoomable-view-viewport'] {
  height: 20rem;
  overflow: hidden;
  display: grid;
  place-items: center;
}
[data-slot='zoomable-view-content'] {
  max-width: 100%;
  max-height: 100%;
  transform: translate(var(--zoomable-view-pan-x, 0), var(--zoomable-view-pan-y, 0))
    scale(var(--zoomable-view-zoom, 1));
}
```
