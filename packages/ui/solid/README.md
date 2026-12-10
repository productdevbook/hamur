# solid

Thin Solid markup over `@hamur/ui-solid` (Solid 2) in React's flat layout (`<name>.tsx`,
installed as `components/ui/<name>.tsx`). Owner: solid-engineer. Rules: `docs/design/10-ui.md`.

| File         | Exports (shadcn base-vega's, the same as `react/`)                                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button.tsx` | `Button`, `buttonVariants` (from `styles/button.ts`)                                                                                                           |
| `dialog.tsx` | `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription` |

Group 1 (BN-319), the same files and names as `react/`: `card`, `badge`, `alert`, `skeleton`,
`table`, `breadcrumb`, `pagination`, `kbd`, `spinner`, `empty`, `item`, `button-group`,
`input-group`, `aspect-ratio`, and `separator`, `input`, `textarea` (their dependencies).

A file imports its parts from `@hamur/ui-solid/<id>`, its classes from `../styles/<name>.ts`,
`cn` from `../styles/utils.ts` and sibling components (`./button.tsx`); `build-registry` rewrites
those imports for the app and writes the style module into the file, as for React.

Solid's way, not React's: the classes come in as `class` (a string; Solid's `className` is a
function of state), props are never destructured (`omit` keeps the rest reactive), and the close
buttons are `render={(props) => <Button variant="ghost" … {...props} />}`, since Solid has no
element form of `render`.

Group 1 notes. Badge, Item and `ButtonGroupText` call `useRender` from
`@hamur/ui-solid/use-render` with getters (`render`, `ref`, the `state` fields), so they follow
their props; `@hamur/ui-solid` has no `merge-props`, and none is needed: the part's class is
joined to the rest with `merge(rest, { get class() {…} })` (the rest has no `class`), and `useRender`
does the merging React's `mergeProps` call did. `render` is a function that spreads its props
(`render={(props) => <a href="#" {...props} />}`). `PaginationLink` passes the link's attributes to
the Base UI Button, which chains their handlers into the props of its `render` `<a>`; they are
typed for an `<a>`, so they are cast to the Button's props. `data-active` is written as text
(`"true"`/`"false"`), as React writes it. `KbdGroup` takes `<kbd>` props (React types them as a
`<div>`'s): Solid's `ref` types differ per element.

Group 2a (BN-320), the form controls, the same files and names as `react/`: `label`, `checkbox`,
`checkbox-group`, `radio-group`, `switch`, `slider`, `toggle`, `toggle-group`, `select`,
`native-select`, `combobox`, `field`, `number-field`. Each wraps its `@hamur/ui-solid` part;
none was missing. Notes:

- Props are typed with the parts' named types (`CheckboxRootProps`, `SelectPopupProps`, …); a
  Solid part's `children` may be a function of its state, so `SelectContent`, `SelectItem` and
  `ToggleGroup`, which hand their children to another part, take `JSX.Element` children.
- Every React `render={<X … />}` is `render={(props) => <X … {...props} />}`: `Select.Icon`
  renders the chevron, the item indicators a `<span>`, `FieldLabel` the `Label` item,
  `ComboboxInput` the `InputGroupInput` and an `InputGroupButton` that renders `ComboboxTrigger`,
  `ComboboxClear` an `InputGroupButton`, `ComboboxChip`'s remove a `Button`.
- `ToggleGroup` passes its variant, size and spacing to its items through a Solid context whose
  value is getters over the group's props (no state). `Slider` renders its thumbs with `<Repeat>`
  over the count React computes. `FieldSeparator` reads its children once with `children()`
  and writes `data-content` as text (`"true"`/`"false"`), as React does; Solid would drop a
  `false`. `useComboboxAnchor` returns a `{ current }` object, which the Solid Positioner's
  `anchor` and a `ref` take, in place of React's `useRef`.
- `Label` takes `for` (Solid's name), not `htmlFor`.

Group 2b (BN-321), the overlays and menus, the same files and names as `react/`: `alert-dialog`,
`sheet` (Base UI's Dialog), `popover`, `tooltip`, `hover-card` (PreviewCard), `dropdown-menu`
(Menu), `context-menu`, `menubar` (built from `dropdown-menu`'s parts, as React's) and
`navigation-menu`. Each wraps its `@hamur/ui-solid` part; none was missing. Notes:

- Defaults are written where they are read (`side={props.side ?? 'bottom'}`); the positioner props
  are omitted from what reaches the popup. A part whose children go in beside another node
  (`SheetContent`, `TooltipContent`, the sub-triggers, the checkbox and radio items,
  `NavigationMenu`, `NavigationMenuTrigger`) takes `JSX.Element` children.
- The radio items pass `value` explicitly: `omit` over a part's props (which have an index
  signature) drops the required `value` from the rest's type.
- `AlertDialogCancel` is `render={(props) => <Button variant=… size=… {...props} />}` on the
  Base UI Close. `ContextMenuSubContent` puts its class and `side="right"` before the spread, as
  React's does, so a `class` passed to it replaces the sub-content class.
- `data-inset={props.inset}` on a Base UI part comes out as React's: `"true"`, and `"false"` for
  `inset={false}` (which `data-inset:` also matches, as base-vega has it).

Group 2c (BN-322), disclosure and display, the same files and names as `react/`: `accordion`,
`collapsible` (no classes, as in base-vega), `tabs`, `avatar`, `progress`, `meter` (Base UI ID,
Progress's classes), `scroll-area` and `toolbar` (Base UI ID, `buttonVariants` from
`./button.tsx`). Each wraps its `@hamur/ui-solid` part; none was missing. Notes:

- A part whose children go in beside another node (`AccordionTrigger` before its chevrons,
  `AccordionContent` inside its inner `<div>`, `Progress` and `Meter` before their track,
  `ScrollArea` inside its viewport) takes `JSX.Element` children.
- `Progress` and `Meter` pass `value` explicitly, as the radio items do. `Tabs` and `ScrollBar`
  write their default orientation where it is read and pass it to Base UI as well as to
  `data-orientation`, as React does.
- `AccordionContent` gives `class` to the panel's inner `<div>`, as React gives `className`. The
  chevrons are lucide's, inline, through the same `SvgIcon` as `dropdown-menu`.
- `ToolbarButton` and `ToolbarLink` default to `ghost` and `link` at `sm`, read in the
  `buttonVariants` call, as `Button` does.

Group 2d (BN-323), the components shadcn takes from other libraries, the same files and names as
`react/`: `toast` (Toast, for sonner), `drawer` (Drawer, for vaul), `input-otp` (OTP Field, for
input-otp) and `command` (Autocomplete inline, for cmdk). Each wraps its `@hamur/ui-solid`
part; none was missing. Notes:

- `ToastList` renders the toasts with `<For each={manager.toasts} keyed={(t) => t.id}>` over
  `useToastManager()`, read where it is used. `ToastAction` and `ToastClose` default `render` to a
  function over the `Button` item, and take an app's `render` in its place. Solid's Toast Action
  renders whenever it has a `render` function (it cannot ask one for its children, as React asks
  its element), so `ToastList` shows `ToastAction` only for a toast whose `actionProps` has
  children; an app that composes `<ToastAction />` itself does the same.
- `Drawer` passes `modal`, `swipeDirection` (defaults written where read) and `snapPoints` to the
  root and to `DrawerContent` through a context of getters over its props, as `ToggleGroup`.
  `DrawerContent` takes `JSX.Element` children (they sit beside the swipe handle).
- `InputOTP` writes `spellcheck="false"` as text: a `false` would be dropped, and React writes the
  attribute.
- `Command` keeps React's generic `items?: readonly ItemValue[]`. `CommandGroup` and
  `CommandItem` take `JSX.Element` children (beside the heading and the check icon). A group's
  items in `CommandList`'s function child are rendered with `<For each={group.items}>`, whose
  child gets the item itself (no `keyed` function). `CommandDialog` writes its title, description
  and `showCloseButton` defaults where they are read.

Group 2e (BN-324), the same files and names as `react/`: `form` (Base UI's Form and Field, no form
library) and `sidebar` (a Collapsible on desktop, the Sheet item below 768px). Each wraps its
`@hamur/ui-solid` parts; none was missing. Notes:

- `FormField` is the Base UI field root, rendered as the item with
  `render={(props) => <FormItem {...props} />}` (React's `render={<FormItem />}`). `FormMessage`
  is Field Error without the `role="alert"` the field item's `FieldError` adds, as React's.
- `SidebarProvider` puts the sidebar context in the Collapsible root's function child, not in its
  `render` as React does: a Solid part creates its children before it calls `render`, so a context
  given there would not reach them. The context is getters over the root's state and
  `useMediaQuery`'s accessor; `useSidebar()` returns it, read as `sidebar.open` (not destructured).
  `SidebarProvider` takes `JSX.Element` children.
- The mobile sheet is opened through a module-level `Dialog.createHandle()`, as React's.
  `Sidebar` picks the `none`, mobile and desktop markup with `<Switch>`/`<Match>`, and the triggers
  with `<Show when={sidebar.isMobile}>`.
- `SidebarTrigger` passes its attributes to the Collapsible (or Sheet) trigger part, so their
  handlers chain with the trigger's, and renders the `Button` item with `variant`, `size` and an
  app's `render`; its icon and label are its children, so its own `children` are not used. The
  attributes are cast to the trigger part's props (a `Button`'s props are typed for the Button
  part). `SidebarRail` is the trigger part itself with the rail's attributes.
- `SidebarMenuButton`'s `render` gets the menu button's state, or the Tooltip trigger's with
  `tooltip`, so its state is typed `object`. With `tooltip`, `useRender` renders a
  `TooltipTrigger` that renders the app's `render`.

Group 3 (BN-325 to BN-327), the items on other libraries, the same files and names as `react/`,
listed in `registry.ts` with their Solid dependencies. Notes:

- `data-table`'s page buttons are `Pagination` from `@hamur/ui-solid/pagination`, rendering
  the Button item through `render`.
- `data-table` (0.1.2) renders `@hamur/ui-solid/data-table` in table mode with React's props
  (`rowHeader`, the Root's `aria-label`), its `sort` and `value` read from the table's atoms;
  `DataTableRowCheckbox` and `DataTableSelectAllCheckbox` are JSX in a column's `cell` and
  `header`.
- `data-table` is TanStack Table 9.3.1 through `@tanstack/table-core`, not
  `@tanstack/solid-table`: solid-table 9.3.1 is written for Solid 1 (it imports `solid-js/web`,
  `createComputed`, `mergeProps`, `batch` and `observable`, which Solid 2 does not have) and does
  not load. The Solid glue is `@hamur/ui-solid/unstable-tanstack-table` (`createTable`,
  `FlexRender`; packages/ui-solid/README.md, Beyond upstream): table-core's state slices as Solid
  signals and memos. `useDataTable(options)` is `createTable(constructTable, …)` with the item's
  features, and `createDataTableColumnHelper` table-core's `createColumnHelper`; the names are
  React's. `data`, `columns` or a controlled `state` passed as getters (`get data() { return
  rows() }`) are followed. Column templates are Solid components of their context (`cell: ({ row
  }) => <Checkbox checked={row.getIsSelected()} … />`), read in JSX so they follow the table. The
  header and the body rows are `<For>` over the header groups and the row model, "No results." is
  the rows' `fallback`. The menu triggers are `render={(props) => <Button variant=… {...props} />}`
  with the trigger's class on the trigger part. The filter is an Input with `onInput`, not
  `onChange`. The item lists `@hamur/ui-solid` and `@tanstack/table-core@9.3.1`, which is a
  devDependency of packages/ui, resolved as any other package.
- `carousel` is the headless Carousel of `@hamur/ui-solid/carousel` (decision 15 of
  `docs/design/log/carousel.md`), with no Embla. `Carousel` is the Root with `mouseDrag` on and
  shadcn's `opts` mapped onto its props, as React's; `plugins` is gone and every other Root prop
  (`autoplay`, `loop`, …) passes through. `setApi` is called when the Root has mounted, with the
  API (the Root's actions plus `value`, `pageCount`, `on` and `off`), which a hidden `Carousel.Value`
  keeps current; `value` and `pageCount` are getters, not signals, so read them in a handler or a
  `select` listener. `CarouselContent` is the Viewport, `CarouselItem` the Slide, `CarouselPrevious`
  and `CarouselNext` the headless buttons with `render={(props) => <Button {...props} />}`, and
  `CarouselAutoplayControl` is new.
- `chart` is `@unovis/ts` 1.7.1 directly (Unovis has no Solid binding), with React's design:
  Unovis's XY container with its auto margin off, the fixed margin and the x domain
  `[-0.5, n - 0.5]`; Base UI Tooltip triggers in a Base UI Toolbar over the plot; a visually
  hidden table of the data; a legend for two or more series. `ChartContainer` takes the Unovis
  components that React gets as `Vis…` children as props: `components` (`new GroupedBar({ … })`,
  `new Line({ … })`), `xAxis` and `yAxis` (`new Axis({ type: 'x', … })`); it is generic over the
  datum. The plot's ref creates the `XYContainer` (Unovis reads no window when it is created, and
  draws in an animation frame, once the chart is in the page) and `onCleanup` destroys it. Unovis
  reads `data`, `components` and the axes when the chart mounts; the table and the tooltip
  triggers follow `data`, the plot does not (render a new chart for new data, with a keyed
  `<Show>`). `content` on `ChartTooltip` and `ChartLegend` is a component of the props React
  clones into its element (`content={ChartTooltipContent}` or
  `content={(props) => <ChartTooltipContent {...props} indicator="line" />}`). The children are
  resolved once in the chart's context with `children()`, and the one whose element is
  `data-slot="chart-legend-content"` goes after the plot, so a legend content of the app's own keeps
  that slot. `ChartTooltip`'s `style` is an object. A config `icon` is a Solid component.

`rating` and `rating-display` (hamur's own Rating and RatingDisplay, no shadcn item, Base UI
IDs as slugs) take React's names and classes; `RatingItem`'s `value`, `RatingDisplay`'s `value`
and `RatingDisplayItem`'s `index` are passed explicitly, as Meter's `value`. A star's children
default to lucide's Star twice, the filled copy cut at `--rating-item-fill`.

`color-picker`, `color-swatch` and `color-swatch-picker` (hamur's own Color Picker, Color
Swatch and Color Swatch Picker, no shadcn item, Base UI IDs as slugs) take React's names and
classes; the Trigger leads with an `aria-hidden` swatch, `Close` defaults to "Done" and
`EyeDropper` to lucide's Pipette.

`tree` and `tree-select` (hamur's own Tree and TreeSelect, no shadcn item, Base UI IDs as
slugs) take React's names and classes; `TreeSelect` is the Base UI root, the trigger renders
`TreeSelectIcon` after its children, and `TreeSelectClear` is named "Clear" while it has none.

`grid-list` (hamur's own Grid List, no shadcn item, Base UI ID as slug) takes React's names
and classes; the indicator draws lucide's Check and the handle its Grip Vertical when given no
children.

`date-field`, `time-field`, `date-time-field` (hamur's own, Base UI ID as slug) and `listbox`
take React's names and classes. A field's Input renders every segment, styled, unless it is given
children, which may be a function of the segments; Clear draws lucide's X and the indicator its Check
when given no children.

`stepper` (hamur's own Stepper, no shadcn item, Base UI ID as slug) takes React's names and
classes; the indicator draws the step's number with lucide's Check and X when given no children.

`password-input` (hamur's own Password Input, no shadcn item, Base UI ID as slug) takes React's
names and classes; the indicator draws lucide's Eye and EyeOff and the Toggle the indicator when
given no children.
`masked-input` (hamur's own Masked Input, no shadcn item, Base UI ID as slug) takes React's
names and classes; the Guide's function child reaches the Base UI part untouched.
`currency-input` (hamur's own Currency Input, no shadcn item, Base UI ID as slug) takes
React's names and classes; the Symbol's function child reaches the Base UI part untouched.
`textarea-autosize` (hamur's own Textarea Autosize, no shadcn item, Base UI ID as slug)
takes React's name and classes.
`week-calendar` and `week-picker` (hamur's own Week Calendar and Week Picker, no shadcn item,
Base UI IDs as slugs) take React's names and classes; the Grid's function child reaches the Base UI
part untouched, and `WeekPickerCalendar` and `WeekCalendar` draw `WeekCalendarContent` when given
no children.
`sortable-list` (hamur's own Sortable List, no shadcn item, Base UI ID as slug) takes React's
names and classes; a List's function child reaches the Base UI part untouched, and the Handle and
MoveButtons draw their icons when given no children.
`tags-input` and `tag-group` (hamur's own Tags Input and Tag Group, no shadcn item, Base UI
IDs as slugs) take React's names and classes; the remove buttons and Clear draw lucide's X when
given no children, and `TagGroupTagContent` draws lucide's Check before its children.
`tour` (hamur's own Tour, no shadcn item, Base UI ID as slug) takes React's names and classes;
`Tour`'s function child reaches the Base UI part untouched, so read the step's fields in the JSX it
returns.
`editable` (hamur's own Editable, no shadcn item, Base UI ID as slug) takes React's names and
classes; the EditTrigger, SubmitTrigger and CancelTrigger draw lucide's Pencil, Check and X when
given no children.
`search-field` (hamur's own Search Field, no shadcn item, Base UI ID as slug) takes React's
names and classes; the Icon and the Clear draw lucide's Search and X when given no children.
`cascader` (hamur's own Cascader, no shadcn item, Base UI ID as slug) takes React's names and
classes; `CascaderColumns` and `CascaderColumn` take their function children as they are, and the
Icon, ItemIcon, ItemIndicator and Clear draw lucide's Chevron Down, Chevron Right, Check and Minus,
and X when given no children.

`image-cropper` (hamur's own Image Cropper, no shadcn item, Base UI ID as slug) takes React's
names and classes.
`signature-pad` (hamur's own Signature Pad, no shadcn item, Base UI ID as slug) takes React's
names and classes; Undo, Redo and Clear draw lucide's Undo 2, Redo 2 and Eraser when given no
children.
`focus-trap` (hamur's own Focus Trap, no shadcn item, Base UI ID as slug) takes React's name and
class.
`meter-group` and `progress-group` (hamur's own Meter Group and Progress Group, no shadcn
item, Base UI IDs as slugs) take React's names and classes; the root's `value` and the Indicator's
and Item's `index` are passed explicitly.
`angle-slider` (hamur's own Angle Slider, no shadcn item, Base UI ID as slug) takes React's
names and classes; the Marker's `value` is passed explicitly.
`clipboard` (hamur's own Clipboard, no shadcn item, Base UI ID as slug) takes React's names
and classes; the Root's `value` is passed explicitly, and the Trigger takes `buttonVariants`'
`variant` and `size`.
`qr-code` (hamur's own QR Code, no shadcn item, Base UI ID as slug) takes React's names and
classes; the Root's `value` is passed explicitly, and the DownloadTrigger takes `buttonVariants`'
`variant` and `size`.
`timer` (hamur's own Timer, no shadcn item, Base UI ID as slug) takes React's names and
classes; the Trigger's `action` and the Segment's and SegmentLabel's `unit` are passed explicitly,
and the Trigger takes `buttonVariants`' `variant` and `size`.
`floating-panel` (hamur's own Floating Panel, no shadcn item, Base UI ID as slug) takes
React's names and classes; the ResizeHandle's `position` is passed explicitly, and Minimize,
Maximize and Close take `buttonVariants`' `variant` and `size`.

`marquee` (hamur's own Marquee, no shadcn item, Base UI ID as slug) takes React's names and
classes; the PlayControl takes `buttonVariants`' `variant` and `size`.

`media-player` (hamur's own Media Player, no shadcn item, Base UI ID as slug) takes React's
names and classes; the six buttons take `buttonVariants`' `variant` and `size`, and the
SeekButton's icon follows the sign of its `amount`.
`scheduler` (hamur's own Scheduler, no shadcn item, Base UI ID as slug) takes React's names
and classes; the PrevButton, NextButton and TodayButton take `buttonVariants`' `variant` and `size`.
Map the Grid's lists with `<For keyed={false}>`: the model is rebuilt on every change (a grab draws
the Placeholder), and index keys keep the focused handle's element.

`mention-input` (hamur's own Mention Input, no shadcn item, Base UI ID as slug) takes React's
names and classes.

`segment-group` (hamur's own Segment Group, no shadcn item, Base UI ID as slug) takes React's
names and classes.

`transfer-list` (hamur's own Transfer List, no shadcn item, Base UI ID as slug) takes React's
names and classes; a List's function child reaches the Base UI part untouched, and the Action takes
`buttonVariants`' `variant` and `size`.

`attachment` (shadcn's item) and `file-upload` (hamur's own File Upload, Base UI ID as slug)
take React's names and classes; `FileUploadItem`'s `file` is passed explicitly, and a List's
function child reaches the Base UI part untouched, so it is called once per file.

`resizable` (shadcn's item on the Splitter) takes React's names and classes; `ResizableHandle` draws
its grip under `withHandle`.

`calendar` (shadcn's item on the Calendar) takes React's names and classes, with `CalendarContent`
(the header and grids; `months`, `buttonVariant`, `showOutsideDays`) beside shadcn's `Calendar` and
`CalendarDayButton`; `range-calendar` (`RangeCalendar`), `date-picker` and `date-range-picker` (Base
UI Next's own, Base UI IDs as slugs, one name per part) take React's names and classes. The pickers'
`Input` renders its segments, `Clear` and `Trigger` draw lucide's X and Calendar, `Separator` an en
dash and `Calendar` the calendar's content (`months` draws more than one month).
`calendar` and `range-calendar` draw the caption and the month and year grids when the Root is given
`views`. `month-calendar`, `month-range-calendar`, `year-calendar`, `year-range-calendar`,
`month-field`, `year-field`, `month-picker`, `month-range-picker`, `year-picker` and
`year-range-picker` (decision 70, Base UI IDs as slugs) take React's names and classes; a grid's
function child reaches the Base UI part untouched.

Tests: `test/solid` (`bunx vitest run --project ui-solid`); `parts.tsx` (`itRendersParts`) checks a
part's tag, `data-slot`, classes and `class` merge; `registry-app.test.tsx` installs every Solid
item into a blank app and type-checks it; `names.test.ts` checks that the Solid items are the React
ones. Types: `tsconfig.solid.json`
(`jsxImportSource: '@solidjs/web'`).
