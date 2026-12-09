# svelte

Thin Svelte markup over `@hamur/ui-svelte` in shadcn-svelte's layout
(`<name>/<name>-<part>.svelte` with `index.ts`, installed under `components/ui/<name>/`). Owner:
svelte-engineer. Rules: `docs/design/10-ui.md`.

| Folder    | Exports (shadcn base-vega's)                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button/` | `Button`, `buttonVariants` (from the `<script module>` of `button.svelte`)                                                                                     |
| `dialog/` | `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription` |

Group 1, style only (BN-319): `card/`, `badge/`, `alert/`, `skeleton/`, `table/`, `breadcrumb/`,
`pagination/`, `kbd/`, `spinner/`, `empty/`, `item/`, `button-group/`, `input-group/`,
`aspect-ratio/`, with `separator/`, `input/` and `textarea/` as their dependencies. Each folder has
one file per exported name (`card.svelte`, `card-header.svelte`, …) and an `index.ts` that exports
React's names: `badgeVariants` from the `<script module>` of `badge.svelte`, `buttonGroupVariants`
from `styles/button-group.ts` (`build-registry` writes it into the emitted `index.ts`).

A component imports its part from `@hamur/ui-svelte/<id>`, its classes from
`../../styles/<name>.ts`, `cn` from `../../styles/utils.ts` and sibling components (`../button`);
`build-registry` rewrites those imports for the app. `button.svelte` imports `buttonVariants` in its
`<script module>` and exports it from there, where `build-registry` writes the `cva` definition, as
shadcn-svelte keeps it; the dialog class names, imported by several components, go into
`dialog/index.ts`, as in Vue.

A component destructures only what it uses (`class`, `variant`, `size`, `showCloseButton`, `ref`
as `$bindable`, `children` where it places them) and spreads the rest on the Base UI part, so
`open` with `onOpenChange`, `render` snippets and every Base UI prop reach it unchanged. The
package has no `bind:open`; a controlled dialog is `open={value} onOpenChange={(next) => (value =
next)}`. shadcn's `render={<Button … />}` on a close button is a `render` snippet that spreads its
props on `Button`. `Dialog` has no `data-slot`: `Dialog.Root` renders no element.

Where the style module goes: a module that one component imports (`badge`, `skeleton`, `spinner`,
`aspect-ratio`, `separator`, `input`, `textarea`) is imported in that component's
`<script module>`, and `build-registry` writes it there; a module several parts import goes into
the item's `index.ts`, and the parts import it from `'.'`.

`Badge`, `Item` and `ButtonGroupText` render through `useRender` from
`@hamur/ui-svelte/use-render`: the rest props and the merged `class` are its `props` (getters,
so they follow the component's props), the `render` snippet is its `render`, and the state
`{ slot, variant, size }` gives `data-slot`, `data-variant` and `data-size`. The element is
`<element.component {...element.props} {children} />`. A `render` snippet spreads its props and
places `props.children`. React's `mergeProps({ className }, props)` needs no Svelte equivalent: the
styled `class` is already merged with `cn`, and the rest props carry no handler of the part's own.

`PaginationLink` is the `Button` with `nativeButton={false}` and a `render` snippet that renders the
`<a>`; the link's attributes and handlers go to the `Button`, which merges them and hands them to the
`<a>`. Icons are inline lucide SVGs (`aria-hidden`), as in React. `Pagination`'s `<nav>` keeps
`role="navigation"` with a `svelte-ignore a11y_no_redundant_roles`, since React's markup has it.

Group 2a, form controls (BN-320): `label/`, `checkbox/`, `checkbox-group/`, `radio-group/`,
`switch/`, `slider/`, `toggle/`, `toggle-group/`, `select/`, `native-select/`, `combobox/`,
`field/` and `number-field/`, each over its `@hamur/ui-svelte` part with React's exported names
(`toggleVariants` from the `<script module>` of `toggle.svelte`, `useComboboxAnchor` from
`combobox/index.ts`). A part binds only `ref`, where the Base UI part has it; `checked`, `value`
and `open` go in with their `on…Change` callbacks, as the package has no other bindings. `Select`
and `Combobox` spread their props on the Base UI root, which renders no element; `ComboboxValue`
and `ComboboxCollection` render none either and take no `data-slot` (React passes one that goes
nowhere). The list's items are a `ComboboxCollection` with a `children(item)` snippet inside
`ComboboxList`, the package's form of React's function child. `useComboboxAnchor()` returns a
`{ current }` object for `bind:ref={anchor.current}` on `ComboboxChips` and `anchor={anchor}` on
`ComboboxContent`; the positioner reads it when the popup opens.

Render props become `render` snippets: `Select.Icon` renders the chevron `<svg>`,
`Combobox.Input` the `InputGroupInput`, the trigger button the `ComboboxTrigger`, `Combobox.Clear`
an `InputGroupButton` (written inline in `combobox-input.svelte`, since React does not export
`ComboboxClear`), `Combobox.ChipRemove` the `Button`, and `Field.Label` the `Label` item. The item
indicators of Select and Combobox are `<span>`s already, so their classes go on the part.
`ToggleGroup` gives its items its variant, size and spacing through `setContext` with getters
over its props (no state), read with `getToggleGroupContext` from `toggle-group.svelte`'s
`<script module>`; outside a group the item falls back to React's defaults. `Slider` derives its
thumb count from `value`/`defaultValue` (`$derived`, no state).

Group 2b, overlays and menus (BN-321): `alert-dialog/`, `sheet/` (a Base UI Dialog),
`popover/`, `tooltip/`, `hover-card/` (Base UI's PreviewCard), `dropdown-menu/` (Menu),
`context-menu/`, `menubar/` and `navigation-menu/`, with React's exported names
(`navigationMenuTriggerStyle` from `navigation-menu/index.ts`, where `build-registry` writes the
`cva`). Roots that render no element (`AlertDialog`, `Sheet`, `Popover`, `Tooltip`,
`TooltipProvider`, `HoverCard`, `DropdownMenu`, `DropdownMenuSub`, `ContextMenu`,
`ContextMenuSub`, `MenubarMenu`, `MenubarSub`) take no `data-slot`. `SheetContent` writes the
portal and overlay inline (`sheet-portal`, `sheet-overlay`), since React does not export
`SheetPortal` or `SheetOverlay`. `AlertDialogCancel` and the sheet's corner button are `render`
snippets that spread their props on `Button`; `AlertDialogAction` is the `Button` with its
`data-slot`. `tooltip-content.svelte` and `hover-card-content.svelte` are the only importers of
their style modules, so they import them in their `<script module>`; the other items' classes go
into `index.ts`. The context menu's parts are `ContextMenu.*` with the Menu prop types from
`@hamur/ui-svelte/menu` (the package exports only the root's and trigger's types there).
Menubar renders the `dropdown-menu` parts (`import { DropdownMenuItem } from '../dropdown-menu'`),
so their classes come first, and its checkbox and radio items are `Menu.*` parts, as in React.
Children and icons sit next to each other (`{@render children?.()}<svg`) where React's JSX has no
space between them, and with one space in the navigation trigger, as React's `{children} <Icon>`.

Group 2c, disclosure and display (BN-322): `accordion/`, `collapsible/`, `tabs/`, `avatar/`,
`progress/`, `meter/`, `scroll-area/` and `toolbar/`, with React's exported names (`ScrollBar` in
`scroll-area-scrollbar.svelte`, shadcn-svelte's file name; `tabsListVariants` from `tabs/index.ts`,
where `build-registry` writes the `cva`, since four parts import `styles/tabs.ts`). Collapsible
has no classes and imports no `cn`. `AccordionTrigger` renders the Base UI header around the trigger
and both lucide chevrons right after `children`; `AccordionContent` gives `class` to the panel's
inner `<div>`. `Progress`, `Meter` and `ScrollArea` render their own track and indicator or
scrollbar by importing the sibling file (`./progress-track.svelte`,
`./scroll-area-scrollbar.svelte`). `Tabs` passes `orientation` to the Base UI root as well as `data-orientation`, and `ScrollBar`
passes its `orientation` (default `vertical`) the same way. `AvatarBadge`, `AvatarGroup` and
`AvatarGroupCount` are plain elements binding `ref` with `bind:this`. `ToolbarButton` and
`ToolbarLink` import `buttonVariants` from `../button` (ghost and link at `sm` by default), so the
item depends on `button`.

Group 2d, the components shadcn takes from other libraries (BN-323): `toast/` (Base UI's Toast),
`drawer/` (Drawer), `input-otp/` (OTP Field) and `command/` (Autocomplete inline), with React's
exported names. `Toaster` is `toast/toaster.svelte` (toast's `toaster` part in `registry.ts`, named through
`fileNames`), which keeps the default manager, `toast`, in its
`<script module>` and exports it from there; `createToastManager` and `useToastManager` are
re-exported from `@hamur/ui-svelte/toast` in `index.ts`. React's unexported `ToastList` is
inline in `Toaster`: `{@const manager = useToastManager()}` in the viewport's children reads the
provider's context, then an `{#each}` renders each toast with its type's lucide icon. `ToastAction`
and `ToastClose` render through a default `render` snippet that spreads its props on `Button`
(`outline` `sm`, `ghost` `icon-sm`), which a `render` of the app's replaces. `ToastProvider` and
`Drawer` take no `data-slot` (their roots render no element). `Drawer` gives `DrawerContent` its
`modal`, `swipeDirection`, `showSwipeHandle` and whether it has `snapPoints` through `setContext`
with getters (read with `getDrawerContext` from `drawer.svelte`'s `<script module>`, the root's
defaults outside a drawer), for base-vega's `data-swipe-axis`, `data-snap-points` and `data-modal`.
`InputOTP` passes `spellcheck={false}`. `Command` is `Autocomplete.Root` with `inline`, `open` and
`autoHighlight="always"` and a `<div data-slot="command">` inside it; React's function child of
`CommandList` is its `children(item, index)` snippet, which it renders through Base UI's
`Autocomplete.Collection` when `Command` has `items` (a props-only context from `command.svelte`
says so) and once, with no arguments, when it has none. `CommandGroup`'s `heading` is a string,
rendered as an `Autocomplete.GroupLabel`; a group's items are an `{#each}` over `group.items`.

Group 2e (BN-324): `form/` over Base UI's Form and Field, with no form library, exporting React's
seven names (`useFormField` is dropped, as in React). `Form` is `@hamur/ui-svelte/form`'s
`<form>` (`errors`, `onFormSubmit`, `validationMode`). `FormField` is `Field.Root` with
`data-slot="form-field"`; React's `render={<FormItem />}` is a `render` snippet that spreads its
props on `FormItem` (`{#snippet render(props)}<FormItem {...props} />{/snippet}`), so the field's
`data-slot` wins and field and item are one element. `FormLabel` is `Field.Label` rendering the
Label item, `FormControl` `Field.Control`, `FormDescription` and `FormMessage` `Field.Description`
and `Field.Error`; all four import `styles/form.ts`, which `build-registry` writes into the
emitted `index.ts`. `registry.ts` lists the files, one per part, and the `label` dependency.

`sidebar/` keeps base-vega's 24 names. `SidebarProvider` is a Base UI `Collapsible.Root`
(`defaultOpen` true) rendering the wrapper `<div>` through its `render` snippet. React returns
`SidebarContext.Provider` from that `render` function; a Svelte snippet cannot call `setContext`,
so the snippet renders `sidebar-context.svelte`, the item's one internal file (sidebar's
`context` part in `registry.ts`, listed for Svelte alone through `only`). Its component takes
the Collapsible's `open` and the media query's `isMobile` as props and provides shadcn's context as
getters over them, with no state of its own. It is not exported from `index.ts`; its
`<script module>` holds `useSidebar` (which `index.ts` re-exports, so the file is named there),
the widths, the `(max-width: 767px)` query and the mobile sheet's module-level
`Dialog.createHandle()`. `useSidebar()` returns an object of getters (`state`, `open`,
`isMobile`); read them in markup or a `$derived`. `isMobile` is `useMediaQuery` from
`@hamur/ui-svelte/unstable-use-media-query`, read as `.value`. Below the breakpoint `Sidebar`
renders the Sheet item with that handle; `SidebarTrigger` and `SidebarRail` are `Collapsible.Trigger`s
on desktop and `SheetTrigger`s with the handle on mobile, the trigger rendering the Button item
through a `render` snippet. `SidebarProvider`'s `style` is a string, appended to the width
variables. `SidebarMenuButton` with a `tooltip` renders the Tooltip item's trigger as the element
(same classes and `data-*`), so a `render` snippet receives the trigger's state there; the popup
is `hidden` unless the sidebar is collapsed on desktop. `SidebarRail` and `SidebarMenuButton` type
their rest props as attributes (`[attribute: string]: unknown`), since Svelte's
`HTMLButtonAttributes` allow `null` where the Base UI triggers do not. No ⌘B shortcut and no cookie,
as in React.

Group 3, on pinned libraries (BN-325 to BN-327).

`data-table/` is on `@tanstack/svelte-table@9.3.1`, which is Svelte 5 native: `createTable` keeps
its state in rune-aware TanStack Store atoms and syncs options in `$effect.pre`, so a read in markup
(`table.getRowModel()`, `table.atoms.pagination.get()`) tracks the store and the item needs no state
of its own. `index.ts` holds React's module scope: the five features and row models
(`dataTableFeatures`) and one `createTableHook` call, whose `createAppTable` is exported as
`useDataTable` (call it in a component's `<script>`, where its `$effect.pre` can run) and
`createAppColumnHelper` as `createDataTableColumnHelper`. The parts are `data-table.svelte`,
`data-table-column-header.svelte`, `data-table-pagination.svelte` and
`data-table-view-options.svelte`, with React's markup and names (the page buttons are
`Pagination` from `@hamur/ui-svelte/pagination`, rendering the Button item through `render`
snippets); cells and headers render through
TanStack's `FlexRender`. A column's `header` or `cell` returns
`renderComponent(Component, props)` or `renderSnippet(snippet, params)` from `@tanstack/svelte-table`
(React returns JSX); the item does not re-export them, so its names stay React's.
`DataTableColumnHeader` is generic over the row type (`TData`), which TanStack's `Column` holds
invariantly, and `renderComponent` cannot infer a generic component's type parameter, so name it:
`renderComponent(DataTableColumnHeader<Payment>, { column, title: 'Email' })`. Its value type is
`any`, as the header reads nothing of the value. The selected count is one text expression, so
it reads "n of m row(s) selected." on one line. The filter Input takes `onValueChange`.
`data-table.svelte` (0.1.2) renders `@hamur/ui-svelte/data-table` in table mode, `sort` and
`value` derived from TanStack's atoms and written back from `onSortChange` and `onValueChange`;
`rowHeader` names the column of the row headers and the other props (`aria-label`) reach the
table. `data-table-row-checkbox.svelte` and `data-table-select-all-checkbox.svelte` are rendered
with `renderComponent(DataTableRowCheckbox, {})` from a column's `cell` and `header`; they keep
`checkbox`'s classes in their `<script module>`.

`carousel/` is the headless Carousel of `@hamur/ui-svelte/carousel` (decision 15 of
`docs/design/log/carousel.md`), with no Embla. `Carousel` is the Root with `mouseDrag` on and
shadcn's `opts` mapped onto its props, as React's; `plugins` is gone and every other Root prop
(`autoplay`, `loop`, …) passes through. `setApi` is called with the API (the Root's actions plus
`value`, `pageCount`, `on` and `off`), which a hidden `Carousel.Value` keeps current; `value` and
`pageCount` are plain fields, not state, so read them in a handler or a `select` listener.
`useCarousel` is in `carousel.svelte`'s `<script module>` with the `CarouselApi` type, both
re-exported from `index.ts`; it returns `api`, `orientation` (a getter), `scrollPrev` and
`scrollNext`. `CarouselContent` is the Viewport, `CarouselItem` the Slide, `CarouselPrevious` and
`CarouselNext` the headless buttons rendered as the Button item (a `render` snippet), and
`carousel-autoplay-control.svelte` (`CarouselAutoplayControl`) is new. The registry entry lists no
library beside `@hamur/ui-svelte`.

`chart/` is on `@unovis/ts@1.7.1` directly: `@unovis/svelte` supports Svelte 4 only. React's design
is kept: Base UI Tooltip triggers in a Base UI Toolbar over the plot, a visually hidden data table,
a legend for two or more series, the fixed margin (8, 12, 24, 40) and the x range
`[-0.5, n - 0.5]`. As React's `VisXYContainer` children are Unovis components, `ChartContainer`
takes Unovis's own config keys as props: `components` (`new GroupedBar(…)`, `new Line(…)`, …),
`xAxis` and `yAxis` (`new Axis(…)`), and is generic over the datum. A `use:` action in its
`<script module>` (what `@unovis/svelte` would provide) creates the `XYContainer` on the plot
element once, calls `setData` and `updateContainer` when the props change, and `destroy` on
unmount, so the components are never re-created. Its children (`ChartTooltip`) render inside the
plot element, as React's do. Svelte cannot inspect its children, so the legend is a `legend`
snippet prop that renders a `ChartLegend` beside the plot; with none, the default `ChartLegend`
shows for two or more series. The root file is `chart-container.svelte`, whose `<script module>`
holds `ChartConfig`, `useChart` and the shared helpers; the parts are `chart-legend`,
`chart-legend-content`, `chart-style`, `chart-tooltip` and `chart-tooltip-content`. React's
element props become snippets: `ChartTooltip`'s `content` gets `{ active, payload, label }` and
`ChartLegend`'s gets `{ payload, verticalAlign }` (spread them on `ChartTooltipContent` or
`ChartLegendContent`); `ChartTooltipContent`'s `formatter` is a snippet of
`{ value, name, item, index, payload }` and `labelFormatter` returns text, as shadcn-svelte's do.
A config `label` is a string and `icon` a Svelte component. `ChartStyle` writes its `<style>` as
`<svelte:element this={'style'}>`, as shadcn-svelte's does (svelte2tsx blanks a `<style>` in the
markup, even inside `{@html}`, which left `css` unread under an app's `noUnusedLocals`); `ChartTooltip`'s `style` is a string, appended to the layer's inset. The ids come from
`$props.id()`.

`rating/` and `rating-display/` (hamur's own Rating and RatingDisplay, no shadcn item, Base
UI IDs as slugs) have React's exported names, one file per part. A star renders `children` when
given, else lucide's Star twice (the filled copy cut at `--rating-item-fill`); `rating-clear`
renders lucide's X, which keeps Base UI's `labels.clear` name.

`attachment/` (shadcn's item) and `file-upload/` (hamur's own File Upload, Base UI ID as
slug) have React's exported names, one file per part. `FileUploadList` hands its `children`
snippet of `(file, index)` to the Base UI list; the Dropzone, ItemRemove and Clear render
`children` when given, else lucide's Upload with a default text, X and Trash 2.

`color-picker/`, `color-swatch/` and `color-swatch-picker/` (hamur's own, no shadcn item, Base
UI IDs as slugs) have React's exported names, one file per part. `ColorPickerPortal`, `Positioner`
and `Close` are Popover's parts under the picker's names; `ColorPickerSwatch` is `ColorSwatch.Root`.
The Trigger renders an `aria-hidden` swatch span then its `children`; the Close renders `children`
when given, else "Done", and the EyeDropper else lucide's Pipette, which keeps Base UI's
`labels.eyeDropper` name.

`tree/` and `tree-select/` (hamur's own Tree and TreeSelect, Base UI IDs as slugs) have
React's exported names, one file per part; `TreeSelectPortal`, `Backdrop` and `Arrow` are Popover's
parts under the select's names. The toggles render `children` when given, else lucide's Chevron
Right; the indicators else its Check and Minus; `TreeSelectIcon` else its Chevron Down, which the
trigger renders after its `children`; `TreeSelectClear` else its X with `aria-label="Clear"`.

`grid-list/` (hamur's own Grid List, Base UI ID as slug) has React's exported names, one
file per part. `GridListItemIndicator` renders `children` when given, else lucide's Check;
`GridListItemHandle` else its Grip Vertical.

`date-field/`, `time-field/`, `date-time-field/` and `listbox/` (hamur's own, Base UI ID as slug)
have React's exported names, one file per part. A field's Input renders every segment, styled, unless
it is given `children`; Clear renders `children` when given, else lucide's X, and `ListboxItemIndicator`
else its Check.

`stepper/` (hamur's own Stepper, Base UI ID as slug) has React's exported names, one file
per part. `StepperIndicator` renders `children` when given, else the step's number with lucide's
Check and X; `StepperPrevious` and `StepperNext` take `buttonVariants`' `variant` and `size`.

`password-input/` (hamur's own Password Input, Base UI ID as slug) has React's exported names,
one file per part. `PasswordInputIndicator` renders `children` when given, else lucide's Eye and
EyeOff; `PasswordInputToggle` renders `children` when given, else the Indicator, and takes
`buttonVariants`' `variant` (`ghost`) and `size` (`icon-xs`).
`masked-input/` (hamur's own Masked Input, Base UI ID as slug) has React's exported names,
one file per part; the Guide's `children` snippet, called with the state, reaches the Base UI part
untouched.
`currency-input/` (hamur's own Currency Input, Base UI ID as slug) has React's exported
names, one file per part; the Symbol's `children` snippet, called with the state, reaches the Base
UI part untouched.
`textarea-autosize/` (hamur's own Textarea Autosize, Base UI ID as slug) has React's
exported name; `minRows`, `maxRows`, `onHeightChange` and `actionsRef` reach the Base UI part.
`week-calendar/` and `week-picker/` (hamur's own Week Calendar and Week Picker, Base UI IDs
as slugs) have React's exported names, one file per part; the Grid's `children` snippet, called
with the month, reaches the Base UI part untouched, and `WeekCalendar` and `WeekPickerCalendar`
render `WeekCalendarContent` when given no `children`.
`sortable-list/` (hamur's own Sortable List, Base UI ID as slug) has React's exported names,
one file per part; a List's `children` snippet `(item, index)` reaches the Base UI part untouched,
and the Handle and MoveButtons draw their icons when given no `children`.
`tags-input/` and `tag-group/` (hamur's own Tags Input and Tag Group, Base UI IDs as slugs)
have React's exported names, one file per part. The remove buttons and `TagsInputClear` render
`children` when given, else lucide's X, and take `buttonVariants`' `variant` and `size`;
`TagGroupTagContent` draws lucide's Check before its children.
`tour/` (hamur's own Tour, Base UI ID as slug) has React's exported names, one file per part;
`Tour`'s `children` snippet receives the shown step, and Previous, Next, Skip and Close take
`buttonVariants`' `variant` and `size` (`outline`, `default`, `ghost`, `ghost`).
`editable/` (hamur's own Editable, Base UI ID as slug) has React's exported names, one file per
part. The three triggers render `children` when given, else lucide's Pencil, Check and X, and take
`buttonVariants`' `variant` and `size`; a `textarea` Input is a `render` snippet.
`search-field/` (hamur's own Search Field, Base UI ID as slug) has React's exported names, one
file per part. The Icon and the Clear render `children` when given, else lucide's Search and X, and
the Clear takes `buttonVariants`' `variant` and `size`.
`cascader/` (hamur's own Cascader, Base UI ID as slug) has React's exported names, one file per
part. `CascaderColumns` and `CascaderColumn` pass their `children(columns)` and `children(items)`
snippets through; the Icon, ItemIcon, ItemIndicator and Clear render `children` when given, else
lucide's Chevron Down, Chevron Right, Check and Minus, and X.

`image-cropper/` (hamur's own Image Cropper, Base UI ID as slug) has React's exported names, one
file per part.
`signature-pad/` (hamur's own Signature Pad, Base UI ID as slug) has React's exported names, one
file per part. Undo, Redo and Clear render `children` when given, else lucide's Undo 2, Redo 2 and
Eraser, and take `buttonVariants`' `variant` and `size`.
`focus-trap/` (hamur's own Focus Trap, Base UI ID as slug) has React's exported name, one file.
`meter-group/` and `progress-group/` (hamur's own Meter Group and Progress Group, Base UI IDs
as slugs) have React's exported names, one file per part.
`angle-slider/` (hamur's own Angle Slider, Base UI ID as slug) has React's exported names, one
file per part.
`clipboard/` (hamur's own Clipboard, Base UI ID as slug) has React's exported names, one file
per part; the Trigger takes `buttonVariants`' `variant` and `size`. On the server a Trigger with text
is named `labels.copy` until it hydrates, as the Base UI part is.
`qr-code/` (hamur's own QR Code, Base UI ID as slug) has React's exported names, one file per
part; the DownloadTrigger takes `buttonVariants`' `variant` and `size`. On the server a
DownloadTrigger with text is named `labels.download` until it hydrates, as the Base UI part is.
`timer/` (hamur's own Timer, Base UI ID as slug) has React's exported names, one file per
part; the Trigger takes `buttonVariants`' `variant` and `size`, and its `children` replace lucide's
icons.
`floating-panel/` (hamur's own Floating Panel, Base UI ID as slug) has React's exported
names, one file per part; Minimize, Maximize and Close take `buttonVariants`' `variant` and `size`,
and their `children`, like the ResizeHandle's, replace lucide's icons.

`marquee/` (hamur's own Marquee, Base UI ID as slug) has React's exported names, one file per
part; the PlayControl takes `buttonVariants`' `variant` and `size`, and its `children` replace
lucide's icons.

`media-player/` (hamur's own Media Player, Base UI ID as slug) has React's exported names,
one file per part; the six buttons take `buttonVariants`' `variant` and `size`, and their
`children` replace lucide's icons.
`scheduler/` (hamur's own Scheduler, Base UI ID as slug) has React's exported names, one file
per part; the PrevButton, NextButton and TodayButton take `buttonVariants`' `variant` and `size`,
the `children` of the PrevButton, NextButton and MoveHandle replace lucide's icons, and the Grid's
and the Agenda's `children` snippets receive the model to map.

`mention-input/` (hamur's own Mention Input, Base UI ID as slug) has React's exported names,
one file per part.

`segment-group/` (hamur's own Segment Group, Base UI ID as slug) has React's exported names,
one file per part.

`transfer-list/` (hamur's own Transfer List, Base UI ID as slug) has React's exported names,
one file per part; a List's `children` snippet `(item, index)` reaches the Base UI part untouched,
and an Action's `children` replace lucide's chevrons.

`resizable/` (shadcn's item on the Splitter) has React's exported names, one file per part; the
group is `resizable-panel-group.svelte`. `ResizableHandle` draws its grip under `withHandle`.

`calendar/` (shadcn's item on hamur's Calendar) has React's exported names, one file per
component: `Calendar` draws `CalendarContent` (the previous and next buttons with lucide's chevrons,
one heading and grid per `visibleMonths`) unless `children` replaces it, and `CalendarDayButton` is
the `Calendar.Day` drawn as `buttonVariants` ghost icon. `range-calendar/` is the same on the range
Root. `date-picker/` and `date-range-picker/` (no shadcn item, Base UI IDs as slugs) have one name
per Base UI part; the Input renders every segment, the Clear lucide's X, the Trigger its Calendar,
the Separator "–" and the Calendar `CalendarContent` (`months` matches the Root's `visibleMonths`)
when no `children` is given. The Positioner and Popup are `popover`'s classes.
`calendar/` and `range-calendar/` draw the caption and the month and year grids when the Root is
given `views`. `month-calendar/`, `month-range-calendar/`, `year-calendar/`, `year-range-calendar/`,
`month-field/`, `year-field/`, `month-picker/`, `month-range-picker/`, `year-picker/` and
`year-range-picker/` (decision 70, Base UI IDs as slugs) have React's exported names, one file per
part; the calendars draw their `Content` and the grids their cells unless `children` is given.

Tests: `test/svelte` (`bunx vitest run --project ui-svelte`), with fixtures in
`test/svelte/fixtures` and `itRendersParts` in `test/svelte/parts.ts` (its `wrap` mounts a part
inside the parent it needs, `mountGroup` several); the names, build and blank-app tests run over
every Svelte item of `registry.ts`. Types: `svelte-check --tsconfig tsconfig.svelte.json` in
`bun run check`.
