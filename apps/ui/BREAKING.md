# Breaking changes from `@base-ui/react`

Each entry is a dated decision of `docs/design/README.md` (Decisions) that breaks upstream's API
(`docs/design/02-adapters.md`, API breaks). Newest first.

## Unreleased

- **2026-12-22 · Form and Field · every UI package.**
  A `submitAction` that succeeded makes the values it sent the ones a Field compares with: the Field
  loses `data-dirty`, and gets it back when its value differs from the saved one, the first value
  included. Before, a saved Field stayed dirty until its first value was typed back. Returned
  `errors`, a rejection, `onFormSubmit` and `onSubmit` change nothing. A form reset puts every control
  back: to the saved values after such a save, else to the defaults, also for the controls that kept
  their value before (Checkbox, Switch, Radio Group, Slider, Number Field, OTP Field, Select, Combobox,
  Autocomplete, Listbox, Angle Slider and Emoji Picker), and the Fields are clean again. A reset calls
  the change handler with reason `none` and no change action (`checkedChangeAction`, `valueChangeAction`
  and the others), and ends a run that is pending. It never touches a controlled value, a control changed
  right after it, or a file input, which the browser empties. The errors an action returned are cleared; the
  ones the app gives through `errors` stay until the field is edited, so a `<form action>` in React, which
  resets the form by itself, can still answer with them. A control `submitAction` was not given (one
  with no Field in the Form) is not saved: it goes back to its default.
  Migration: an app that remounted the form or changed its `key` after a save to clear `data-dirty` can
  stop. One that reads the first values after a save keeps them itself. A control that is given its
  value without a default is the app's to reset, as before.

- **2026-12-09 · Decision 218 · every UI package · `@hamur/core`, `@hamur/dom`, `@hamur/react`,
  `@hamur/vue`, `@hamur/svelte`, `@hamur/angular`, `@hamur/solid`, `@hamur/web`, `@hamur/mcp` and
  `@hamur/behavior-tests` · rename.**
  The packages take a `ui-` prefix (`@hamur/ui-react`, `@hamur/ui-core`, ...) so they do not
  collide with the server packages the `hamur` monorepo publishes under the same scope. The code
  does not change; `@hamur/ui` and the `@base-ui/*` names stay, and nothing was published under
  the old names.
  Migration: replace `@hamur/<package>` with `@hamur/ui-<package>` in `package.json`, imports
  (subpaths too, `@hamur/react/dialog` becomes `@hamur/ui-react/dialog`) and config, then
  reinstall.

- **2026-12-08 · Decision 209 · Popover · React (`@hamur/react`), Vue (`@hamur/vue`), Svelte
  (`@hamur/svelte`), Angular (`@hamur/angular`), Solid (`@hamur/solid`) and web (`@hamur/web`) ·
  #756.**
  `Popover.Popup` has `aria-modal="true"` while the popover is modal: `modal` is `true`, a
  `Popover.Close` is rendered inside the Popup, and it was not opened by hover. Then focus is
  trapped, the rest of the page is `aria-hidden` and pointer input outside is blocked, so a screen
  reader may keep its navigation inside the popup. With `modal="trap-focus"`, `modal={false}`, a
  `true` popover without a Close, or one opened by hover, the Popup has no `aria-modal`, as in
  `@base-ui/react`. The server HTML of a `defaultOpen` modal popover has none either: the client
  writes it once the Close has bound. Popconfirm is unchanged.
  Migration: see [Popover, Coming from @base-ui/react](apps/ui-showcase/src/content/popover.md).
  A selector or test that expected no `aria-modal` on a modal popover's popup reads
  `aria-modal="true"` now; an app that set `aria-modal` on the Popup itself can drop it.

- **2026-12-02 · Decision 201 · ImageCropper · React (`@hamur/react`), Vue (`@hamur/vue`),
  Svelte (`@hamur/svelte`), Angular (`@hamur/angular`), Solid (`@hamur/solid`) and web
  (`@hamur/web`) · BN-689 and BN-712.**
  Every `ImageCropper.Handle`, edge or corner, is `aria-hidden="true"` with no role and no tab
  index: the four edge Handles are no longer named sliders, take no keys and no focus, and a press
  on one focuses the Area, as a press on a corner did. The Handle's `tabIndex` prop (the
  `tab-index` attribute of `<hamur-image-cropper-handle>`, the `tabIndex` input of
  `hamurImageCropperHandle`) is gone, and so are the labels `handleTop`, `handleRight`,
  `handleBottom`, `handleLeft` and `handleValueText`. The Area is unchanged: one Tab stop, a
  `role="slider"` whose arrow keys move the crop and whose Alt+Arrow keys resize it. A slider's
  children are presentational in WAI-ARIA 1.2, so the edge sliders inside the Area were not exposed
  to assistive technology, and the nesting failed axe's `nested-interactive` rule.
  Migration: remove `tabIndex` from `ImageCropper.Handle` and the five `handle*` keys from
  `labels`. Keyboard users resize with Alt+Arrow on the Area; for a screen reader on a touch
  device, which has no Alt key, put width and height inputs (NumberField) or buttons beside the
  cropper that call `actionsRef.current.setValue`.

- **2026-11-29 · Decision 199 · `@hamur/web` and `@hamur/angular` · element and selector prefix ·
  rename.**
  The web package's custom elements are `hamur-<component>` and `hamur-<component>-<part>` instead
  of `base-<component>[-<part>]`, and the Angular package's selectors, `exportAs` names and
  directive-named inputs read `hamur` instead of `base` (`[hamurAccordionTrigger]`, `hamurRef`).
  Behaviour does not change.
  Migration: in templates and CSS, replace `<base-` and `</base-` with `<hamur-` and `</hamur-`
  and element selectors `base-x` with `hamur-x`; in Angular templates, replace the `base`
  attribute prefix of every part with `hamur` (`sed -E -i 's/\bbase([A-Z][A-Za-z]*)/hamur\1/g'`,
  then review what it touched).

- **2026-11-27 · Decision 197 · every package · `@hamur/react`, `@hamur/vue`, `@hamur/svelte`,
  `@hamur/angular`, `@hamur/solid`, `@hamur/core`, `@hamur/dom`, `@hamur/web` and `@hamur/ui` ·
  rename.**
  The packages are published under the `@hamur` scope instead of `@base-ui-next`; the code does not <!-- rename-scope:keep -->
  change. The environment variable `BASE_UI_NEXT_COMPONENTS` of the test scripts is now <!-- rename-scope:keep -->
  `HAMUR_COMPONENTS`, and the `meta.baseUiNext` of every registry item is now `meta.hamur`. <!-- rename-scope:keep -->
  Migration: replace `@base-ui-next/<package>` with `@hamur/<package>` in `package.json`, imports and <!-- rename-scope:keep -->
  config (`sed -i 's#@base-ui-next/#@hamur/#g'`), then reinstall. <!-- rename-scope:keep -->

- **2026-11-15 · Decision 91 · all popups · React (`@hamur/react`), Vue
  (`@hamur/vue`), Svelte (`@hamur/svelte`), Angular (`@hamur/angular`) and
  Solid (`@hamur/solid`) · BN-547 to BN-550.**
  A popup written without its Portal now renders in place in the browser's top layer
  (`popover="manual"`), above `overflow`, transforms and every `z-index`, instead of throwing
  "<Popover.Portal> is missing"; it stays in the document while closed, hidden, as a kept-mounted
  one. With a Portal nothing changes. BN-547 removes the throw from the
  Positioner of every popup and gives the top layer to Popover, Popconfirm, Tooltip and
  PreviewCard. BN-548 removes the throw from the unpositioned Popup and Viewport (Dialog,
  AlertDialog, Drawer, Spotlight) and gives them the top layer: the Popup, or the Viewport around
  it, and the Backdrop join it, the Backdrop below. BN-549 gives the top layer to the Positioner of
  every other positioned popup: Menu and its submenus, ContextMenu, Menubar, NavigationMenu, Select
  (with `alignItemWithTrigger`), Combobox, Autocomplete, MentionInput, Tour and the primitives on
  Popover's Positioner (the pickers, Cascader, TreeSelect, ColorPicker). BN-550 gives the top layer
  to Toast's Viewport written without its Portal while it holds a toast, shown again after each
  other popup that joins the top layer, so toasts stay on top.
  Migration: to opt in, remove the Portal (in Angular, the `ng-template` that holds the portal
  directive). Positioned popups need nothing else. For Dialog, AlertDialog, Drawer, Spotlight and
  Toast's Viewport (which in `@base-ui/react` rendered in place without its Portal and now joins
  the top layer while it holds a toast),
  reset the browser's popover box in your CSS (`:where([popover]) { inset: auto; width: auto;
  height: auto; margin: 0; padding: 0; border: 0; overflow: visible; background: none;
  color: inherit }`) and place the Popup yourself. Open nested popups the same way as their
  parent: a portaled popup opened from a top-layer one renders beneath it (a development warning
  says so). Browsers without `popover` keep the popup in place
  with `position: fixed` and `z-index: 2147483000`.
  Components: Popover, Popconfirm, Tooltip, PreviewCard, Menu, ContextMenu, Menubar, Select,
  Combobox, Autocomplete, NavigationMenu, Dialog, AlertDialog, Drawer, Spotlight, Toast and every
  other primitive on a popup preset.

- **2026-11-15 · Decision 90 · all components · React (`@hamur/react`), Vue
  (`@hamur/vue`), Svelte (`@hamur/svelte`), Angular (`@hamur/angular`) and
  Solid (`@hamur/solid`) · BN-544.**
  Every part that renders an element now has `data-slot`: the component id for the root
  (`data-slot="switch"`) and `<component>-<part>` for the others (`data-slot="popover-popup"`,
  `data-slot="number-field-increment"`). It is a styling hook; state stays on the state attributes.
  A part a component takes from another component (`DatePicker.Input` is `DateField.Input`,
  `Menu.Separator` renders a Separator) carries that component's value.
  Migration: nothing to change unless a test compares an element's full attribute list or its
  `outerHTML`; update those snapshots. A `data-slot` you set on a part, directly or through
  `render`, wins over ours.
  Components: every component of `scripts/ui/reports/docs/index.json` that renders an element, all but
  Hotkeys on 2026-11-24: the 111 of `PRIMITIVE_COMPONENTS` (`packages/ui-react/vitest.config.mts`),
  and Presence and Popconfirm, which render through their primitives outside that list.

- **2026-11-23 · Decision 179 · MediaPlayer.Time children · Vue (`@hamur/vue`) and Solid (`@hamur/solid`).**
  `MediaPlayer.Time` renders its two texts (the visually hidden long form and the `aria-hidden`
  digits) and no longer renders its default slot (Vue) or `children` (Solid) in their place, as
  React's Time ignores `children`. Neither was documented; Svelte's Time already ignored them.
  Migration: render your own text beside the Time, from `onCurrentTimeChange` and
  `onDurationChange`, or style the Time's two spans.

- **2026-11-24 · Decision 181 · Angular pickers · Angular (`@hamur/angular`).**
  The Roots of `DatePicker`, `MonthPicker`, `YearPicker` and their range forms, `WeekPicker`,
  `Cascader`, `TreeSelect` and `ColorPicker` take their Popover side from the popup layer
  (`PickerPopoverRoot`), and their Trigger, Portal, Positioner, Popup, Close, Arrow and Backdrop extend
  the generated Popover parts; `internals/popoverBase*.ts` is deleted. The `store` of each Root was the
  Angular popup store (`use(key)` signals, `read(key)`, `set(key, value)`) and is dom's runtime store
  now (`select(key)`, `state`, `context`, `setOpen(open, details)`). The Parts' `closeParts`,
  `positioning`, `node` and Portal `context` members are gone. Every selector, `exportAs`, input and
  output (with its payload), `state()`, `className`, `styleFn` and `payload` is kept.
  Migration: read the open state from the Root's `open` input and `openChange` output (or
  `store.select('open')`), open and close the popup with `actionsRef` and the inputs, and read the
  popup element through a template reference; `store.use(key)` becomes `store.select(key)` and
  `store.read(key)` becomes `store.state[key]`.

- **2026-11-23 · Decision 177 · Angular Tour and MediaPlayer · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/tour` and `/media-player` are generated over
  `tourPrimitive` and `mediaPlayerPrimitive` (`bun scripts/ui/gen-parts.ts tour --framework angular`
  and `media-player`), with `tourParts.ts` and `mediaPlayerParts.ts` for what the renderer adds; the
  Seek, Volume and their thumbs stay Slider's parts. The members that were not inputs, outputs,
  `exportAs`, `state`, the Root's documented signals, `controller` or a documented handle are gone,
  since the store and the controller they exposed are the primitives'. Gone or changed:
  `TourRoot.store` is dom's runtime store (`select(key)`, `state`, `context`) in place of the
  Angular store (`use(key)`, `read(key)`); `TourStore` is a type, not a class, and `TourHandle` is
  dom's class (`open()`, `close()` and `isOpen` are kept); `TourPortal.context`;
  `TourPositioner.context` and `.node`; `MediaPlayerRoot.formatLocale` and `.resolvedLabels`. The
  Positioner's inputs (`side`, `align`, `sideOffset`, `alignOffset`, `positionMethod`,
  `collisionBoundary`, `collisionPadding`, `arrowPadding`, `sticky`) read `undefined` until given, so
  a step's own placement and the spec's defaults fill them, as in React; a boolean button input
  (`nativeButton`, `focusableWhenDisabled`) keeps its default for `undefined`. Every selector,
  `exportAs`, input and output (with its payload) of the other parts, `state()`, `className`,
  `styleFn`, the Root's `step`, `index`, `count`, `first`, `last` and `open` signals, `openInput`,
  `stepInput`, `controller`, `snapshot` and `MediaPlayerSeekButton.amountInput` is kept. A part outside its parent throws as it did; the
  Portal-missing message is `Base UI: <Tour.Portal> is missing.` without the list of parts.
  Migration: read the open state and the shown step from the Root's signals and `state()`; act on
  the tour through `actionsRef`, a handle and the inputs and outputs; read the formatted texts and
  labels of a media player from `snapshot()` and your own `labels` and `locale` bindings.

- **2026-11-23 · Decision 175 · Vue Tour · Vue (`@hamur/vue`).**
  `@hamur/vue/tour` renders from `tourPrimitive` through the popup parts of the generic
  renderer, and `@hamur/vue/media-player` from `mediaPlayerPrimitive`. The exported class
  `TourStore` (Popover's store with the tour's view state) is gone, since the store is the primitive's
  runtime. Every part, `Tour`, `TourHandle`, `createTourHandle`, the types, `MediaPlayer` and its
  exports are kept, with the same props, `v-model:open`, `v-model:step`, `v-model:volume`,
  `v-model:muted`, `v-model:playbackRate` and `v-model:textTrack`, listeners and slots.
  Migration: nothing reads `TourStore` in the package; open, close and move the tour with
  `actionsRef`, a `TourHandle` or the `open`, `step` and `v-model` props.

- **2026-11-22 · Decision 173 · Angular TransferList and DataTable · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/transfer-list` and `/data-table` are generated over
  `transferListPrimitive`, `transferListListPrimitive` and `dataTablePrimitive` (`bun
  scripts/ui/gen-parts.ts transfer-list --framework angular`, `transfer-list-list` and `data-table`);
  the members that were not inputs, outputs, `state`, `shown()` or a documented handle are gone,
  since the controllers and what they read are the primitives'. Gone: `TransferListRoot.controller`,
  `.snapshot`, `.isDisabled`, `.currentValue`, `.lists`, `.filters`, `.invalid`, `.registerList()`
  and `.registerFilter()`; `TransferListList.root`, `.sideContext`, `.listbox`, `.side`,
  `.currentSelection`, `.setSelection()` and `.extraState`; `TransferListItem.root`, `.side`, `.item`
  and `.extraState`; the Filter's `name` and `autoFocus` inputs, since it is no longer a Field
  control (`<input baseTransferListFilter>` keeps the element's own attributes; its `disabled` input
  stays, since only an input can say `false` over a disabled Root, as React's prop does); the types
  `TransferListListHandle` and `TransferListFilterHandle`; `DataTableRoot.controller`, `.revision`,
  `.empty`, `.context` and `.virtualizerChannel`; the `context` of `DataTableRow`, `DataTableHeader`,
  `DataTableBody` and `DataTableFooter`. The comparer and function inputs (`itemToStringLabel`,
  `itemToStringValue`, `isItemEqualToValue`, `isItemDisabled`, `filter`, `isRowEqualToValue`,
  `isRowDisabled`) read `undefined` until given; the primitive keeps their defaults. Every selector,
  `exportAs`, input and output of the other parts, `state()`, `shown()`, `className` and `styleFn` is
  kept. Migration: read `state()` of the Root, the Row or the part for what `snapshot`,
  `isDisabled`, `empty` and the row's `context` held; act on the table through the `actionsRef`
  input of the TransferList Root (`move()`) and the inputs and outputs of the parts, and drop the
  Filter's `name` and `autoFocus` inputs for the element's own attributes.

- **2026-11-22 · Decision 169 · Angular TreeSelect, Cascader and Scheduler · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/tree-select`, `/cascader` and `/scheduler` are generated
  over `treeSelectPrimitive`, `cascaderPrimitive` and `schedulerPrimitive` (`bun
  scripts/ui/gen-parts.ts <id> --framework angular`); the Roots of TreeSelect and Cascader extend
  `TreeSelectRootBase` and `CascaderRootBase`, the pickers' Popover root (`PickerRootBase`) with
  `modal` redeclared for its default `true`, and their Trigger, Portal, Positioner, Popup, Backdrop
  and Arrow are the Popover's directives completed by the primitives' helpers. The members that were
  not inputs, outputs, `state`, `controller` or a documented handle are gone, since the value, the
  open path, the highlight, the model and the status region are the primitives'. Gone:
  `TreeSelectRoot`'s `tree`, `openState`, `labelId`, `inputElement`, `treeId`, `triggerElement`,
  `isDisabled`, `currentInputValue`, `filtering`, `setOpen`, `setInputValue` and
  `getValidationProps`, `TreeSelectTree.virtualizerChannel` and the function
  `injectTreeSelectRootContext`; `CascaderRoot`'s `revision`, `currentValue`, `currentInputValue`,
  `filtering`, `isDisabled`, `isCascade`, `openState`, `labelId`, `labelledBy`, `valueId`,
  `inputElement`, `treeId`, `triggerElement`, `fieldState`, `virtualizerColumns`, `setInputElement`,
  `prepareOpen`, `setOpen`, `setValueWithDetails`, `setInputValue` and `getValidationProps`,
  `CascaderColumn.virtualizerChannel` and the function `injectCascaderRootContext`;
  `SchedulerRoot`'s `snapshot`, `interaction`, `headingId`, `idPrefix`, `resolvedLabels`, `rtl`,
  `model` and `tabStop`, and `SchedulerAgendaDay`'s `day`, `headingId` and `headingIdOverride`.
  Every selector, input (with its default, but for the numbers and booleans that take
  `numberAttribute` and `booleanAttribute`), output (with its payload), `exportAs`, `state`,
  `className`, `styleFn`, the `controller` of `CascaderRoot` and `SchedulerRoot`, `columns`,
  `treeId` and `virtualFocus` of `CascaderColumns`, `data()` and `children` of the Scheduler's Grid
  and Agenda, the `baseSchedulerGridContent` and `baseSchedulerAgendaContent` templates and every
  development warning is kept. A number input with a default takes `numberAttribute` and a boolean
  `booleanAttribute`; a binding of `null` or `undefined` to an input that had a default is no longer
  replaced by it (`cascadeValue`, `isItemEqualToValue`, `defaultInputValue`, `separator`,
  `expandDelay`, and the Scheduler's `defaultView`, `slotDuration`, `snapDuration`, `largeStep`,
  `defaultEventDuration`, `minTime`, `maxTime`, `agendaDays`, `locale`, `longPressDelay` and
  `events`): omit the binding, or bind `undefined` where the type allows it (`isItemEqualToValue`,
  `defaultInputValue`, `defaultView`) (BN-520 and BN-504, Angular).
  Migration: read the value, the text and the open state from the outputs (`valueChange`,
  `inputValueChange`, `openChange`) or the inputs you bound; use `store` and `payload` of the Root,
  which stay, and `controller` of `CascaderRoot` and `SchedulerRoot`; for the Scheduler's model,
  read `data()` of its Grid and Agenda and `actionsRef`; where a binding passed `null` or
  `undefined` to take the default, omit it.

- **2026-11-21 · Decision 165 · Angular WeekCalendar, WeekPicker, DatePicker, DateRangePicker, MonthPicker, MonthRangePicker, YearPicker and YearRangePicker · Angular (`@hamur/angular`).**
  The eight Roots are generated over `weekCalendarPrimitive`, `weekPickerPrimitive`,
  `datePickerPrimitive`, `dateRangePickerPrimitive`, `monthPickerPrimitive`,
  `monthRangePickerPrimitive`, `yearPickerPrimitive` and `yearRangePickerPrimitive`; the pickers'
  Preset, a range's Control, Separator and Clear and the week calendar's parts are generated too,
  and the Trigger, Portal, Positioner, Popup, Calendar and Close are the Popover's directives
  completed by the primitive's helpers. The members that were not inputs, outputs, `state` or a
  documented handle are gone, since the value, the pages, the inputs of a range, the controller and
  the model are the primitive's. Gone: the abstract classes `DatePickerRootBase`,
  `DatePickerDayRootBase`, `DatePickerUnitRootBase`, `MonthPickerRootBase`, `YearPickerRootBase` and
  `WeekCalendarRootSource`, the type `WeekCalendarContextValue`, and the members of the eight Roots
  that were not inputs or outputs (`current`, `month`, `year`, `unit`, `kind`, `calendarView`,
  `openState`, `origin`, `inputs`, `rangeError`, `controllers`, `controlElement`,
  `triggerElement`, `setValue`, `pick`, `setOpen`, `setVisibleMonth`, `setVisibleYear`, `setView`,
  `setInput`, `followParts`, `isFocusInside`, `isDisabled`, `resolvedToday`, `week`,
  `resolvedLabels`, `controller`, `model`, `context` and `headingId`), the `context` of the week
  calendar's Grid, Row and Cell, and the inputs and outputs the picker's Calendar and Control
  inherited and ignored (the picker's value, limits, locale and page won). `WeekCalendarRootBase`
  is now the generated abstract class of the options the week calendar and `WeekPicker`'s
  calendar share (`value`, `min`, `max`, `name`, `form`, `disabled`, `readOnly`, `required`,
  `locale`, `weekRule`, `firstDayOfWeek`, `minimalDays`, `visibleMonth`, `fixedWeeks`, `today`,
  `timeZone`, `highlightedWeek`, `disallowEmptySelection`, `labels`, `id`, `inputRef`,
  `valueChange`, `visibleMonthChange`, `highlightChange`), and `WeekCalendarGridHeader`,
  `WeekCalendarGridBody` and `WeekCalendarGridRow` are Calendar's directives, selected by
  `baseWeekCalendarGridHeader`, `GridBody` and `GridRow` too. A number input with a default
  takes `numberAttribute` and a boolean `booleanAttribute`; a binding of `undefined` to `locale`,
  `weekRule` or `visibleMonths` is no longer replaced by the default. Every selector, input (with its
  default), output (with its payload), `exportAs`, `state`, `className`, `styleFn`, the grid
  signals (`grid`, `weeks`, `weekdays`, `month`, `label`, `row`), the `children` inputs and the
  `baseWeekCalendarGridContent` and `baseWeekPickerValueContent` templates is kept.
  Migration: read the value, the visible month or year and the view from the outputs (`valueChange`,
  `visibleMonthChange`, `visibleYearChange`, `viewChange`) or the inputs you bound, and the open
  state from `openChange`; use `payload()` and `store` of the Root, which stay; replace a subclass
  of a removed base class with the generated Root (`DatePickerRoot`, ...) and compose the parts
  instead; where a binding passed `undefined` to take the default, omit it.

- **2026-11-21 · Decision 161 · Angular SortableList, GridList, Tree, TreeSelect and JSON Tree View · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/sortable-list`, `/grid-list`, `/tree`, `/tree-select`
  and `/json-tree-view` are generated over `sortableListPrimitive`, `gridListPrimitive`,
  `treePrimitive` (and its Group, `treeGroupPrimitive`) and `jsonTreeViewPrimitive`; TreeSelect's
  tree is a `treePrimitive` instance its Root owns. The members that were not inputs, outputs,
  `state`, `controller`, `actions` or a documented handle are gone, since the controllers and the
  contexts are the primitives'. Gone: `SortableListRoot.field`, `.labelable`, `.currentValue`,
  `.view`, `.instructions` and `.instructionsId`; `GridListRoot.revision`, `.context` and
  `.virtualizerChannel`, its `id` input and the rows' `context`; `TreeRoot.tree`,
  `.virtualizerChannel` and `.empty`, `TreeItem.node`, the item contexts, `TreeSelectRoot.virtualizer`
  and the old `TreeSelectRoot.tree`, and the export of `booleanOr` from
  `@hamur/angular/tree`; `JsonTreeViewRoot.tree`, `.itemNodes`, `.context`,
  `.virtualizerChannel` and the inputs
  `JsonTreeViewItem` inherited from Tree's Item (`value`, `label`, `disabled`, `selectable`,
  `expandable`, `active`, `index`); `JsonTreeViewItemContent` and `JsonTreeViewItemToggle` are
  their own directives, no longer `TreeItemContent` and `TreeItemToggle` under other names. Every
  selector, input (with its default), output (with its payload), `exportAs`, `state`, `className`,
  `styleFn`, the exported types, `SortableListList.items`, `SortableListRoot.actions`,
  `GridListRoot.controller` and `empty`, `TreeRoot.controller` and the row template of the JSON
  Tree View are kept. The parts that had no `state` before (Tree's Group, Grid List's ItemContent,
  Sortable List's Item) have one now. A Sortable List's last children are now the instructions,
  the status region, the hidden inputs and the validation input, in that order (React's), and a
  Tree's validation input follows its status region.
  Migration: `SortableListRoot.field`, `labelable` and `view`: read the `state()` of the Root
  (`disabled`, `readOnly`, `empty`, `sorting`, the Field's `valid`, `dirty`, `touched`, `filled`,
  `focused`). `currentValue`: the value you bind, or `valueChange`; to render
  the items use `SortableListList.items()`. `instructions` and `instructionsId`: read the element
  the Handles' `aria-describedby` names. `GridListRoot.revision`, `context`, `virtualizerChannel`:
  none, the parts find their Root through the injector; read `state()` and `controller`. A
  Grid List's `id`: write `id` on the element (`id="files"` or `[id]`), which is what the input
  set. `TreeRoot.tree`, `virtualizerChannel` and `empty`: read `state().empty` and `controller`.
  `TreeSelectRoot.tree` and `virtualizer`: read the outputs `valueChange` and `expandedChange`. `booleanOr`: write
  `(value: unknown) => (value === undefined ? fallback : booleanAttribute(value))` where you
  used it. `JsonTreeViewRoot.tree`, `itemNodes`, `context`, `virtualizerChannel`:
  none. The inputs of
  `JsonTreeViewItem` other than `node` and `id`: none, the node gives them.

- **2026-11-21 · Decision 157 · Angular Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar and YearRangeCalendar · Angular (`@hamur/angular`).**
  The six Roots are generated over `calendarPrimitive`, `rangeCalendarPrimitive`,
  `monthCalendarPrimitive`, `monthRangeCalendarPrimitive`, `yearCalendarPrimitive` and
  `yearRangeCalendarPrimitive`, and the parts are one set of directives (`CalendarPrevButton`,
  `CalendarHeading`, `CalendarGrid`, `CalendarCell`, ...) that every calendar and the pickers'
  `Calendar` part use; the members that were not inputs, outputs, `state` or a documented handle
  are gone, since the controller and the model are the primitive's. Gone: `controller`, `model` and
  `context` of the six Roots; `context` of `CalendarGrid`, `CalendarMonthGrid`, `CalendarYearGrid`
  and `CalendarCell`; the classes `CalendarRootCore`, `MonthCalendarRootBase` and
  `YearCalendarRootBase`; `EMPTY_CALENDAR_SOURCE`; the types `CalendarRootSource` and
  `CalendarContextValue`; and what `DatePickerCalendar`, `MonthPicker`'s and `YearPicker`'s
  calendar inherited from the Calendar Root and ignored (the picker's value, limits, locale and
  visible month won): `min`, `max`, `isDateUnavailable`, `isDateDisabled`, `firstDayOfWeek`,
  `visibleMonth`, `defaultVisibleMonth`, `visibleMonths`, `pageBehavior`, `fixedWeeks`, `today`,
  `highlightedDate`, `view`, `defaultView`, `views`, `columns`, `yearsPerPage`,
  `visibleMonthChange` and `viewChange`. `CalendarRootBase` is now the generated abstract class of
  the options the six Roots share (`value`, `defaultValue`, `disabled`, `readOnly`, `required`,
  `name`, `form`, `locale`, `timeZone`, `disallowEmptySelection`, `maxSelected`, `labels`, `id`,
  `inputRef`, `valueChange`, `highlightChange`), which the pickers' calendar extends. Every
  selector, input (with its default), output (with its payload), `exportAs`, `state`, `className`,
  `styleFn`, the grid signals (`grid`, `weeks`, `weekdays`, `rows`, `month`, `year`, `first`,
  `last`, `label`, `shown`), the `children` input and the `baseCalendarGridContent`,
  `baseCalendarMonthGridContent` and `baseCalendarYearGridContent` templates is kept. Three
  things read differently: a Day whose date another visible month shows is out of the document
  (a comment stays), where it was `hidden` and empty; a Heading's default `id` is
  `<root id>-heading-<offset>` (the template's `id` on the Root, else a generated one), where it was
  a generated id of its own; and a RangeCalendar's warnings are named `RangeCalendar`, not
  `Calendar`.

  Migration: read the value, the visible month, the view and the highlighted date from `valueChange`,
  `visibleMonthChange`, `visibleYearChange`, `viewChange` and `highlightChange` (or the bound
  inputs), the state from `state()` of the Root, and the grid from the Grid's signals or its
  `ng-template`; a `viewChild(CalendarRoot)`'s `controller`, `model` and `context` have no
  replacement (the parts are the way to read the calendar). Replace `CalendarRootCore`,
  `MonthCalendarRootBase` and `YearCalendarRootBase` by the Root of the kind (`CalendarRoot`,
  `MonthCalendarRoot`, ...), and `CalendarRootSource` and `CalendarContextValue` by the Root's
  inputs and `state()`. On a picker's calendar, put `min`, `max`, `today`, `locale` and the rest on
  the picker's Root, where they always won. A style that selected `[hidden]` on a Day: select
  `[data-outside-month]` on the Cell, which is still there.

- **2026-11-21 · Decision 156 · Svelte Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar and YearRangeCalendar · Svelte (`@hamur/svelte`).**
  The six Roots take `data-filled` from the Field, as React's Roots do (and upstream's always
  have): outside a Field a Root has no `data-filled`, whatever its value, where the old Svelte Root
  wrote it from the value. Inside a Field it is the Field's filled state, as before.

  Migration: read the value (`value`, `onValueChange`) to style a calendar that has one, or wrap
  the calendar in a Field, whose `data-filled` the Root then carries.

- **2026-11-21 · Decision 155 · Vue Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar and YearRangeCalendar · Vue (`@hamur/vue`).**
  The Roots of `@hamur/vue/calendar`, `/range-calendar`, `/month-calendar`,
  `/month-range-calendar`, `/year-calendar` and `/year-range-calendar` are `createParts` over
  `calendarPrimitive`, `rangeCalendarPrimitive`, `monthCalendarPrimitive`,
  `monthRangeCalendarPrimitive`, `yearCalendarPrimitive` and `yearRangeCalendarPrimitive`, and the
  parts every calendar uses are `createParts` over `calendarPrimitive`, so the Roots' props are the
  primitives' options. Every Root now takes the options of the day, month and year units (before,
  each Root declared only its unit's, and a prop of another unit fell through as an attribute), and
  `className` and `style` as the other generated parts do. `id` is no longer a declared prop of the
  six Roots and of `Heading`: it is still the element's `id`, as an attribute (the Heading's names
  its grid). The declared emits are props and attributes the Roots read as before:
  `valueChange`, `viewChange`, `visibleMonthChange`, `visibleYearChange` and `highlightChange` are
  the `onValueChange`, `onViewChange`, `onVisibleMonthChange`, `onVisibleYearChange` and
  `onHighlightChange` listeners, and `v-model:value`, `v-model:view`, `v-model:visibleMonth` and
  `v-model:visibleYear` call the change listener first and `onUpdate:<name>` after a change nobody
  canceled. Every export, part, prop with its default, slot argument (the grids' data, the state
  of the buttons, the Cell, Day, Month and Year), data attribute and the Root's exposed `$el` is
  kept. Migration: none.

- **2026-11-21 · Decision 153 · Angular ImageCropper, Virtualizer and InfiniteScroll · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/image-cropper`, `/virtualizer` and `/infinite-scroll` are
  generated over `imageCropperPrimitive`, `virtualizerPrimitive` and `infiniteScrollPrimitive`; the
  members that were not inputs, outputs, `state` or a documented handle are gone, since the
  controllers and the contexts are the primitives'. Gone: `ImageCropperRoot.model`,
  `ImageCropperRoot.controller` and `ImageCropperRoot.context`; `InfiniteScrollRoot.controller`,
  `InfiniteScrollRoot.sideState()`, `InfiniteScrollRoot.isLoading`, `InfiniteScrollRoot.isDisabled`,
  `InfiniteScrollRoot.setSize`, `InfiniteScrollRoot.currentIndex` and
  `InfiniteScrollRoot.articlesChanged()`; `Virtualizer.controller`. Every selector, input (with its
  default), output (with its payload), `exportAs`, `state`, `className`, `styleFn`, the exported
  types, `InfiniteScrollRoot.actions`, the Virtualizer's `scrollToIndex`, `getItemMetrics`,
  `getIndexAtOffset`, `remeasure` and `getSnapshot`, and its `itemTemplate` and `headerTemplate`
  are kept. The parts that had no `state` before (the Image Cropper's Viewport, Image, Area, Handle,
  Grid and Status; the Infinite Scroll's Feed, Article, Sentinel, Trigger, Loading, Error and End)
  have one now.
  Migration: `ImageCropperRoot.controller` and `model`: read the crop, the zoom, the rotation and
  the flip from `valueChange`, `zoomChange`, `rotationChange` and `flipChange`, and act through
  the `actionsRef` input (`{ setValue, reset, toBlob, toCanvas, getDetails }`). `context`: none, the
  parts find their Root through the injector; read the `state()` of the part you render.
  `InfiniteScrollRoot.controller`: load with `actions.loadMore(side)` or `actionsRef`, and reset
  with `actions.reset()`. `sideState()`, `isLoading` and `isDisabled`: read the `state()` of the
  Root (`loading`, `empty`, `disabled`) and of a Sentinel (`status`, `paused`) or Trigger (`loading`).
  `setSize`, `currentIndex` and `articlesChanged()`: none, the Articles report themselves.
  `Virtualizer.controller`: call the directive's methods (`exportAs: 'baseVirtualizer'`).

- **2026-11-21 · Decision 149 · Angular DateField, TimeField, DateTimeField, MonthField and YearField · Angular (`@hamur/angular`).**
  The five Roots are generated over `dateFieldPrimitive`, `timeFieldPrimitive`,
  `dateTimeFieldPrimitive`, `monthFieldPrimitive` and `yearFieldPrimitive`, and the Input, Segment
  and Clear are one set of directives (`DateFieldInput`, `DateFieldSegment`, `DateFieldClear`)
  that every field and every picker's control uses; the members that were not inputs, outputs or a
  documented handle are gone, since the controller and the model are the primitive's. Gone:
  `DateFieldRoot.controller`, `DateFieldRoot.model` and `DateFieldRoot.context`, and the same of
  `TimeFieldRoot`, `DateTimeFieldRoot`, `MonthFieldRoot` and `YearFieldRoot`; the abstract class
  `TimeFieldRootBase`; the types `DateFieldContextValue` and `DateFieldSharedProps`. Every selector,
  input (with its default), output (with its payload), `exportAs`, `state`, `className`,
  `styleFn`, `DateFieldInput.segments`, the `DateFieldInputContent` template and the `id`,
  `inputRef` and `isFocusInside` inputs is kept. The shared inputs and the host bindings of the
  five Roots are declared once, on the generated abstract class `SegmentFieldRootBase`
  (`@hamur/angular/date-field`'s parts), which the Roots extend. `DateFieldRootBase`, which
  the pickers' Control and range inputs extend, is a Root of the kind's primitive too: its inputs,
  outputs, `state` and `controller` are kept; gone are its `model` and `bridge`, the
  `extraProps()` hook (a subclass writes its own attributes and listeners in its `host`), and
  the default `createSource()` (it is abstract: the subclass gives the picker's options);
  `hostSelectors()` names the subclass's own inputs that a static attribute sets. Two things read differently: the value
  text's `id` is `<root id>-value-text` (it was a generated id of its own), and an
  `aria-labelledby` written on a Root names the group as it is, where the Field's label came first
  (the Field's label still names the segments).

  Migration: read the value from `valueChange` (or `[value]`) and the state from `state()` of the
  Root, and the segments from `DateFieldInput.segments()`; a `viewChild(DateFieldRoot)`'s
  `controller`, `model` and `context` have no replacement (the Input, Segment and Clear are the
  parts to place); replace `TimeFieldRootBase` by `TimeFieldRoot`, and the two types by the Root's
  `state()` and the Input's `segments()`. A subclass of `DateFieldRootBase` moves what
  `extraProps()` returned into its `@Directive` `host` (`'[attr.data-x]'`, `'(keydown)'`),
  implements `createSource()`, and reads the model through `state()` and `controller`.

- **2026-11-21 · Decision 147 · Vue DateField, TimeField, DateTimeField, MonthField and YearField · Vue (`@hamur/vue`).**
  The Roots of `@hamur/vue/date-field`, `/time-field`, `/date-time-field`, `/month-field` and
  `/year-field` are `createParts` over `dateFieldPrimitive`, `timeFieldPrimitive`,
  `dateTimeFieldPrimitive`, `monthFieldPrimitive` and `yearFieldPrimitive`, so their props are the
  primitives' options. Gone: the `step` prop of `MonthField.Root` and `YearField.Root`, which did
  nothing (a month and a year have no segment it applies to) and which React's Roots never had; a
  `step` given to one now falls through as the `step` attribute of the group's element. `id` is no
  longer a declared prop of the five Roots: it is still the Root's `id`, as an attribute. Every
  export, part, prop with its default, event, slot argument (`Input`'s `{ segments }`, `Clear`'s
  state), data attribute and the Root's exposed `$el` is kept, and the Root's `inputRef` too.
  Migration: `MonthField.Root` and `YearField.Root`: remove `step`. `id`: none.

- **2026-11-20 · Decision 145 · Angular FileUpload and MentionInput · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/file-upload` and `/mention-input` are generated over
  `fileUploadPrimitive` and `mentionInputPrimitive`; the members that were not inputs, outputs or a
  documented handle are gone, since the controllers, the models and the contexts are the
  primitives'. Gone: `FileUploadRoot.model`, `FileUploadRoot.controller` and
  `FileUploadRoot.context`; `FileUploadDropzone.button` and `FileUploadDropzone.context`;
  `FileUploadList.context`; `FileUploadItem.context`; `MentionInputRoot.controller` and
  `MentionInputRoot.partState`; `PART_STATE` and `injectPartState` of
  `@hamur/angular/internals`, which only MentionInput used. The twelve parts of MentionInput
  that extended the Combobox's directives (`MentionInputPortal extends ComboboxPortal`, and so on)
  are directives of their own, so a `viewChild(ComboboxPopup)` no longer finds a
  `baseMentionInputPopup`. Every selector, input (with its default), output (with its payload),
  `exportAs`, `state`, `className`, `styleFn`, `FileUploadList.files`, the `id` inputs and the
  exported types is kept, and so are `MentionInputRoot.state` (which now also holds `open`),
  `payload` and `store`.
  Migration: `FileUploadRoot.controller` and `model`: read the files from `valueChange` (with
  `details.added` and `details.removed`) and the rejections from `fileReject`; open the picker
  with a `baseFileUploadTrigger`. `FileUploadDropzone.button`: read the `role` attribute of the
  Dropzone (`button` while it opens the picker). `context`: none, the parts find their Root,
  List, Dropzone and Item through the injector; read `state()` of the part you render.
  `MentionInputRoot.controller`: add the trigger with the `actionsRef` input (`{ insertTrigger }`)
  and read the text and the query from `valueChange` and `queryChange`; `partState`: read `state()`
  of the part you render, which holds the Root's state under its own. `PART_STATE`: none.
- **2026-11-20 · Decision 141 · Angular SignaturePad and ColorPicker · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/signature-pad` and `/color-picker` are generated over
  `signaturePadPrimitive`, `colorPickerPrimitive` and the Area, ChannelSlider, Wheel and Input
  primitives linked to it; the members that were not inputs, outputs or a documented handle are
  gone, since the controllers, their params and the contexts are the primitives'. Gone:
  `SignaturePadRoot.controller` and `SignaturePadRoot.context`; the abstract classes
  `SignaturePadPart` and `SignaturePadButton`; `ColorPickerRoot.model`, `ColorPickerRoot.rootState`,
  `ColorPickerRoot.actions`, `ColorPickerRoot.context`, `ColorPickerRoot.handleFocusIn()` and
  `ColorPickerRoot.handleFocusOut()`; `ColorPickerArea.area` and `ColorPickerArea.context`;
  `ColorPickerChannelSlider.context`; `ColorPickerWheel.context`. Every selector, input (with its
  default), output (with its payload), `exportAs`, `className` and `styleFn` of the parts is kept,
  and so are `SignaturePadRoot.strokes`, `state()` on each Signature Pad part, the Popover members
  `ColorPickerRoot` inherits (`open`, `store`, `payload`, `actionsRef`) and the exported event
  types.
  Migration: `SignaturePadRoot.controller`: act through the `actionsRef` input (`{ clear, undo,
  redo, toSVG, toDataURL, toBlob }`) and read the strokes from `valueChange` or `strokes()`.
  `context`: none, the parts find their Root through the injector; read a part's `state()`.
  `SignaturePadPart` and `SignaturePadButton`: none, a part is `baseSignaturePadClear`,
  `baseSignaturePadUndo` or `baseSignaturePadRedo` on its own element. `ColorPickerRoot.model` and
  `rootState`: read the color from `valueChange` (the string in `format`, `details.color` the working
  color) and the state from `state()` of the Root; a Value part shows the text and a Swatch the color.
  `ColorPickerRoot.actions`: put the color in with `[value]`, or `ColorPicker.Input`, an Area, a
  slider or `ColorSwatchPicker`. `handleFocusIn()` and `handleFocusOut()`: none, the Root and its
  popup report focus to the Field themselves. `ColorPickerArea.area` and the surfaces' `context`:
  read the part's `state()` (`dragging`, `disabled`, `readOnly`, `orientation`).
- **2026-11-20 · Decision 137 · Angular AngleSlider, ColorSwatch and ColorSwatchPicker · Angular (`@hamur/angular`).**
  The directives are generated over `angleSliderPrimitive`, `colorSwatchPrimitive` and
  `colorSwatchPickerPrimitive`; the members that were not inputs, outputs or a documented handle
  are gone, since the controllers and the contexts are the primitives'. Gone:
  `AngleSliderRoot.host`, `AngleSliderRoot.field`, `AngleSliderRoot.rootId`,
  `AngleSliderRoot.rootLabelId`, `AngleSliderRoot.inputId`, `AngleSliderRoot.labelId`,
  `AngleSliderRoot.ariaLabelledby`, `AngleSliderRoot.resolvedName`, `AngleSliderRoot.formatLocale`,
  `AngleSliderRoot.controlRef`, `AngleSliderRoot.inputRef`, `AngleSliderRoot.thumbOffsetRef`,
  `AngleSliderRoot.setValue()`, `AngleSliderRoot.commit()` and
  `AngleSliderRoot.handleInputChange()`; `AngleSliderThumb.inputElement`;
  `ColorSwatchPickerRoot.controller` and `ColorSwatchPickerRoot.context`, the
  `COLOR_SWATCH_PICKER` token and the `ColorSwatchPickerRootContext` type. Every selector, input,
  output (with its payload), `exportAs`, `state`, `className` and `styleFn` is kept, and so are
  `AngleSliderRoot.isDisabled`, `AngleSliderRoot.snappedValue` and `AngleSliderRoot.dragging`, the
  `[aria-labelledby]` input of the Root, the `[aria-live]` input of the Value, the Thumb's
  `aria-*` inputs, `getAriaValueText`, `inputRef` and `tabIndex`, and the exported event types.
  `ColorSwatchRoot` and `ColorSwatchPickerRoot` gain no public input.
  Migration: `AngleSliderRoot.host`: use the element you put the directive on (`ElementRef` or a
  template reference). `field`, `resolvedName`, `inputId`, `rootId`, `rootLabelId` and `labelId`:
  none; put a `baseFieldRoot` around the slider and read its state, name the group with
  `[aria-labelledby]` or `AngleSlider.Label`, and give the Root an `id`. `ariaLabelledby` and
  `formatLocale`: your own `aria-labelledby` and `locale`. `controlRef`: the element of
  `baseAngleSliderControl`. `inputRef` of the Root: the `inputRef` input of `baseAngleSliderThumb`.
  `thumbOffsetRef`, `setValue()`, `commit()` and `handleInputChange()`: bind `[value]` and the
  `valueChange` and `valueCommitted` outputs. `AngleSliderThumb.inputElement`: the `inputRef` input
  of the Thumb. `ColorSwatchPickerRoot.controller` and `context`, and the token and type: read the
  checked color from `valueChange` and from the Items' `state().checked`; the keys and presses are
  the Items'.
- **2026-11-19 · Decision 133 · Angular TagGroup and TagsInput · Angular (`@hamur/angular`).**
  The directives of `@hamur/angular/tag-group` and `/tags-input` are generated over
  `tagGroupPrimitive` and `tagsInputPrimitive`; the members that were not inputs, outputs or a
  documented handle are gone, since the controllers, their params and the contexts are the
  primitives'. Gone: `TagGroupRoot.controller`, `TagGroupRoot.revision` and `TagGroupRoot.context`;
  `TagGroupTag.context`; `TagsInputRoot.controller`, `TagsInputRoot.revision` and
  `TagsInputRoot.context`; `TagsInputTag.context`. Every selector, input (with its default),
  output (with its payload), `exportAs`, `state`, `className` and `styleFn` of the parts is kept,
  and so are `TagGroupRoot.empty`, the `onRemove` input of the Root and the `onAction` input of the
  Tag.
  Migration: `TagsInputRoot.controller`: add text through the `actionsRef` input (`{ add }`), read
  the tags from `valueChange` and the text from `inputValueChange`. `TagGroupRoot.controller`: read
  the selection from `valueChange` and apply moves on `itemMove`. `revision`: none, read `state()`
  of the part you render. `context`: none, the parts find their Root and their Tag through the
  injector; read a Tag's `state()` for `highlighted`, `moving`, `dropTarget`, `dragging` and, in a
  Tag Group, `selected`.
- **2026-11-19 · Decision 129 · Angular FocusTrap, Composite, Splitter and FloatingPanel · Angular (`@hamur/angular`).**
  The directives are generated over `focusTrapPrimitive`, `compositePrimitive`, `splitterPrimitive`
  and `floatingPanelPrimitive`; the members that were not inputs, outputs or a documented handle
  are gone, since the engines and controllers are the primitives'. Gone: `CompositeRoot.composite`
  (the controller, the item list, the context and the root's props of the old engine);
  `SplitterRoot.controller` and `SplitterRoot.context`; `FloatingPanelRoot.controller`,
  `FloatingPanelRoot.snapshot`, `FloatingPanelRoot.model`, `FloatingPanelRoot.resolvedLabels`,
  `FloatingPanelRoot.modal` and `FloatingPanelRoot.disablePointerDismissal`. Every selector, input,
  output (with its payload), `exportAs`, `state`, `className` and `styleFn` is kept, and so are
  `FocusTrap.isActive` and `FocusTrap.controller`, `CompositeRoot.resolvedOrientation`,
  `FloatingPanelRoot.payload` and `FloatingPanelRoot.store`. `FloatingPanelHandle` and
  `createFloatingPanelHandle()` are dom's (the same call and the same brand).
  Migration: `CompositeRoot.composite`: read the tab stop from `highlightedIndexChange` and the
  items from `mapChange`; a part that joined the composite (a Toolbar-like item, a Menu trigger)
  still finds it. `SplitterRoot.controller` and `context`: act through the `actionsRef` input
  (`{ resize, collapse, expand, reset }`) and read the layout from the `valueChange` and
  `valueCommitted` outputs and `state()` of the parts. `FloatingPanelRoot.controller`, `snapshot`
  and `model`: bind `position`, `size` and `stage` and read them from `positionChange`,
  `sizeChange` and `stageChange`; the Popup's `state()` has `stage`, `dragging`, `resizing` and
  `topmost`. `resolvedLabels`: your `labels` input merged with `DEFAULT_FLOATING_PANEL_LABELS` of
  the package. `modal` and `disablePointerDismissal`: none, a panel is never modal and a press
  outside never closes it.
- **2026-11-19 · Decision 125 · Angular Carousel and Marquee · Angular (`@hamur/angular`).**
  The directives are generated over `carouselPrimitive` and `marqueePrimitive`; the members that were
  not inputs, outputs or a documented handle are gone, since the controllers, their params and the
  contexts are the primitives'. Gone: `CarouselRoot.model`, `CarouselRoot.controller`,
  `CarouselRoot.slideList`, `CarouselRoot.context` and `CarouselTabList.context`;
  `MarqueeRoot.direction`, `MarqueeRoot.reversed`, `MarqueeRoot.resolvedLabels`,
  `MarqueeRoot.currentPlaying`, `MarqueeRoot.controller`, `MarqueeRoot.snapshot` and
  `MarqueeRoot.setContent()`; `MarqueeViewport.template`. Every input, output, `exportAs`, `state`,
  `className` and `styleFn` of the parts is kept, and so are `pages()` on the Carousel TabList,
  `values()` on the Carousel Value, the `children` inputs, the `provideDefaultInputs` default of the
  Carousel's `mouseDrag`, `[baseMarqueeContentElement]` and `<ng-template baseMarqueeContent>`, and
  the `valueChange`, `valueChangeComplete`, `playingChange`, `loopComplete` and `complete` outputs with
  the same payloads.
  Migration: `CarouselRoot.model`: read `state()` of the Root for the orientation, `atStart` and
  `atEnd`, `values()` of the Value for `{ value, page, pageCount }` and `pages()` of the TabList for
  the pages. `CarouselRoot.controller`: act through the `actionsRef` input (`{ scrollTo, next,
  previous, play, stop }`). `slideList` and `context`: none, the Slides register with the Root once
  bound and each Slide's `state()` has its `index`. `MarqueeRoot.controller`: act through the
  `actionsRef` input (`play()`, `pause()`, `restart()`). `direction`, `reversed` and
  `resolvedLabels`: your `DirectionProvider`, your `reverse` input and your `labels` input.
  `currentPlaying` and `snapshot`: `state()` of the Root has `playing`, `paused`, `overflowing` and
  `completed`. `setContent()` and `MarqueeViewport.template`: none, put
  `<ng-template baseMarqueeContent>` inside the Viewport.
- **2026-11-19 · Decision 121 · Angular Stepper, Timer and OverflowList · Angular (`@hamur/angular`).**
  The directives are generated over `stepperPrimitive`, `timerPrimitive` and `overflowListPrimitive`;
  the members that were not inputs, outputs or a documented handle are gone, since the controllers,
  their params and the contexts are the primitives'. Gone: `StepperRoot.controller`,
  `StepperRoot.revision`, `StepperRoot.context`, `StepperList.composite` and `StepperItem.context`;
  `TimerRoot.controller`, `TimerRoot.snapshot`, `TimerRoot.currentValue`, `TimerRoot.formatLocale`,
  `TimerRoot.resolvedLabels` and `TimerRoot.labelId`; `OverflowListRoot.controller`,
  `OverflowListRoot.version`, `OverflowListRoot.renderRevision`, `OverflowListRoot.marked` and
  `OverflowListRoot.noteRender()`. Every input, output, `exportAs`, `state`, `className` and
  `styleFn` of the parts is kept, and so are `formatted()` and `time()` on the Timer Root,
  `values()` on the Stepper's Value, `hiddenItems()` and `actions` on the OverflowList Root, the
  `onHiddenItemsChange` and `now` inputs, and the `valueChange`, `tick` and `complete` outputs with
  the same payloads.
  Migration: `StepperRoot.controller`: move and validate through the `actionsRef` input (`{ next,
  previous, validate }`) and read the step from `state()` of the Root and of each Item.
  `StepperRoot.revision` and `context`, `StepperList.composite` and `StepperItem.context`: read
  `state()` of the part and the Root's inputs; the tab stop of `pattern="tabs"` is the List's roving
  focus. `TimerRoot.controller`: act through the `actionsRef` input (`start()`, `pause()`,
  `resume()`, `toggle()`, `reset()`, `restart()`, `add(ms)`, `getTime()` and `getValue()`) and read
  the run from `state()`, `formatted()` and `time()`. `snapshot`: `state()`, `formatted()` and
  `time()` have what it held. `currentValue`: your `value` input, or the value `valueChange` last
  emitted. `formatLocale` and `resolvedLabels`: your `locale` and `labels` inputs. `labelId`: give
  the Label an `id` input and read that. `OverflowListRoot.controller`: call `measure()` from
  `actions` (or the `actionsRef` input). `version`, `renderRevision`, `marked` and `noteRender()`:
  none, read `hiddenItems()` and `state()` of the Root and the Indicator.
- **2026-11-19 · Decision 117 · Angular Breadcrumb, Pagination and SegmentGroup · Angular (`@hamur/angular`).**
  The directives are generated over `breadcrumbPrimitive`, `paginationPrimitive`,
  `segmentGroupPrimitive` and `segmentGroupItemPrimitive`; the members that were not inputs,
  outputs or a documented handle are gone, since the labels context, the roving composite, the
  control model and the segment controller are the primitives'. Gone: `BreadcrumbRoot.context`;
  `PaginationRoot.composite` and `PaginationRoot.context`, and `control` of `PaginationItem`,
  `PaginationFirst`, `PaginationPrevious`, `PaginationNext` and `PaginationLast`;
  `SegmentGroupRoot.group`, `direction`, `checkedValue`, `controller`, `snapshot` and
  `registerItem`, and `SegmentGroupItem.radio`. An Item, First, Previous, Next, Last or PageSize that is given `aria-labelledby`
  has no default `aria-label` (it had both). Every input, output, `exportAs`, `state`, `className`
  and `styleFn` is kept, and so are `valueChange` and `pageSizeChange` with the same payloads.
  Migration: `BreadcrumbRoot.context`: your own `labels` input merged with `getBreadcrumbLabels`
  of core. `PaginationRoot.composite` and `context`: none, set `focusMode` and `orientation`;
  read the page range from `PaginationRoot.model()`. `control`: read `state()` of the control
  (`disabled`, and `active` of an Item) and the Root's `model()`. `SegmentGroupRoot.group`,
  `checkedValue` and `direction`: read `state().value` of the Root and the `direction` of your
  `baseDirectionProvider`. `controller`, `snapshot` and `registerItem`: none, the Indicator's
  `state()` (`activationDirection`, `resizing`) and its `--active-segment-*` variables are the
  measure. `SegmentGroupItem.radio`: `state().checked` and `state().disabled` of the Item. A control that needs a
  label other than the default: give it `aria-label` or `aria-labelledby`, not both.

- **2026-11-19 · Decision 114 · Angular Editable · Angular (`@hamur/angular`).**
  The directives are generated over `editablePrimitive`; the members that were not inputs, outputs
  or a documented handle are gone, since the controller, its params and the part contexts are the
  primitive's. Gone: `EditableRoot.controller`, `EditableRoot.revision` and
  `EditableRoot.context`, and the abstract classes `EditablePart` and `EditableTriggerBase` (a
  consumer could not apply them). Every input, output, `exportAs`, `state`, `className` and
  `styleFn` of the six parts is kept, and so are `valueChange`, `inputValueChange` and
  `editingChange` with the same payloads.
  Migration: `EditableRoot.controller`: none, start, commit and cancel an edit through the
  `actionsRef` input (`{ edit, submit, cancel }`) and read the edit from `state().editing`.
  `revision` and `context`: read `state()` of the part and the Root's inputs. `EditablePart` and
  `EditableTriggerBase`: extend nothing, apply `baseEditablePreview` and the triggers' directives
  with `hostDirectives` if a wrapper needs them.

- **2026-11-18 · Decision 113 · Angular Clipboard, QrCode, MeterGroup and ProgressGroup · Angular (`@hamur/angular`).**
  The directives are generated over `clipboardPrimitive`, `qrCodePrimitive` and the group and item
  primitives; the members that were not inputs, outputs or a documented handle are gone, since the
  copy controller, the symbol, the layout and the item's values are the primitives'. Gone:
  `ClipboardRoot.controller`, `resolvedLabels`, `text`, `inputId` and `labelId`;
  `QrCodeRoot.matrix`, `layout`, `resolvedQuietZone`, `resolvedLabels`, `element`, `frameElement`
  and `patternElement`; `MeterGroupRoot.layout` and `ProgressGroupRoot.layout`; the group Items'
  `meterRoot` and `primitiveRoot`. `labelId` of the group Roots is
  a read-only signal now. Every input, output, `exportAs`, `state`, `className` and `styleFn` is
  kept, and `baseMeterLabel`, `baseMeterValue`, `baseProgressLabel` and `baseProgressValue` still
  work inside an Item.
  Migration: `ClipboardRoot.controller`: none, a press is the Trigger's; read `state().status`.
  `resolvedLabels`: the `labels` input merged with English is the primitive's; read your own `labels`.
  `text`: the string of your `value` input. `inputId` and `labelId`: give the Input and the Label an
  `id` input and read that. `QrCodeRoot.matrix` and `layout`: `encodeQrCode(value, options)`
  (exported) and `state()` (`version`, `errorCorrection`, `moduleCount`, `overflow`).
  `resolvedQuietZone`: your `quietZone` input (default 4). `resolvedLabels`: your `labels` input.
  `element`, `frameElement` and `patternElement`: a template ref on the part (`#frame` on the
  `baseQrCodeFrame` element). Group `layout`: compute it from your `value` and `max`, the root
  `state().overflow` has the overflow. Item `meterRoot` and `primitiveRoot`: read the
  Item's `state()` and the group's inputs, and place `ItemLabel` and `ItemValue` inside the Item.
  `labelId.set(...)` on a group Root: give the Label an `id` input.

- **2026-11-17 · Decision 111 · Angular Autocomplete · Angular (`@hamur/angular`).**
  `Autocomplete` is generated over `autocompletePrimitive`, with the Combobox's parts. The
  members that were not inputs, outputs or a documented handle are gone: `AutocompleteRoot.aria`
  (the `useAriaCombobox` result) and `AutocompleteRoot.store` as a class (`AutocompleteStore` is a
  type, the popup runtime's store, as `ComboboxStore`). `AutocompleteRoot` no longer takes
  `isItemEqualToValue`-style inputs it never had: its inputs are the options of the primitive
  (`value`, `defaultValue`, `mode`, `open`, `defaultOpen`, `openOnInputClick`, `autoHighlight`,
  `keepHighlight`, `highlightItemOnHover`, `loopFocus`, `grid`, `items`, `filteredItems`,
  `filter`, `itemToStringValue`, `virtualized`, `isItemDisabled`, `inline`, `modal`, `limit`,
  `locale`, `submitOnItemClick`, `name`, `form`, `id`, `required`, `readOnly`, `disabled`,
  `inputRef`, `actionsRef`). The combobox parts an Autocomplete shares no longer answer to
  `baseMentionInput*` selectors. Migration: read `AutocompleteRoot.store` for the popup state;
  drop `aria`; a Mention Input template keeps `imports: [MentionInput]` and its own part
  selectors.

- **2026-11-17 · Decision 107 · Angular Combobox · Angular (`@hamur/angular`).**
  `Combobox` is generated over `comboboxPrimitive`. `ComboboxStore` is a type
  (`ComboboxRoot.store`'s type, the popup runtime's store), not a class: a component cannot
  construct one with `new`, and the store has no `use(key)` signal. The Combobox-specific keys of
  the old state (`selectedValue`, `items`, `itemRoot`, `listProps`, `inputProps`,
  `popupElementId`, `inputElement`, `hasInputValue` and the others) and the refs of its `context`
  (`popupRef`, `emptyRef`, `inputRef`, `startDismissRef`, `endDismissRef`, `chipsContainerRef`,
  `clearRef`, `selectionEventRef` and the commands the root assigned) are gone.
  `ComboboxRoot.aria` is gone. `injectComboboxRootContext()` returns `store` (an adapter over the
  runtime: `state`, `read`, `select`, `subscribe`, `set`, `setOpen`, `context`), `hasItems`,
  `filteredItems`, `flatFilteredValues` and `inputValue`. `ComboboxItemContext.textRef`, the
  chips contexts, the positioner and portal contexts and `ComboboxPartsHost` are gone, and the
  parts no longer answer to `baseMentionInput*` selectors (MentionInput exports its own copies as
  `MentionInputPortal`, `MentionInputPositioner`, and so on, until its own item moves it onto the
  primitive). Migration: read `root.store.state` for what `context.store` held, take the
  highlighted item from `itemHighlighted`, and drop the removed members.

- **2026-11-17 · Decision 106 · Svelte Combobox · Svelte (`@hamur/svelte`).**
  Combobox and Autocomplete are generated parts over `comboboxPrimitive` and `autocompletePrimitive`.
  The parts, their props, snippets and data attributes are kept. What `@hamur/svelte/combobox`
  exports changes: the component `AriaCombobox`, the class `ComboboxStore` and
  `useComboboxChipsContext` are gone; `ComboboxStore` is a type, the adapter
  `useComboboxRootContext()` returns over the instance and its popup store (`state`, `read(key)`,
  `select`, `subscribe`, `set`, `setOpen`, `clearPositioning`, and a `context` with `listRef`,
  `labelsRef`, `valuesRef`, `setIndices` and the popup store's refs; the old state's `itemRoot`,
  `listProps`, `inputProps` and the other renderer members are gone);
  `useComboboxPositionerContext()` returns `{ side }`, `useComboboxPortalContext()` returns
  `{ value }` (whether the list is force-mounted), `useComboboxItemContext()` returns the item's
  `value` and `selected`, `useComboboxChipContext()` returns `true` and `useComboboxGroupContext()`
  returns the group's `items`. A `Combobox.Positioner` renders without a
  `Combobox.Portal` (an inline list), as React's. `AutocompleteRootProps` is generic in the item
  value (`AutocompleteRootProps<Value = any>`), with `autoComplete` and `isItemEqualToValue` typed
  `undefined`.

  Migration: read the selection from the Root's `value` and the input value from its `inputValue`
  in place of the store; take refs from the parts' own `ref` props and the open state from
  `useComboboxRootContext().state.open`. A Combobox composed from `AriaCombobox` renders
  `Combobox.Root` with the props of `ComboboxRootProps`.

- **2026-11-17 · Decision 108 · Solid Combobox · Solid (`@hamur/solid`).** `Combobox` and
  `Autocomplete` are parts over `comboboxPrimitive` and `autocompletePrimitive`. Gone from
  `@hamur/solid/combobox`: the function `AriaCombobox` and the type `AriaComboboxProps`; the
  class `ComboboxStore` (it is a type now) with the old store's state keys (`items`, `listProps`,
  `inputProps`, `itemRoot`, `popupElementId`, `inputElement`, `inputGroupElement`, `inputOwnsFormValue`
  from a stored value, `popupFocusModal`, ...), its `interactions` view, its `update` and its
  context's refs and commands (`popupRef`, `emptyRef`, `inputRef`, `startDismissRef`, `endDismissRef`,
  `chipsContainerRef`, `clearRef`, `pointerDownItemRef`, `selectionEventRef`, `itemShared`,
  `handleUnmount`, `setInputValue`, `setSelectedValue`, `forceMount`, `handleSelection`,
  `requestSubmit`); `useComboboxChipsContext`. Changed: `useComboboxRootContext()` returns the adapter
  (`state`, `read(key)`, `use(key)`, `select`, `subscribe`, `set`, `setOpen`, `clearPositioning`,
  `context` with `listRef`, `labelsRef`, `valuesRef` and `setIndices` beside the runtime's context);
  `useComboboxItemContext()` returns `{ value }` without `selected` and `textRef`;
  `useComboboxGroupContext()` has `setLabelId` and no `items`; `useComboboxPositionerContext()`
  returns `true` instead of the positioning. Every part, prop, event, data attribute and CSS variable
  is kept. `Autocomplete` loses nothing public.
  Migration: render `Combobox.Root` or `Autocomplete.Root` (type `ComboboxRootProps` or
  `AutocompleteRootProps`) instead of `AriaCombobox`; read the open state, the highlight and the
  input's state with `useComboboxRootContext().read('open' | 'activeIndex' | ...)` or `.state`; the
  selected state of an item is `data-selected` / `aria-selected`, or `state.selected` in `class`,
  `style` and `render`; the list's elements are `store.context.listRef.current`; for a chip's own
  elements use the chip's `ref`.

- **2026-11-17 · Decision 105 · Vue popups · Vue (`@hamur/vue`).** `Combobox` (and with it
  `Autocomplete`) renders from `comboboxPrimitive`, so the store of its old renderer is gone.
  `ComboboxStore` of `@hamur/vue/combobox` is a type, no longer a class, and the component
  `AriaCombobox` and the hooks `useComboboxChipContext` and `useComboboxChipsContext` are no longer
  exported. `useComboboxRootContext()` returns the popup root view (`state`, `context`, `select`,
  `read`, `use`, `subscribe`, `set`, `setOpen`, `clearPositioning`) whose state keeps `open`,
  `mounted`, `inline`, `inputInsidePopup`, `inputOwnsFormValue`, `activeIndex` and `selectedIndex`
  beside the popup's own; gone are `selectedValue`, `inputValue`, `items`, `listProps`,
  `inputProps`, `itemRoot`, `popupElementId`, `inputGroupElement`, `popupFocusModal`, `hasInputValue`,
  `autoHighlight`, `openOnInputClick`, `submitOnItemClick` and the other keys of the old state, the
  context's refs (`popupRef`, `emptyRef`, `inputRef`, `startDismissRef`, `endDismissRef`,
  `chipsContainerRef`, `clearRef`, `pointerDownItemRef`, `selectionEventRef`) and commands
  (`handleUnmount`, `setInputValue`, `setSelectedValue`, `forceMount`, `handleSelection`,
  `requestSubmit`; `setIndices`, `listRef`, `labelsRef` and `valuesRef` stay), and the module's
  `selectors`. Kept: every part, prop, event and slot, `useComboboxDerivedItemsContext`,
  `useComboboxItemContext`, `useComboboxGroupContext`, `useComboboxPortalContext`,
  `useComboboxPositionerContext`, `useComboboxFilter`, `useFilteredItems`, `createComboboxItems`,
  `Combobox` and the two data attribute constants.
  Migration: read the selected value and the input value from your own `v-model:value` and
  `v-model:inputValue` (or the `valueChange` and `inputValueChange` events), the items from
  `useFilteredItems()`, the elements from template refs on the parts, and commit or clear through
  `actionsRef`, the `Clear` and `ChipRemove` parts or the models; drop what read the removed refs,
  commands and keys. Use `Combobox.Root` where you used `AriaCombobox`.

- **2026-11-17 · Decision 104 · Angular NavigationMenu · Angular (`@hamur/angular`).**
  `NavigationMenu` is generated over `navigationMenuPrimitive`: the members of its directives that
  were not inputs, outputs or a documented handle are gone, since the value, the open path, the
  floating node, the content placement and the interactions are the primitive's. Gone from the
  root: `rootElement`, `node`, `nodeId`, `nested`, `currentValue`, `mounted`, `transitionStatus`,
  `positionerElement`, `popupElement`, `viewportElement`, `viewportTargetElement`,
  `activationDirection`, `floatingRootStore`, `viewportInert`, `fallbackStore`, `interactionStore`,
  the `*Ref` fields (`currentContentRef`, `beforeInsideRef`, `afterInsideRef`, `beforeOutsideRef`,
  `afterOutsideRef`, `prevTriggerElementRef`, `popupAutoSizeResetRef`), `setValue`,
  `setActivationDirection`, `setFloatingRootStore`, `setViewportInert` and `flushSync`. Gone from
  the parts: `NavigationMenuItem.resolvedValue`, `NavigationMenuContent.composite` and
  `isInDocument`, `NavigationMenuList.composite` and `dismissProps`, and the positioner's
  `positioning`. Every input, output, `exportAs`, `className` and `styleFn` is kept, `Portal.portal`
  and `Portal.context` too, and every part gains `state`, the root also `open` (a signal, as
  before). Two native `click()` calls in one task now close the menu again, as the second finds the
  first one rendered (every popup trigger renders after a click).
  Migration: read the open state with `root.open()` or `root.state().open`, `nested` with
  `root.state().nested`, the value through your own binding of `value` and `valueChange`, and a
  positioner's placement with `positioner.state()` (`side`, `align`, `anchorHidden`); close or
  unmount the popup with `actionsRef`; drop what read the removed refs, stores and setters.

- **2026-11-17 · Decision 103 · Vue popups · Vue (`@hamur/vue`).** The context of
  `@hamur/vue/navigation-menu` follows the popup root view: `useNavigationMenuRootContext()`
  returns `{ store }` (the view `store.select`, `store.subscribe` and `store.state` read) and the
  state's members `open`, `value`, `mounted`, `transitionStatus`, `activationDirection`, `nested`,
  `delay`, `closeDelay`, `orientation`, `viewportInert`, `popupElement`, `positionerElement` and
  `setValue`. Gone from the context: `setPopupElement`, `setPositionerElement`, `viewportElement`,
  `setViewportElement`, `viewportTargetElement`, `setViewportTargetElement`, `setActivationDirection`,
  `floatingRootStore`, `setFloatingRootStore`, `currentContentRef`, `rootRef`, `beforeInsideRef`,
  `afterInsideRef`, `beforeOutsideRef`, `afterOutsideRef`, `prevTriggerElementRef`,
  `popupAutoSizeResetRef` and `setViewportInert`. `useNavigationMenuPositionerContext()` returns the
  popup positioner view (`positionerStyles`, `arrowStyles`, `arrowRef`, `arrowUncentered`, `side`,
  `align`, `physicalSide`, `anchorHidden`, `isPositioned`, `context`, `update`) in place of the
  result of `useAnchorPositioning`. The class `FloatingRootStore` the module exported is gone. Kept:
  every part, prop, event and slot, `NavigationMenu`, the data attribute and CSS variable
  constants, `NavigationMenuChangeEventDetails` and the two hooks.

  Migration: read what the old members held from `store.select(...)`, `store.state` or
  `store.subscribe`, set the value with `setValue` or `actionsRef`, and drop the element setters and
  refs; the elements are the parts' own (`$el` on a template ref).

- **2026-11-17 · Decision 102 · Angular Menubar · Angular (`@hamur/angular`).**
  `Menubar` is generated over `menubarPrimitive`: its `node`, `composite` and `compositeContext`
  members are gone, since the floating node, the roving focus group and the composite root the
  triggers read are the primitive's. Its inputs, `exportAs`, `state`, `context`, `tree`,
  `className` and `styleFn` are kept, and so is `injectMenubarContext`. Migration: read the
  menubar's tab stop and keys through the triggers (`Menu.Trigger` inside it); a component that read
  `menubar.node.id` reads `menubar.tree` and the Menubar's `id` input, and one that read
  `menubar.composite` or `menubar.compositeContext` needs nothing: the menus' triggers register
  themselves.
- **2026-11-16 · Decision 99 · Vue popups · Vue (`@hamur/vue`).** `MenuStore` of
  `@hamur/vue/menu` is a type (the popup root view `useMenuRootContext().store` returns),
  no longer a class a component constructs (`new MenuStore(...)`), and `MenuRootContext` is
  `{ store }`. Gone from the context: `parent`, `orientation`, `loopFocus`, `allowEscape`,
  `generatedPopupId`, `setRenderedPopupId`, `virtualFocus`, `parentVirtualFocus` and
  `syncHighlightedItem`; gone from the store: the old state's keys (`activeIndex`,
  `highlightedItemId`, `inputProps`, `filterTriggerProps`, `triggerProps` and the other derived
  ones), `setActiveIndex`, `highlightItem` and `subscribeToParentMenu`. Removed exports:
  `MenuRootKey`, `MenuSubmenuRootKey`, `MenuSubmenuRootContext`, `ContextMenuRootContextKey`,
  `MenuRootInternal`, `menuRootProps`, `menuRootEmits`, `MenuParent` and the filter keys and
  helpers of the old `filter.ts` (`MenuFilterProviderKey`, `MenuFilterImplKey`,
  `MenuFilterBubblingKey`, `MenuFilterItemPropsKey`, `useMenuFilterImpl`, `renderMenuFilterRoot`
  and their kin). Kept: every part, `Menu`, `MenuHandle`, `createMenuHandle`, `MenubarContextKey`,
  `MenuGroupKey`, `MenuRadioGroupKey`, `select`, `elementProps`, `useMenuRootContext`,
  `MenuChangeEventDetails` and the props, events and slots of every part. A submenu item's hover
  ends on `pointerout` (React's `onPointerLeave`), not the native `pointerleave`.

  Migration: read the open state with `store.select('open')` or `store.subscribe` and the
  highlighted item from `Menu.Root`'s `onItemHighlighted`; drop `new MenuStore(...)`; provide
  nothing under the removed keys: nest a menu by placing `Menu.SubmenuRoot` in the parent's popup
  and wrap a filterable menu in `Menu.FilterProvider`.

- **2026-11-16 · Decision 101 · Angular popups · Angular (`@hamur/angular`).**
  `MenuStore` is a type (`MenuRoot.store`'s type, the popup runtime's store), not a class: a
  component cannot construct one with `new`. `MenuRoot.context` keeps `store`, `parent`,
  `orientation`, `loopFocus` and `virtualFocus`; `allowEscape`, `generatedPopupId`,
  `setRenderedPopupId`, `parentVirtualFocus` and `syncHighlightedItem` are gone. `MenuRoot.filter`,
  `MenuRoot.submenuContext`, `MenuList.bubbling`, `MenuPopup.bubbling`, `MenuRadioGroup.register`,
  `radioContext` and `filterGroup`, `MenuGroup.register` and `filterGroup` are gone, and
  `MenuFilterProvider.context` is `MenuFilterProvider.options`. The `details` of `itemHighlighted`
  are `{ reason, event, label }`, without `index`. `MenuPositioner.node` and `MenuPortal.context`
  are kept. Migration: read `root.store` (`select`, `subscribe`, `state`) for what `context.store`
  held; read the highlighted item from `itemHighlighted`'s `item`; drop the removed members.

- **2026-11-16 · Decision 98 · Angular popups and lists · Angular (`@hamur/angular`).**
  `SelectStore` is a type (`SelectRoot.store`'s type), not a class: a component cannot construct
  one with `new`, and the store has no `use(key)` signal. The keys of its `state` are the popup
  runtime's (`open`, `mounted`, `transitionStatus`, `modal`, `openMethod`, `forceMounted`,
  `alignActive`, `scrollUp`, `scrollDown`, `listElement`, `valueElement`, the popup store's
  elements); the Select-specific keys of the old state (`selectedValue`, `selectedIndex`,
  `activeIndex`, `items`, `itemRoot`, `hasScrollArrows`, `scrollUpArrowVisible`,
  `scrollDownArrowVisible`, `triggerElement`) and the refs of its `context` (`popupRef`,
  `scrollHandlerRef`, `valueRef`, `selectionRef`, `typingRef` and the others) are gone.
  `ListboxRoot.composite` is gone, and `SelectItem.context` has no `index`, `textRef` or
  `selectedByFocus`. `ListboxRoot.controller` and `context`, `ListboxItem.context`,
  `ListboxGroup.context`, `SelectRoot.context` (`store`, `selection`), `SelectItem.context`
  (`value`, `selected`, `highlighted`, `disabled`) and `SelectGroup.context` are kept.

  Migration: read the open state with `store.select('open')` or `store.subscribe`, the selected
  value from `SelectRoot.currentValue` or `context.selection.value`, and the highlighted item from
  `Select.Item`'s `state().highlighted`; replace `composite` with `ListboxRoot.controller`
  (`highlightValue`, `size` and the engine's navigation); drop any `new SelectStore(...)` and
  `store.use(key)` (`computed` over `select(key)` after a `subscribe`).

- **2026-11-16 · Decision 95 · Vue popups · Vue (`@hamur/vue`).** `SelectStore` of
  `@hamur/vue/select` is a type of the value `useSelectRootContext()` returns, no longer a
  class a component constructs (`new SelectStore(state, context)`). Every other member is
  kept: `state` (with `id`, `modal`, `disabled` and `open`), `context`, `subscribe`, `setState`,
  `notifyAll`, `update`, `set`, `observe`, `select`, `read`, `use`, `setOpen`, `resetOnUnmount` and
  `clearPositioning`, and the exports `selectors`, `SelectState`, `SelectStoreContext`,
  `SelectPositionerContext`, `SelectChangeEventDetails` and `SelectOpenChangeEventDetails`. The
  `selectors` and the two state types describe the old store's state, which the instance's
  runtime no longer keeps in that shape.

  Migration: read the store from `useSelectRootContext()` inside a part of the Root, as before;
  drop any `new SelectStore(...)` (a store built outside a Root was never connected to a popup),
  and read the open state from `store.state.open`.

- **2026-11-16 · Decision 96 · Svelte popups · Svelte (`@hamur/svelte`).**
  `useSelectRootContext()` returns an adapter over the popup store of the Select primitive, not the
  `SelectStore` class. `state` is the popup store's state (`open`, `mounted`, `transitionStatus`,
  `modal`, `openMethod`, the popup, positioner and trigger elements) with the Select's `id` and
  `disabled`; the Select-specific keys of the old state (`selectedValue`, `selectedIndex`,
  `activeIndex`, `items`, `itemRoot`, `hasScrollArrows`, `scrollUpArrowVisible`,
  `scrollDownArrowVisible`) and the refs of `context` (`popupRef`, `scrollHandlerRef`, `valueRef`,
  `selectionRef`, `typingRef` and the others) are gone. `state`, `context`, `subscribe`, `setState`,
  `update`, `set`, `select`, `setOpen`, `resetOnUnmount` and `clearPositioning` are kept.

  Migration: read the selected value from the Root's `value` (`bind:value`) and the open state from
  `state.open`; replace `store.select('selectedValue')` and the context's refs with the parts'
  own `ref` props and `Select.Value`'s snippet.

- **2026-11-15 · Decision 94 · Vue popups · Vue (`@hamur/vue`).** `TooltipStore`,
  `PreviewCardStore` and `DialogStore` are types, not classes: the Root creates its store, and the
  `useTooltipRootContext`, `usePreviewCardRootContext` and `useDialogRootContext` hooks return it
  with the members the classes had. A component cannot construct one with `new`. The
  `arrowRef` of `useTooltipPositionerContext` and `usePreviewCardPositionerContext` does nothing:
  the Arrow binds its own element.

  Migration: read the store from the hook inside a part of the Root, as before; drop any
  `new TooltipStore(...)`, `new PreviewCardStore(...)` or `new DialogStore(...)` (a store built
  outside a Root was never connected to a popup) and any use of `arrowRef` (render `Arrow`).

- **2026-11-15 · Decision 89 · React floor · React (`@hamur/react`).** The package supports
  React 19 only (`react` and `react-dom` `^19` as peers); `@base-ui/react` also runs on React 17
  and 18, generating ids after mount where React has no `useId`. The upstream tests of that
  fallback are retired for the package as each component moves to the renderer (Checkbox in
  BN-473). Vue, Svelte, Angular and Solid are not affected.

  Migration: an app on React 17 or 18 stays on `@base-ui/react` or upgrades React to 19; nothing
  changes for an app on React 19.
