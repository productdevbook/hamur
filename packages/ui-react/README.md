# @hamur/ui-react

React 19 adapter of the framework-agnostic `@hamur/ui-core` and `@hamur/ui-dom`. Its
parts, props and data attributes are upstream Base UI's (`@base-ui/react`), and upstream's own
tests run against it (project `react-next-upstream`). `UPSTREAM.md` records the upstream commit
it follows.

```tsx
import { Switch } from '@hamur/ui-react/switch'

export function Example() {
  return (
    <Switch.Root>
      <Switch.Thumb />
    </Switch.Root>
  )
}
```

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

## Install

```sh
npm install @hamur/ui-react react react-dom
```

`@hamur/ui-core` and `@hamur/ui-dom` install with it.

## Beyond upstream

`unstable-carousel-controls` is not an upstream module: it re-exports `carouselControls` from
`@hamur/ui-dom/carousel-controls`, the Embla plugin the styled layer's Carousel item uses
(`packages/ui`, BN-326). `unstable_useHasFieldRoot()`, exported from `field`, is not upstream
either: it says whether a `Field.Root` is above, so the styled layer's `FieldDescription` can be a
plain `<p>` outside a Field, where Base UI's part throws. `pagination` is a component upstream
does not have (`docs/design/log/pagination.md`): `Root`, `Collection`, `Item`, `Ellipsis`,
`First`, `Previous`, `Next`, `Last`, `Value`, `Status` and `PageSize`, renders dom's
`paginationPrimitive` (BN-529), with the Collection, the Ellipsis side, the PageSize options and
the Value text as the renderer's; its tests are the neutral suite in
`tests/ui/src/pagination/`. `rating` and `rating-display` are not upstream either
(`docs/design/log/rating.md`): `Rating` (`Root`, `Item`, `Clear`, `Value`) renders dom's
`ratingPrimitive` (BN-508), its Root with a capability that links the Field
(`RatingFieldLink`) and renders the hidden input part after the Root, passing `direction` and the
hydration-safe `locale`; Value's children and Clear's `named` (its rendered text) are the
renderer's. `RatingDisplay` (`Root`, `Item`) renders `ratingDisplayPrimitive`; their tests are the neutral suites in
`tests/ui/src/rating/` and `src/rating-display/`. `file-upload` is not upstream
either (`docs/design/log/file-upload.md`): `FileUpload` (`Root`, `Dropzone`, `Trigger`, `List`,
`Item`, `ItemPreview`, `ItemName`, `ItemSize`, `ItemError`, `ItemRemove`, `Clear`) is the
generic renderer's parts of dom's `fileUploadPrimitive` (BN-515): a Dropzone gives the Triggers
inside it its key, a List its Items whether they are rejections, and an Item the parts inside it
its file through `FileUploadItemContext`; its tests are the neutral suite in
`tests/ui/src/file-upload/`. `color-picker`, `color-swatch` and
`color-swatch-picker` are not upstream either (`docs/design/log/color-picker.md`):
`ColorPicker` (`Root`, `Trigger`, `Portal`, `Positioner`, `Popup`, `Close`, `Area`, `AreaThumb`,
`ChannelSlider`, `ChannelSliderThumb`, `Wheel`, `WheelThumb`, `Input`, `ChannelInput`, `Swatch`,
`Value`, `EyeDropper`), the generic renderer's parts of dom's `colorPickerPrimitive` and its
Area, ChannelSlider, Wheel and Input primitives (BN-511), composing the Popover parts,
`ColorSwatch` (`Root`) and `ColorSwatchPicker` (`Root`, `Item`), the generic renderer's parts of
dom's `colorSwatchPrimitive` and `colorSwatchPickerPrimitive` (BN-510); their tests are the neutral
suites in `tests/ui/src/color-picker/`, `src/color-swatch/` and
`src/color-swatch-picker/`. `tree` and `tree-select` are not upstream either
(`docs/design/log/tree.md`): `Tree` (`Root`, `Item`, `ItemContent`, `ItemToggle`,
`ItemIndicator`, `ItemText`, `Group`, `Empty`) as the parts of dom's `treePrimitive` (BN-519):
the Root's capability is the Field's control, shares the api's Virtualizer registry and renders the
status region and the hidden inputs after the Root; each Group is an instance of
`treeGroupPrimitive`. `TreeSelect` (`Root`, `Trigger`, `Value`, `Icon`, `Clear`, `Portal`,
`Backdrop`, `Positioner`, `Popup`, `Arrow`, `Input`, `Tree`, the Tree's item parts, `Empty`,
`Status`) renders dom's `treeSelectPrimitive` (BN-520, `docs/design/log/as-built/520-core.md`): a
Popover Root around the primitive's element-less Root, whose capability is the Field's control
(`TreeSelectFieldLink`) and renders the hidden inputs; `TreeSelect.Tree` renders the `tree` slot and
the tree's status region after it, the item parts are Tree's on the same instance, and the Trigger
and Popup are the Popover's with `getTreeSelectTriggerAttrs` and `getTreeSelectPopupAttrs`;
their tests are the neutral suites in `tests/ui/src/tree/` and `src/tree-select/`.
`grid-list` is not upstream either (`docs/design/log/grid-list.md`): `GridList` (`Root`, `Item`,
`ItemContent`, `ItemText`, `ItemDescription`, `ItemIndicator`, `ItemHandle`, `Group`,
`GroupLabel`, `Empty`) as the parts of dom's `gridListPrimitive` (BN-518): the Root's capability
shares the api's Virtualizer registry with a Virtualizer among its children, renders the status
region after the Root and gives the Root a React `onKeyDown`, so its keys run after a row's widgets
had theirs; an Item gives its row to the parts inside it, a Group its key to its GroupLabel,
through contexts. Its tests are the neutral suite in `tests/ui/src/grid-list/`.
`data-table` is not upstream either (`docs/design/log/data-table.md`): `DataTable` (`Root`,
`Caption`, `Header`, `Body`, `Footer`, `Row`, `ColumnHeader`, `RowHeader`, `Cell`, `SortTrigger`,
`SortIndicator`, `RowCheckbox`, `SelectAllCheckbox`, `CheckboxIndicator`, `Empty`) on dom's
`DataTableController`; rows, cells and the select-all checkbox read the controller through
`useSyncExternalStore`, so a focus or selection change renders only the rows and cells it
touches. Its tests are the neutral suite in `tests/ui/src/data-table/`.
`treegrid` is not upstream either (`docs/design/log/treegrid-research.md`): `Treegrid` (`Root`,
`Caption`, `Header`, `Body`, `Footer`, `Row`, `ColumnHeader`, `RowHeader`, `Cell`, `RowToggle`,
`SortTrigger`, `SortIndicator`, `RowCheckbox`, `SelectAllCheckbox`, `CheckboxIndicator`, `Empty`)
is `createParts` over dom's `treegridPrimitive`; the Root shares the visible rows with a
Virtualizer as its collection and renders the status region after itself, and the Body calls a
function child for each visible row (keyed by `itemToStringValue`). Its tests are the neutral
suite in `tests/ui/src/treegrid/`.
`stepper` is not upstream either (`docs/design/log/stepper.md`): `Stepper` (`Root`, `List`,
`Item`, `Trigger`, `Indicator`, `Title`, `Description`, `Separator`, `Panel`, `Previous`, `Next`,
`Value`) is the generic renderer's parts of dom's `stepperPrimitive` (BN-532), in a `'list'`
pattern and a `'tabs'` pattern whose List is a roving focus root; a forward move validates the Base
UI Fields and native controls of the current Panel. The Root's capability renders the status region
and calls `sync()` in every commit; the Item gives its parts their step through
`StepperItemContext`. Its tests are the neutral suite in `tests/ui/src/stepper/`.
`tags-input` and `tag-group` are not upstream either (`docs/design/log/tags-input.md`):
`TagsInput` (`Root`, `List`, `Tag`, `TagContent`, `TagText`, `TagRemove`, `TagEditInput`, `Input`,
`Clear`), a Field control posting one hidden input per tag, and `TagGroup` (`Root`, `Tag`,
`TagContent`, `TagText`, `TagRemove`, `Empty`) are the generic renderer's parts of dom's
`tagsInputPrimitive` and `tagGroupPrimitive` (BN-512). Both render their tags on one Grid List in
its wrapping layout; a Tag gives the parts inside it its tag through the context of
`src/internals/tag-list/tagParts.tsx`, and the Input renders the count text after itself. Their
tests are the neutral suites in
`tests/ui/src/tags-input/` and `tests/ui/src/tag-group/`.
`editable` is not upstream either (`docs/design/log/editable.md`): `Editable` (`Root`, `Preview`,
`Input`, `EditTrigger`, `SubmitTrigger`, `CancelTrigger`) is the generic renderer's parts of dom's
`editablePrimitive` (BN-507), a Field control posting one hidden input with the committed text; the
Preview and the Input take turns under the Field label's control id, and a trigger outside a Root
renders on a detached instance (`src/editable/utils/editableTrigger.ts`). Its tests are the
neutral suite in `tests/ui/src/editable/`.
`cascader` is not upstream either (`docs/design/log/cascader.md`): `Cascader` (`Root`, `Label`,
`Trigger`, `Value`, `Icon`, `Clear`, `Portal`, `Backdrop`, `Positioner`, `Popup`, `Arrow`, `Input`,
`Columns`, `Column`, `Item`, `ItemText`, `ItemIndicator`, `ItemIcon`, `Empty`, `Status`) renders
dom's `cascaderPrimitive` (BN-520, `docs/design/log/as-built/520-core.md`) inside the Popover
shell, or inline with `Columns` alone: the element-less Root's capability is the Field's control
(`CascaderFieldLink`), renders the hidden inputs and calls `api.sync()` per commit; `Columns`
renders the tree and its status region and hands its id to the Columns and Items inside; the
Trigger and Popup are the Popover's with `getCascaderTriggerAttrs` and `getCascaderPopupAttrs`. Its
tests are the neutral suite in `tests/ui/src/cascader/`.
`signature-pad` is not upstream either (`docs/design/log/signature-pad.md`): `SignaturePad`
(`Root`, `Control`, `Strokes`, `Guide`, `Clear`, `Undo`, `Redo`) as the parts of dom's
`signaturePadPrimitive` (BN-514), the Root posting one hidden input in `format`, with `getSignatureBounds`, `getSignatureStrokePath`,
`isSignatureEmpty`, `signatureToSVG`, `signatureToDataURL` and `signatureToBlob` re-exported from
its entry. Its tests are the neutral suite in `tests/ui/src/signature-pad/`.
`focus-trap` is not upstream either (`docs/design/log/focus-trap.md`): `FocusTrap`, one `div` with
the shared focus guards as its first and last children while active, is the generic renderer's
parts of dom's `focusTrapPrimitive` (BN-526). Its tests are the neutral suite in `tests/ui/src/focus-trap/`.
`meter-group` and `progress-group` are not upstream either (`docs/design/log/meter-group.md`):
`MeterGroup` and `ProgressGroup` (`Root`, `Label`, `Value`, `Track`, `Indicator`, `Item`,
`ItemLabel`, `ItemValue`) on core's `range-group`, `meter-group` and `progress-group`; each `Item`
provides Meter's (Progress's) root context, and `ItemLabel` and `ItemValue` are `Meter.Label` and
`Meter.Value` (`Progress.Label`, `Progress.Value`). Their tests are the neutral suites in
`tests/ui/src/meter-group/` and `src/progress-group/`; the development warnings are
in `test/meter-group.test.tsx` (`--project react-next`).
`angle-slider` is not upstream either (`docs/design/log/angle-slider.md`): `AngleSlider` (`Root`,
`Label`, `Control`, `Indicator`, `Marker`, `Thumb`, `Value`) is the generic renderer's parts of
dom's `angleSliderPrimitive` (BN-509), with `formControl` for its Field; the Thumb renders the
`input` part inside itself. Its tests are the neutral suite in `tests/ui/src/angle-slider/`; the
development warning is in `test/angle-slider.test.tsx` (`--project react-next`).
`clipboard` is not upstream either (`docs/design/log/clipboard.md`): `Clipboard` (`Root`, `Label`,
`Input`, `Value`, `Trigger`, `Indicator`) on core's `clipboard` and dom's `ClipboardController`,
the Trigger on `useButton`. Its tests are the neutral suite in
`tests/ui/src/clipboard/`.
`timer` is not upstream either (`docs/design/log/timer.md`): `Timer` (`Root`, `Label`, `Value`,
`Segment`, `SegmentLabel`, `Separator`, `Trigger`) is the generic renderer's parts of dom's
`timerPrimitive` (BN-533); parts outside a Root render on a detached instance. Its tests are the neutral suite in
`tests/ui/src/timer/`; rendering, hydration and the development warnings are also
in `test/timer.test.tsx` (`--project react-next`).
`marquee` is not upstream either (`docs/design/log/marquee.md`): `Marquee` (`Root`,
`PlayControl`, `Viewport`, `Content`) is the generic renderer's parts of dom's `marqueePrimitive`
(BN-534); the Content renders itself once per copy, parts outside a Root render on a detached
instance, and the Root injects `MARQUEE_CSS` as a `<style>` with the CSP nonce. Its tests are
the neutral suite in `tests/ui/src/marquee/`; rendering, hydration and the
development warnings are also in `test/marquee.test.tsx` (`--project react-next`).
`scheduler` is not upstream either (`docs/design/log/scheduler.md`): `Scheduler`, 22 parts, renders
dom's `schedulerPrimitive` (BN-504, `docs/design/log/as-built/504-core.md`): the Root's
capability renders the status region after its children, gives `actionsRef` the controller's
actions and calls `api.sync()` per commit; the Grid's and the Agenda's children are functions of
`schedulerGridOf` and `schedulerAgendaOf`, and both hold their pointer, mouse and key events for
React's handlers of the parts inside them. Its tests are the neutral suite in
`tests/ui/src/scheduler/`.
`segment-group` is not upstream either (`docs/design/log/segment-group.md`): `SegmentGroup`
(`Root`, `Item`, `Indicator`) renders dom's `segmentGroupPrimitive` and
`segmentGroupItemPrimitive` (BN-530): the Root with RadioGroup's Field capability, giving its Items
the RadioGroup instance context and a labelable context of their own (so a Field's label names the
group, not each Item), the Item with Radio's `radioParent`, and the Indicator as a part followed by
the segment prehydration script with `PrehydrationScript`. Its
tests are the neutral suite in `tests/ui/src/segment-group/`; rendering, form reset,
hydration and the development warnings are also in `test/segment-group.test.tsx`
(`--project react-next`).
`media-player` is not upstream either (`docs/design/log/media-player.md`): `MediaPlayer`, 22 parts,
rendered from dom's `mediaPlayerPrimitive` (BN-537), the Root's capability rendering the status
region last and calling `api.sync()` after each commit and snapshot. `Seek` and `Volume` are
`SliderRoot` with the media bound to its value,
`SeekThumb` and `VolumeThumb` are `SliderThumb` with the value text, and `SeekControl`,
`SeekTrack`, `SeekIndicator`, `VolumeControl`, `VolumeTrack` and `VolumeIndicator` are Slider's
parts under new names. Its tests are the neutral suite in
`tests/ui/src/media-player/`.
`mention-input` is not upstream either (`docs/design/log/mention-input.md`): `MentionInput`, 14
parts, rendered from dom's `mentionInputPrimitive` (BN-513): `popupParts(mentionInputPrimitive,
...)` with `comboboxRootCapability(mentionInputKind)`, the status region rendered after the
Root's children; the Input is `usePart('input')`, a `textarea` (or `render={<input />}`); the
Positioner is Combobox's with `align="start"`; the other parts are Combobox's, given the Root's
state. Its tests are the neutral suite in
`tests/ui/src/mention-input/`.

`token-field` is Hamur's own: `TokenField`, the parts of `MentionInput` rendered from dom's
`tokenFieldPrimitive` with `comboboxRootCapability(tokenFieldKind, 'textarea')`, the polite and
assertive status regions after the Root's children. The Input is an editing host whose content is
rendered once from the first value (`getTokenFieldHTML`) and written by the controller after that,
and the form's control is a hidden `<textarea>`.

`transfer-list` is not upstream either (`docs/design/log/transfer-list.md`): `TransferList`
(`Root`, `Source`, `Target`, `Label`, `Filter`, `List`, `Item`, `ItemText`, `ItemIndicator`,
`Empty`, `Action`). The Root holds dom's `TransferListController`, is the Field's control, renders
the hidden inputs and the status region, and gives its children reset Field, Labelable and
Fieldset contexts; each List is this package's `Listbox.Root` controlled by its side's selection,
each Item its `Listbox.Item`, the Filter its `Input`, and an Action uses `useButton`. Its tests are
the neutral suite in `tests/ui/src/transfer-list/`; rendering, hydration and the
warnings are also in `test/transfer-list.test.tsx` (`--project react-next`).

`masked-input` is not upstream either (`docs/design/log/masked-input.md`): `MaskedInput`
(`Root`, `Input`, `Guide`, and `format` / `conform` on the namespace, also exported as
`formatMaskedInput` and `conformMaskedInput`). It renders dom's `maskedInputPrimitive`
(BN-506) with `formControl`: the Root renders the hidden input part as its last child (Field's
`validation.inputRef` and `inputRef`), adds a `LabelableProvider` outside a Field and passes
`hasValueChangeHandler`, and renders again on every change it reports (so a change made while its
parts wait for a render scheduled elsewhere still reaches the controller in the same commit); the
Input registers its `id` with the labelable scope and renders the model's text as `defaultValue`
once, and the controller writes every later text. Its tests are the neutral suite in
`tests/ui/src/masked-input/`; rendering, hydration and the warnings are also in
`test/masked-input.test.tsx` (`--project react-next`).

`currency-input` is not upstream either (`docs/design/log/currency-input.md`): `CurrencyInput`
(`Root`, `Input`, `Symbol`, and `format` / `parse` / `getFractionDigits` on the namespace, also
exported as `formatCurrencyInput`, `parseCurrencyInput` and `getCurrencyFractionDigits`). It
renders dom's `currencyInputPrimitive` (BN-506) as MaskedInput renders its primitive, the hidden
input `type="number"` and the Field's value `string | null`; the Input renders the model's text as
`defaultValue` once with `suppressHydrationWarning`; the Symbol renders only with
`currencyPlacement="outside"`.
Its tests are `test/currency-input.test.tsx` (`--project react-next`).

`textarea-autosize` is not upstream either (`docs/design/log/textarea-autosize.md`):
`TextareaAutosize`, one part: `createParts(textareaAutosizePrimitive, ..., formControl).Root`
(BN-507), with the author's style object passed as `authorStyle`. The primitive writes `rows`
from the first text, binds dom's `TextareaAutosizeController` and gives `actionsRef` the
controller's `updateHeight()`. Its tests are the neutral suite in
`tests/ui/src/textarea-autosize/`.

`week-calendar` and `week-picker` are not upstream either (`docs/design/log/week-picker.md`,
decision 71). Both are rendered from dom primitives (BN-500, `docs/design/log/as-built/500-core.md`):
`WeekCalendar.Root` is `createParts(weekCalendarPrimitive, ...)` in
`src/internals/week-calendar/weekCalendar.tsx`, which runs `WeekCalendarFieldLink`, renders the
status region inside its element and the hidden `input type="date"` after it; every other part is
`usePart` over the instance of `WeekCalendarContext`, `GridHeader`, `GridBody` and `GridRow` too
(keyed slots, BN-634). The namespace also carries
core's week helpers (`WeekCalendar.getWeekOfDate`, …). `WeekPicker.Root`
(`src/internals/week-picker/weekPicker.tsx`) is a `PopoverRoot` around `weekPickerPrimitive`'s Root,
which renders the hidden input and registers the Trigger with the Field (the label has no `for`
and the Trigger is named by `aria-labelledby` the label and itself); the Trigger, Popup, Close and
Calendar wrap the Popover's parts and `WeekCalendar.Root` with dom's helpers, the Value is
`usePart`. Both roots restore `defaultValue` on the form's reset. Their tests are the neutral
suites in `tests/ui/src/week-calendar/` and `tests/ui/src/week-picker/`.

`sortable-list` is not upstream either (`docs/design/log/sortable-list.md`, decision 72):
`SortableList` (`Root`, `List`, `Item`, `Handle`, `MoveButton`) as the parts of dom's
`sortableListPrimitive` (BN-518). The Root's capability is the Field's control
(`SortableListFieldLink`), renders the instructions, the status region and the hidden inputs after
its children and calls `afterRender()` after every commit; the List renders a function child over
the value; an Item gives its value and `disabled` to its Handle and MoveButtons through a context.
Its tests are the neutral suite in `tests/ui/src/sortable-list/`.

`json-tree-view` is not upstream either (`docs/design/log/json-tree-view.md`, decision 73):
`JsonTreeView` (`Root`, `Item`, `ItemContent`, `ItemToggle`, `Key`, `Value`, `Count`, `Group`),
a data layer over Tree. The parts render dom's `jsonTreeViewPrimitive` through the generic
renderer (BN-519): the Root renders its root part, status region and hidden type descriptions, and
calls its function child for each top-level node that shows; each Group (Tree's group on the JSON
instance) calls it for its node's members; with `virtualized` a Virtualizer that scrolls the
nearest scrollable ancestor (the Root the app sizes) calls it for each visible row. Key and Value
render their node's text with the query's matches in a `mark`, Count its count.
`ItemContent` and `ItemToggle` are Tree's parts. The Root renders Tree's Empty itself, with
`labels.noMatches`, when a query matches nothing. `formatJsonTreeViewPath`,
`getJsonTreeViewContainerIds` and `getJsonTreeViewCopyText` are exported with the parts.

`infinite-scroll` is not upstream either (`docs/design/log/infinite-scroll.md`, decision 75):
`InfiniteScroll` (`Root`, `Feed`, `Article`, `Sentinel`, `Trigger`, `Loading`, `Error`, `End`) as
the parts of dom's `infiniteScrollPrimitive` (BN-517): the Root's capability renders the status
region after its children and calls `afterRender()` after every commit; a Sentinel gives its side
to the Trigger, Loading, Error and End inside it through a context. Its tests are the neutral suite
in `tests/ui/src/infinite-scroll/`.

`overflow-list` is not upstream either (`docs/design/log/overflow-list.md`, decision 76):
`OverflowList` (`Root`, `Item`, `Indicator`, `HiddenItems`) is the generic renderer's parts of
dom's `overflowListPrimitive` (BN-535). The Root's capability calls `afterRender()` in every commit
and, with `renderBeforeHydration`, renders the prehydration script through `PrehydrationScript`;
`HiddenItems` reads the hidden Items from the instance. Its tests are the neutral suite in `tests/ui/src/overflow-list/`.

`visually-hidden` is not upstream either (`docs/design/log/visually-hidden.md`, decision 77):
`VisuallyHidden`, one part, a `span` that spreads core's `getVisuallyHiddenProps()` through
`useRenderElement`, so the app's `style` merges over the hidden style key by key. The entry also
re-exports core's `visuallyHiddenStyle` and `visuallyHiddenCssText`. Its tests are the neutral suite
in `tests/ui/src/visually-hidden/`.

`skip-nav-link` is not upstream either (`docs/design/log/skip-nav-link.md`, decision 78):
`SkipNavLink`, one part, an `a` through `useRenderElement`. It keeps `focused` (focus and blur, and
the active element at mount for a focus taken before hydration) and `pressed` (from `pointerdown`
to dom's `trackSkipNavLinkPress` release) in state; `revealed` is either. Its props are core's
`getSkipNavLinkProps`, its handlers, the app's props, then the `href` again, so the app's handlers
run first and the app's `href` does not apply. A click that core's `isSkipNavLinkActivation` accepts
goes to dom's `activateSkipNavTarget`, and is prevented when that returns `true`. Its tests are the
neutral suite in `tests/ui/src/skip-nav-link/`.

`live-announcer` is not upstream either (`docs/design/log/live-announcer.md`, decision 79):
`LiveAnnouncer`, one part, a `div` through `useRenderElement` with core's `getLiveAnnouncerProps`
under the app's props and the two regions (`getLiveRegionProps`) as its only children, so the app's
children are not rendered. A layout effect registers the three elements with dom's
`registerLiveAnnouncer` at mount and calls the cleanup at unmount. The entry re-exports dom's
`announce` and core's `AnnounceOptions` and `LiveAnnouncerPoliteness`. Its tests are the neutral
suite in `tests/ui/src/live-announcer/`.

`hotkeys` is not upstream either (`docs/design/log/hotkeys.md`, decision 85): no part and no hook.
The entry re-exports dom's `registerHotkey`, `matchesHotkey` and `getHotkeyKeys`, core's
`isValidHotkey` and the types `RegisterHotkeyOptions`, `HotkeyCallback` and
`HotkeyPlatformOptions`; an app registers in its own `useEffect` and returns the cleanup. Its tests
are the neutral suite in `tests/ui/src/hotkeys/`.

`presence` is not upstream either (`docs/design/log/presence.md`, decision 86): `Presence`, one
part on dom's `presencePrimitive`, rendered with the generic renderer's `usePrimitive` and
`usePart` (`src/presence/Presence.tsx`). It passes `renderer` with `ReactDOM.flushSync` and
`hydrating`, a `useSyncExternalStore` that is true only while the part hydrates. The entry exports
`Presence`, its `Props` and `State` types and core's `PresenceTransitionStatus`. Its tests are the
neutral suite in `tests/ui/src/presence/`.

`popconfirm` is not upstream either (`docs/design/log/popconfirm.md`, decision 87): `Popconfirm`,
the ten parts of dom's `popconfirmPrimitive` through the popup renderer's `popupParts`
(`src/popconfirm/`), laid out as Popover's, with `createHandle` and `Handle`, each part's `Props` and
`State` types, `PopconfirmConfirmDetails`, `PopconfirmChangeEventDetails` and the parts' data
attribute and CSS variable modules. The Trigger drops `openOnHover`, `delay` and `closeDelay` before
`popupParts`' Trigger, so React does not write Popover's hover props to the element. Its tests are
the neutral suite in `tests/ui/src/popconfirm/`.

`truncated-text` is not upstream: `TruncatedText` (Root, Text, Portal, Positioner, Popup, Arrow), the
popup renderer's parts over dom's `truncatedTextPrimitive` (`src/truncated-text/`). The Text passes
its string child as `text` and the nearest `Tooltip.Provider`, and renders the two runs of
`truncate="middle"`; a Popup without children shows the whole string.

`spotlight` is not upstream either (`docs/design/log/spotlight.md`, decision 88, BN-541):
`Spotlight`, eighteen parts in `src/spotlight/`. Root, Trigger, Portal, Backdrop, Viewport, Title,
Description and Close are dom's `spotlightPrimitive` through `popupParts`; Popup is its Popup with
the children wrapped in a Root of `spotlightCommandPrimitive` (with
`comboboxRootCapability(autocompleteKind)`) whose options are dom's
`createSpotlightCommandOptions`; Input, List, Group, GroupLabel, Collection, Item, Separator and
Empty are the Combobox parts typed for Spotlight, all but Separator wrapped so that one outside the
Popup throws Spotlight's error (`popup/spotlightCommandPart.tsx`, BN-610); Status renders its
children only while `settled`. The entry has `createHandle` and `Handle`, each part's `Props` and `State` types,
`SpotlightChangeEventDetails` and the data attribute and CSS variable modules. Its tests are the
neutral suite in `tests/ui/src/spotlight/`.

`virtualizer` is not in upstream's release either (mui/base-ui#5466):
`Virtualizer`, one component, the root of dom's `virtualizerPrimitive` (BN-517) with the host's
collection and the direction as internal options; its capability draws the rows, groups, trailing
content and the table layout's padding rows (around the Root's `<tbody>`) from
`getVirtualizerPartView`, and calls `afterRender()` after every commit. Listbox, Combobox, Autocomplete,
Select, Tree, Tree Select, Cascader (per column), Grid List and DataTable are its hosts: their Items
read their index from the Virtualizer, `isItemDisabled` is added to Combobox, Autocomplete and
Select, and `virtualized`, `items`, `onItemHighlighted` and an explicit `index` work as before. Its
tests are `tests/ui/src/virtualizer/`.

`qr-code` is not upstream either (`docs/design/log/qr-code.md`): `QrCode` (`Root`, `Frame`,
`Pattern`, `Overlay`, `DownloadTrigger`) on core's `qr-code` and dom's `qr-code`, the
DownloadTrigger on `useButton`; the index re-exports `encodeQrCode`, `qrCodeToSVG`,
`qrCodeToDataURL` and `qrCodeToBlob`. Its tests are the neutral suite in
`tests/ui/src/qr-code/`.
`floating-panel` is not upstream either (`docs/design/log/floating-panel.md`): `FloatingPanel`
(`Root`, `Trigger`, `Portal`, `Popup`, `Title`, `Description`, `DragHandle`, `ResizeHandle`,
`Maximize`, `Minimize`, `Body`, `Close`) is the popup parts of dom's `floatingPanelPrimitive`
(BN-531), never modal and never dismissed by a press outside; the toggles pass the text of their
children for the first render. Its tests are the neutral suite in
`tests/ui/src/floating-panel/`.
`inline-completion` (not upstream; spec: the suites of `packages/ui-dom/test`) is `createParts` over
dom's `inlineCompletionPrimitive` and `inlineCompletionInputPrimitive` with `formControl`
(`src/inline-completion/`); the Root renders the status region last and gives its instance to a
`PromptInput.Input` inside it (`src/internals/completion-root.tsx`). Nothing else here differs from upstream's exports.
`src/color-swatch-picker/`. `carousel` is not upstream either (`docs/design/log/carousel.md`):
`Carousel` (`Root`, `Viewport`, `Slide`, `Previous`, `Next`, `AutoplayControl`, `TabList`, `Tab`,
`Value`) is the generic renderer's parts of dom's `carouselPrimitive` (BN-534); its tests are the neutral
suite in `tests/ui/src/carousel/`. `splitter` is not upstream either
(`docs/design/log/splitter.md`): `Splitter` (`Root`, `Panel`, `Separator`) is the generic
renderer's parts of dom's `splitterPrimitive` (BN-531), the Root passing the fallback share of the
Panels among its children and `flushSync` for a drag; its tests are the neutral suite in
`tests/ui/src/splitter/`. `breadcrumb` is not upstream either
(`docs/design/log/breadcrumb.md`): `Breadcrumb` (`Root`, `List`, `Item`, `Link`, `Page`,
`Separator`, `Ellipsis`, `Collection`) renders dom's `breadcrumbPrimitive` (BN-529); the
Separator's and the Ellipsis's default text and the Collection's entries (a function child, no
element) are the renderer's, from dom's `BREADCRUMB_SEPARATOR_TEXT`, `BREADCRUMB_ELLIPSIS_TEXT` and
`getBreadcrumbCollectionEntries`; its tests are the neutral suite in
`tests/ui/src/breadcrumb/`. `password-input` is not
upstream either (`docs/design/log/password-input.md`): `PasswordInput` (`Root`, `Input`, `Toggle`,
`Indicator`) renders dom's `passwordInputPrimitive` (BN-505): the Root passes the Field's
`disabled` as `fieldDisabled`, and the Input is `createParts(passwordInputInputPrimitive, ...,
formControl)` given the Root's instance; its tests are the neutral suite in
`tests/ui/src/password-input/`. `search-field` is not upstream either
(`docs/design/log/search-field.md`): `SearchField` (`Root`, `Input`, `Clear`, `Icon`) renders dom's
`searchFieldPrimitive` (BN-505): the Root passes `fieldDisabled` and `renderer={{ flushSync }}`,
and the Input is `createParts(searchFieldInputPrimitive, ..., formControl)` given the Root's
instance, a controlled input with a no-op `onChange`; its tests are the neutral suite in
`tests/ui/src/search-field/`.
`image-cropper` is not upstream either (`docs/design/log/image-cropper.md`): `ImageCropper`
(`Root`, `Viewport`, `Image`, `Area`, `Handle`, `Grid`, `Status`) as the parts of dom's
`imageCropperPrimitive` (BN-516), the Root registering with `Field` through `ImageCropperFieldLink`,
the Area, the Handles and the Grid rendered once the image and the Viewport are measured;
its tests are the neutral suite in `tests/ui/src/image-cropper/`. `composite` is
not upstream either: upstream has the engine only as an internal (`docs/design/log/composite.md`).
`Composite` (`Root`, `Item`) is the generic renderer's parts of dom's `compositePrimitive`
(BN-526), the Root's capability writing the direction and each Item a keyed part with its `useId`
key and its render-order guess; its tests are the neutral suite in
`tests/ui/src/composite/`. `tour` is not upstream either
(`docs/design/log/tour.md`): `Tour` (`Root`, `Trigger`, `Portal`, `Backdrop`, `Spotlight`,
`Positioner`, `Popup`, `Arrow`, `Title`, `Description`, `Progress`, `Previous`, `Next`, `Skip`,
`Close`, `createHandle`, `Handle`) is the popup renderer's parts of dom's `tourPrimitive` (BN-536,
`popupParts`), the Root's capability re-rendering on a step, `open` or `mounted` change so the
runtime's `commit` runs after it, and a function child wrapped in a component that selects the
step; its tests are the neutral suite in `tests/ui/src/tour/`. `month-calendar`,
`month-range-calendar`, `year-calendar` and `year-range-calendar` are not upstream either
(`docs/design/log/month-year-picker.md`): their Roots are
`createCalendarRoot(primitive)` over dom's `monthCalendarPrimitive`,
`monthRangeCalendarPrimitive` (BN-498), `yearCalendarPrimitive` and `yearRangeCalendarPrimitive`
(BN-499), and their parts are Calendar's `PrevButton`, `NextButton`, `Heading`,
`ViewTrigger`, `MonthGrid`, `YearGrid`, `GridBody`, `GridRow`, `Cell`, `Month` and `Year` (the
year namespaces without `ViewTrigger`, `MonthGrid` and `Month`), on core's calendar unit model and
dom's `CalendarController`. `Calendar` and `RangeCalendar` gain the same five parts and `view`,
`defaultView`, `onViewChange`, `views`, `columns` and `yearsPerPage`, and `Calendar` gains
`getMonthOptions` and `getYearOptions`. Their tests are the neutral suites in
`tests/ui/src/month-calendar/`, `src/month-range-calendar/`, `src/year-calendar/`,
`src/year-range-calendar/` and `src/calendar-views/`. `calendar` and `range-calendar` are the
generic renderer's parts of dom's `calendarPrimitive` and `rangeCalendarPrimitive` (BN-497), one
shared calendar layer: each Root is `createCalendarRoot(primitive)`
(`src/internals/calendar/calendar.tsx`, the Field link, the hidden inputs and the status after the
Root), every part is `usePart` over the instance the Root provides (`CalendarContext`), and
`GridHeader`, `GridBody` and `GridRow` are keyed slots of it (a `useId()` key; a plain element
outside a Root, `createCalendarSection`, BN-634). `CalendarContext` and `WeekCalendarContext`
live alone in `calendarContexts.ts`, so a section reads both without bundling the other Root's
primitive (BN-744);
`CalendarRootImpl` maps a picker's mode and unit to its Root. `date-field`, `date-time-field`,
`time-field`, `month-field` and `year-field` are the generic renderer's parts of dom's
`dateFieldPrimitive`, `dateTimeFieldPrimitive`, `timeFieldPrimitive`, `monthFieldPrimitive` and
`yearFieldPrimitive` (BN-494 to BN-496), one shared segment layer: each Root is
`createSegmentFieldRoot(primitive)` (`src/internals/segment-field/segmentField.tsx`, the Field
link, the value text and the hidden input after the Root), and DateField's `Input`, `Segment` and
`Clear` are the five fields' parts (and those of `duration-field`, not upstream, the same
`createSegmentFieldRoot` over dom's `durationFieldPrimitive`), on dom's `DateFieldController` (which resets the month and year
kinds with their form). `DateFieldRootImpl` maps a picker's kind to its Root. `date-picker` and `date-range-picker` are the generic renderer's parts of dom's
`datePickerPrimitive` and `dateRangePickerPrimitive` (BN-501), one shared picker layer: each Root
is `createPickerRoot(primitive)` (`src/internals/picker/picker.tsx`, a `PopoverRoot` around the
instance, with the Field link), and the parts read the instance from `PickerContext`.
`month-picker`, `month-range-picker`, `year-picker` and `year-range-picker` are
`createPickerRoot` over the `month` and `year` kinds (BN-502, BN-503) over DatePicker's and
DateRangePicker's parts, their `Calendar` part the month or year calendar and their `Control` or
`Input`s the field of that kind, on core's `datePicker` unit helpers; `DatePicker` and
`DateRangePicker` gain `view`, `defaultView`, `onViewChange`, `views`, `columns` and
`yearsPerPage`, the view held by the Root and returned to `defaultView` after the popup closes.
Their tests are the neutral suites in `src/month-field/`, `src/year-field/`, `src/month-picker/`,
`src/month-range-picker/`, `src/year-picker/`, `src/year-range-picker/` and
`src/date-picker-views/`. `time-picker` and `time-range-picker` are `createPickerRoot` over the
`time` kind with DatePicker's and DateRangePicker's parts but `Calendar`, their `Control` or
`Input`s a TimeField, and their own `List`, `Columns`, `Column`, `ColumnLabel` and `Option` on
dom's `timePickerPrimitive` (`src/time-picker/`); their tests are the neutral suites in
`src/time-picker/` and `src/time-range-picker/`. `sidebar` (not upstream; spec: the decision of the sidebar research note) is `createParts` over dom's `sidebarPrimitive`,
`sidebarGroupPrimitive` and `sidebarMenuItemPrimitive` (`src/sidebar/`); the Root's capability
adds the local-storage prehydration script as its last child; its tests are the neutral suite in
`src/sidebar/`. `lightbox` (not upstream; spec: the decision of the lightbox research note) is
`popupParts` over dom's `lightboxPrimitive` (`src/lightbox/`); the Viewport calls its function
child `(item, index)` once per index it keeps rendered; its tests are the neutral suite in
`src/lightbox/`. `calendar-heatmap` (not upstream; spec: the decision of the calendar heatmap research
note) is `createParts` over dom's `calendarHeatmapPrimitive` (`src/calendar-heatmap/`); the Grid
calls its function child with the layout and ActiveDay with the day it shows; its tests are the
neutral suite in `src/calendar-heatmap/`. `prompt-input` (not upstream; spec: the decision of the
prompt input research note) is `createParts` over dom's `promptInputPrimitive`, with the Input over
`promptInputInputPrimitive` and `formControl` (`src/prompt-input/`); the Root renders the status
region as its last child and the Input the key description after the textarea; its tests are the
neutral suite in `src/prompt-input/`. `image-compare` (not upstream; spec: the decision of the
image compare research note) is `createParts` over dom's `imageComparePrimitive`
(`src/image-compare/`); the Root passes the text direction and the Handle renders its
`<input type="range">` after its children; its tests are the neutral suite in
`src/image-compare/`. `phone-input` (not upstream; spec: the decision of the phone input
research note) is `anchoredPopupParts` over dom's `phoneInputPrimitive` with a group element of its
own (`src/phone-input/`); the picker's parts are the Combobox's; its tests are the neutral suite in
`src/phone-input/`. `payment-card` (not upstream; spec: the neutral suite in `tests/ui/src/payment-card/`) is
`createParts` over dom's `paymentCardPrimitive` (Root, Brand) and, for the Number, Expiry and Cvc,
`paymentCardNumberPrimitive`, `paymentCardExpiryPrimitive` and `paymentCardCvcPrimitive`, each
its Field's control (`src/payment-card/`).
`voice-recorder` (not upstream; spec: the neutral suite in `tests/ui/src/voice-recorder/`) is
`createParts` over dom's `voiceRecorderPrimitive`; the Time's texts and the Waveform's bars are
rendered by the adapter (`src/voice-recorder/`). `bottom-navigation` (not upstream; spec: the neutral suite in
`tests/ui/src/bottom-navigation/`) is `createParts` over dom's `bottomNavigationPrimitive` (Root, List) and
`bottomNavigationItemPrimitive` (Item, Link, Icon, Label, Badge: each Item its own instance)
(`src/bottom-navigation/`). `alphabet-index` (not upstream; spec: the neutral suite in
`tests/ui/src/alphabet-index/`) is `createParts` over dom's `alphabetIndexPrimitive`, with the Bubble's
letter as its default content (`src/alphabet-index/`). `header` (not upstream) is `createParts` over dom's `headerPrimitive` (Root) and
`headerRowPrimitive` (Row: each its own instance) (`src/header/`). `citation` (not upstream; spec: the neutral suite in `tests/ui/src/citation/`) is
`anchoredPopupParts` over dom's `citationPrimitive` (`src/citation/`): a Trigger is a button, or a
`span` while none of its sources is known, and a BackLink reads the source of its ListItem.
`log` (not upstream) is `createParts` over
dom's `logPrimitive` (`src/log/`): the Viewport renders the prehydration script after itself with
`renderBeforeHydration`, each Item has a key of its own, JumpToEnd without children renders `logJumpLabel`,
and the Status takes no children, since the primitive writes them. `wheel-picker` (not upstream) is
`createParts` over dom's `wheelPickerPrimitive` (Root, ColumnLabel, Indicator) and
`wheelPickerColumnPrimitive` (Column, Item, each Column its own instance) (`src/wheel-picker/`); the
Column's children are a function of each of `items`, and it renders its prehydration script and
hidden input after itself. `link-card` (not upstream) is
`createParts` over dom's `linkCardPrimitive` (Root, Link) (`src/link-card/`); the Root's handlers for a press run after
the React handlers inside it. `loading-overlay` (not upstream) is `createParts` over dom's `loadingOverlayPrimitive`
(Root, Content, Overlay), the status region after the Root's children (`src/loading-overlay/`).
`drill-down-menu` (not upstream) is `createParts` over dom's
`drillDownMenuPrimitive` (Root, Viewport) and `drillDownMenuLevelPrimitive` (Level and its parts:
each Level its own instance, given the Root's) (`src/drill-down-menu/`). `list-detail` (not
upstream) is `createParts` over dom's `listDetailPrimitive` (Root, List, Item, Detail, Title, Back, Empty)
(`src/list-detail/`). `search-highlight` (not
upstream) is `createParts` over dom's `searchHighlightPrimitive` (`src/search-highlight/`), with Search rendering
`SearchField.Root` over the query and hiding the Field, Form and Fieldset around it. `availability-grid`
(not upstream) is `createParts` over dom's `availabilityGridPrimitive` (`src/availability-grid/`): each header renders
its button, the Grid's children may be a function of the days and rows, and the Root ends with the hidden input and
the status region.
Nothing else here differs from upstream's exports.

## Color Mode

Color Mode is the light, dark or system choice of the document. It is state, not a component: a store
the app creates once, a script for `<head>` and, for a server, two helpers. The choice is written on
`<html>` (`data-color-mode`, `data-color-mode-preference`, `darkClass`, `style.colorScheme`).

```ts
// color-mode.ts
import { createColorMode } from '@hamur/ui-react/color-mode'

export const colorMode = createColorMode()
```

`getColorModePrehydrationScript(colorMode.options)` is the text of a classic `<script>` for
`<head>`, which the app writes with its CSP nonce, after any `theme-color` meta; the app also writes
`<meta name="color-scheme" content="light dark">` once. With `storage: 'cookie'` a server reads the
choice with `readColorModeCookie` and writes it with `getColorModeRootAttributes`, which returns HTML
attributes: `class`, and `style` as a string. JSX takes `className` and a style object, so map them
instead of spreading the result:

```tsx
const root = getColorModeRootAttributes(serverPreference, colorMode.options)
const rootMode = root['data-color-mode']

<html
  data-color-mode={rootMode}
  data-color-mode-preference={root['data-color-mode-preference']}
  className={root.class}
  style={rootMode && { colorScheme: rootMode }}
  suppressHydrationWarning
>
```

`suppressHydrationWarning` covers what the head script changed on `<html>` before React hydrates.

```tsx
const { preference, mode, systemMode, forced, setPreference } = useColorMode(colorMode, {
  serverPreference,
})
```

`serverPreference` is the choice the server read; pass the same value on the server and for the first
client render, which both show it before the store's state.

The control is one of the library's own parts: a Menu with a `RadioGroup` (`closeOnClick` on each
item), a SegmentGroup, or a Toggle for two states (`pressed` while `mode` is `'dark'`, with a label
that does not change).

## Generic renderer

`src/internals/primitive.tsx` renders any primitive of `@hamur/ui-core` (M13, 02 · Generic
renderers): `createParts(primitive, tags)` gives `Root` and one part per tagged slot,
`usePrimitive(primitive, options)` makes a root's instance and `usePart(instance, slot, props,
tag)` renders a part written by hand. A part takes `render` (an element, or `(props, state) =>
element`), `className` and `style` as functions of the slot's state, and a keyed slot's `key` as
`partKey`, since React keeps `key` for itself. A user's handler for a slot's event gets React's
event, with `preventBaseUIHandler()`, before the slot's own handlers; ids and the references to
them are in the server's HTML. An author's prop or a `render` element's attribute wins over the
slot's attribute of that name (an id list such as `aria-describedby` joins both), the rule of the
five renderers; a `render` element's props win over the part's, its handler first. A pressable part
whose state is `disabled` calls none of the author's `onClick`, `onKeyDown`, `onKeyUp`,
`onMouseDown` and `onPointerDown`, as today's components do. A part that subscribed while its
instance slept renders again on the wake only when its result changed (core's `samePart`), and a
nested Portal waits for its parent portal's node before it mounts there, so its subtree is never
mounted twice.
`createParts(primitive, tags, formControl)` adds the `fieldControl` and `hiddenInput`
capabilities (`src/internals/primitive-form.tsx`): the root reads its Field, Form and labelable
contexts and its value, writes the Field's state and ids into the instance, and renders the hidden
inputs after its part; the rest (focus ownership, the field and labelable registrations, the label
lookup, the `fieldLabel` and `fieldDescription` ids) is dom's `FieldControlLink`, given one commit
from the root's layout effect (BN-443). Hooks per part, counted as React runs them, are in
`docs/design/log/break-from-upstream.md` (React hooks per part). Switch is the
first component on it (BN-440): `src/switch` is the parts and their types, and
`test/switch-field.test.tsx` its Field tests. `src/internals/primitive-popup.tsx` is the `popup`
capability (BN-442): `popupParts(primitive, tags, name)` gives a popup primitive's parts, the Root
with its floating tree, handle and payload children, the Trigger that finds its root through a
handle, the Portal into its container with the outside focus guards and the Popup's
component-tree handlers. A popup whose tags have a `positioner` goes through `anchoredPopupParts`
of `src/internals/primitive-popup-anchored.tsx`, which adds the Positioner's floating node and the
Viewport's keyed content, so a Dialog's bundle carries neither (BN-584). Popover is the first
on it: `src/popover` is the parts and their types, and `test/popover.test.tsx` its id reference
and asleep tests. Select is `popupParts(selectPrimitive, selectTags, 'Select', selectRoot)`
(BN-489): the fourth argument is a root capability (the Field link, the hidden inputs, the
labelable id), and a popup capability's `portalOptional` lets its Positioner render without a
Portal. A root capability's `deferred` names options the Root writes in its layout effect, after
its parts' ref callbacks, as upstream syncs them (Select's `id`, `modal`, `disabled`). `Select.Icon`
is a `usePart` over the `icon` slot with dom's `selectIconGlyph` as its children unless it has its
own, and `test/select.test.tsx` checks the glyph in the server markup. NavigationMenu renders dom's
`navigationMenuPrimitive` (BN-493): its Root is `popupParts(...).Root` with the root slot and the
floating tree node inside, and its other parts are the folder's own `usePart` calls (the Portal is
`usePortalPart`), so the renderer gained no lines; the Content portals itself into the runtime's
`viewportTarget()`, and `test/navigation-menu-positioner.test.tsx` reads the positioner's `shift`.
Combobox and Autocomplete are `popupParts(comboboxPrimitive, ...)` and
`popupParts(autocompletePrimitive, ...)` with `comboboxRootCapability` (BN-490): the root's commit
calls the runtime's `commit()`, with its `deferredVersion()` among the capability's deps, so the
effects a render's write needs run there, as upstream's layout effects. A part given `bindFirst`
binds before the author's refs run (the Trigger: a ref that presses it on the first commit finds its
listeners); every other part keeps the refs first. MentionInput runs on `mentionInputPrimitive`,
the Combobox runtime with `mentionInputKind` (BN-513). Separator is `createParts(separatorPrimitive, separatorTags).Root` (BN-465), and
`test/separator.test.tsx` the idioms it kept. Button is `createParts(buttonPrimitive, buttonTags).Root` (BN-466), and
`test/button.test.tsx` the idioms it kept; a part rendered as its default `button` tag gets
`type="button"` unless the author gives one. Input is `createParts(inputPrimitive, inputTags,
formControl).Root` (BN-467), and `test/input.test.tsx` the idioms it kept: `formControl` gives a
native control the Field's `validation.inputRef`, and runs `FieldControlLink`'s `changed` from
React's `onChange` and its `keydown` from `onKeyDown`, each after the author's handler; `usePart`
renders the `value` attribute as `defaultValue` while the primitive's controlled `value` is unset.
`Field.Control` is Input since BN-475. Toggle is `createParts(togglePrimitive,
toggleTags, toggleParent).Root` (BN-468), and `test/toggle.test.tsx` the idioms it kept:
`src/toggle/toggleParent.ts` is its capability, which reads the ToggleGroup and composite root
contexts into `setParent` and, inside a group, registers the part with the composite list.
DirectionProvider and CSPProvider are `createProvider(<primitive>)` (BN-472), the root
`createParts` makes without its part code, so their entries carry no `usePart` or `bindPart`: a
root with no slot calls no `useId` and renders its children as its one child, so the ids below it
are unchanged. `useDirection`, `useDirectionContext` (Scheduler's) and `useCSPContext` stay in
`src/internals/` and read the nearest instance with `useSelect`, a never-written instance without
one; `test/direction-provider.test.tsx` holds the idioms both kept.

Checkbox is `createParts(checkboxPrimitive, checkboxTags, checkboxControl)` (BN-473), whose
capability writes the enclosing CheckboxGroup's instance and Field.Item's `disabled` into
`setParent` before `formControl`; CheckboxGroup is `createParts(checkboxGroupPrimitive,
checkboxGroupTags, groupField).Root`, whose capability gives dom's `CheckboxGroupFieldLink` the
Field, Form and labelable contexts. `test/checkbox.test.tsx` is the idioms they kept.
Field, Fieldset and Form are `createParts` over `fieldPrimitive` (dom), `fieldsetPrimitive` and
`formPrimitive` (core) (BN-475): each root's capability provides today's Field, Fieldset or Form
context from `api.context`; Field.Root passes the Form context, the Fieldset's `disabled` and its
labelable scope as options, and its Label, Description, Error and Item are `usePart` with the
scope, a `key` and the generated id; Form's capability wraps `onSubmit` into `api.submit`.
`test/field.test.tsx` is the idioms they kept.

OTPField's Root is `createParts(otpFieldPrimitive, { root: 'div' }, otpFieldControl).Root`
(BN-478) behind a wrapper that passes `renderer: { direction, id, labelledBy }`; `otpFieldControl`
is `formControl` with the children in a `CompositeList`, and each Input is the `slot` part keyed
by its `useCompositeListItem` index. `test/otp-field.test.tsx` holds the idioms it kept.

Radio is `createParts(radioPrimitive, radioTags, radioParent)` (BN-474), Root and Indicator, and
`test/radio.test.tsx` the idioms it kept: `src/radio/root/radioParent.ts` is its capability, which
reads the RadioGroup, Field, Field.Item and composite root contexts into `setParent`, then runs
`formControl`, and inside a group registers the root with the composite list (its `tabIndex`, ref,
focus and mouse-move handlers). RadioGroup stays on its own code until BN-450.
The renderer's tests are `test/primitive.test.tsx` and the renderer conformance suite of
`tests/ui/src/primitive/` (`test/primitive-conformance.test.tsx`), on the kernel's
graph.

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

`@hamur/ui-react/primitive` renders it: `createParts(primitive, tags)` makes its parts as
a built-in component's (a popup primitive gets the popup layer's), and `usePart(primitive, slot,
props, tag)` renders a part written by hand, of the Root around it, typed from the primitive.

```tsx
import { createParts, usePart } from '@hamur/ui-react/primitive'

const TrackedPopover = createParts(trackedPopover, popoverTags)
const OpenCount = () => usePart(trackedPopover, 'count', {}, 'span')

<TrackedPopover.Root>
  <TrackedPopover.Trigger>Open</TrackedPopover.Trigger>
  <OpenCount />
  <TrackedPopover.Portal>
    <TrackedPopover.Positioner>
      <TrackedPopover.Popup>Content</TrackedPopover.Popup>
    </TrackedPopover.Positioner>
  </TrackedPopover.Portal>
</TrackedPopover.Root>
```

## Build

`bun run build` writes `dist/`: ESM and `.d.ts`, one file per source module (tsdown, unbundled,
`'use client'` kept per module), and a publishable `package.json` whose `exports` map
`./<component>` to `./<component>/index.js`. `sideEffects` lists the entries that enable
the action props (`clickAction`, `valueChangeAction`). The `@hamur/ui-utils`
modules it imports are bundled into `dist/vendor/utils/` (upstream's published `@base-ui/utils` is behind
this workspace's), which adds `reselect` to its dependencies. `dist/` is what gets
published; `bun pm pack` packs it for `scripts/ui/pack-check.ts`.

## Upstream tests and moved components

`PRIMITIVE_COMPONENTS` in `vitest.config.mts` lists the components moved to a primitive (`switch`
since BN-440, `popover` since BN-442, `separator` since BN-465, `button` since BN-466, `input` since BN-467, `toggle` since BN-468, `progress` and `meter` since BN-470, `collapsible` since BN-471, `direction-provider` and `csp-provider` since BN-472, `checkbox` and `checkbox-group` since BN-473, `radio` since BN-474, `field`, `fieldset` and `form` since BN-475, `slider` since BN-477, `otp-field` since BN-478, `tooltip` and `preview-card` since BN-479, `dialog` and `alert-dialog` since BN-480, `toast` since BN-481). For a listed component, upstream's tests reach `@base-ui/react/<id>` and any
relative import into the component's files through `src/<id>/index.ts`; a test that imports a name
the entry does not export fails, naming the file and the import. `PRIMITIVE_TEST_IMPORTS` records
the imports that keep the component's own file, each a named divergence.
`number-field` is listed since BN-476. `visually-hidden` and `skip-nav-link` are listed since
BN-524, `live-announcer` and `clipboard` since BN-525, `qr-code` since BN-527, and `meter-group` and
`progress-group` since BN-528; their tests are the neutral suites of `tests/ui`.

Since BN-453 the list holds every component (`hotkeys`, `popconfirm` and `presence` were the last),
and the plugin `redirect-to-mirror` maps no file by path any more: an upstream test reaches this
package through a public entry (`PRIMITIVE_COMPONENTS`, and `UTILITY_ENTRIES` for `merge-props`,
`use-render` and `unstable-use-media-query`) or an import `PRIMITIVE_TEST_IMPORTS` records; any
other relative import is upstream's own file (`internals/composite`'s tests run upstream's
composite, the mirror's copy being deleted). The internal files no part used, the popup glue among
them, are deleted (`docs/design/log/as-built/453.md`).

`filter-dropdown` is not a moved component: its two upstream test files run against the mirror's
`src/filter-dropdown/` (BN-601, 28 tests, in `NEXT_COMPONENTS` of `scripts/ui/test-all.ts`). Upstream's
helper `tests/ui-upstream/react/test/filterDropdown.tsx` imports the removed `useMenuFilterPopup`, so
`vitest.config.mts` serves `test/filterDropdown.tsx` in its place; its popup runs dom's
`MenuFilterPopupInteraction`, the one Menu's popup runs. The parts stay: 25 of the 28 tests render them
(`docs/design/log/as-built/618.md`).

## Announcement Banner

`import { AnnouncementBanner } from '@hamur/ui-react/announcement-banner'`: `Root`, `Region`, `Item`, `Close` and `Status`.

```tsx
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

`items` is the queue (`AnnouncementBannerMessage`), `{ value, priority?, announcement?, dismissible? }`; the Root shows the one with the highest priority that is not dismissed. It is a `region`, not the `banner` landmark. `dismissed`, `defaultDismissed`, `storageKey`, `storage`, `finalFocus`, `labels` and `actionsRef` are the Root's too. `readAnnouncementBannerStorage(cookieHeader, key)` reads the dismissed values of `storage="cookie"` on a server. With `storage="local"` the Root renders an inline script as its last child in server HTML, with the nonce of the CSP provider, so a dismissed message is not painted. Each part takes `render` and `className`.

## Sticky

`import { Sticky } from '@hamur/ui-react/sticky'`: one part, a `<div>`; `render` gives another element.
Its spec is the neutral suite in `tests/ui/src/sticky/`.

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

`import { TableOfContents } from '@hamur/ui-react/table-of-contents'`: `Root`, `List`, `Item` and `Link`; the Root takes `value`, `defaultValue`, `onValueChange`, `focusTarget` and `labels`.

```tsx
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

`import { Header } from '@hamur/ui-react/header'`: `Header.Root`, a `<header>`, and `Header.Row`, a
`<div>` with a `scrollPolicy` of `sticky`, `static`, `hide` or `compact`; `render` gives another
element.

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

`import { Repeater } from '@hamur/ui-react/repeater'`: `Repeater.Root`, `.List`, `.Item`, `.Add`,
`.Remove`, `.Handle`, `.MoveButton` and `.Undo`. The List's children are a function of the item and
its row.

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

`import { SearchHighlight } from '@hamur/ui-react/search-highlight'`: `SearchHighlight.Root` around
`.Search` (a Search Field whose value is the query: put its Input, Icon and Clear inside), `.Content`
(the region that is searched), `.Count`, `.Previous` and `.Next`.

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
import { SectionNav } from '@hamur/ui-react/section-nav'
```

```tsx
<SectionNav.Root aria-label="Repository">
  <SectionNav.List>
    <SectionNav.Item>
      <SectionNav.Link href="/code" active>
        Code
      </SectionNav.Link>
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

`import { LoadingOverlay } from '@hamur/ui-react/loading-overlay'`: `LoadingOverlay.Root`, `.Content`
and `.Overlay`, each a `<div>`; `render` gives another element.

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

`import { SaveBar } from '@hamur/ui-react/save-bar'`: `SaveBar.Root`, `.Bar`, `.Status`, `.Save` and
`.Discard`. The Root renders no element; give it the forms to track in `forms`. Render the Status
beside the Bar, never inside it, and give it no content. Position the Bar in your CSS and hide it
with `[data-hidden]`. `actionsRef` gives `save`, `discard`, `check`, `commit` and `isDirty`.

## Reasoning Disclosure

`import { ReasoningDisclosure } from '@hamur/ui-react/reasoning-disclosure'`: `ReasoningDisclosure.Root`, `.Trigger`, `.Time`, `.Panel`, `.Viewport` and `.Status`, over dom's
`reasoningDisclosurePrimitive`. A block for the output of a run, such as the reasoning of an assistant
or a tool call.

The app gives `status` (`running`, `done` or `error`). The block opens while the run goes on and closes
`closeDelay` after it is done, unless the reader has opened, closed or used it. Time says how long the
run has taken (`duration` for a stored message), the Viewport stays at its end while running, and the
Status says once that the run ended; place it outside the Trigger and the Panel, and leave it out
inside a Log.

## Rolling Number

`import { RollingNumber } from '@hamur/ui-react/rolling-number'`: one part, a `<span>`; `render` gives
another element. It takes no children.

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

`import { MessageThread } from '@hamur/ui-react/message-thread'`: a conversation over Log. `Root`,
`Viewport` (name it with `aria-label`), `Content` and `Status` hold it; each message is a `Message`
with an `Author`, a `Time` and a `Body`; `DateSeparator` and `UnreadMarker` sit between messages;
`Branches` with `BranchPrevious`, `BranchCount` and `BranchNext` step through a message's
alternative replies; `JumpToEnd` returns to the end.

`getMessageThreadRows(messages, { getId, getAuthor, getDate, timeZone, unreadId, groupGap })` gives
the rows to render, with their keys. Pass `locale` and `timeZone` to the Root with server rendering.
The Root's `actionsRef` gives `scrollToEnd()`, `scrollToMessage(id, { focus })` and
`scrollToUnread()`. Only a Body is announced; `data-log-ignore` leaves an element out.

## Camera Capture

`import { CameraCapture } from '@hamur/ui-react/camera-capture'`: `CameraCapture.Root`, `.Video`, `.Preview`, `.StartTrigger`, `.CaptureTrigger`,
`.RetakeTrigger`, `.ConfirmTrigger`, `.StopTrigger`, `.DeviceSelect` and `.ErrorMessage`.

```tsx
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

`import { Stories } from '@hamur/ui-react/stories'`: `Stories.Root`, `.Progress`,
`.ProgressSegment`, `.AutoplayControl`, `.MuteButton`, `.Viewport`, `.Item`, `.Previous` and `.Next`.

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

`import { SwipeActions } from '@hamur/ui-react/swipe-actions'`. `openSide`, `defaultOpenSide`,
`onOpenSideChange`, `onOpenSideChangeComplete` and `actionsRef` (`open(side)`, `close()`) are on the Root.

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

`animated-image` is not in upstream: an image that animates, with a control that stops it. `AnimatedImage` (`Root`, `PlayControl`, `Image`, `Still`) is the generic
renderer's parts of dom's `animatedImagePrimitive` (`src/animated-image/`). The Image renders a
`<picture>` with the `<source>` around the `<img>` when it has a `stillSrc`; `className`, `ref` and
`render` stay on the `<img>`. Its tests are the neutral suite in `tests/ui/src/animated-image/`.

## Zoomable View

`import { ZoomableView } from '@hamur/ui-react/zoomable-view'`: `ZoomableView.Root`, `.Viewport`,
`.Content`, `.ZoomIn`, `.ZoomOut`, `.Reset`, `.Pan` (with a `direction`) and `.Value`. For a picture,
`<ZoomableView.Content render={<img src="/map.jpg" alt="Map of the valley" />} />`.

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
