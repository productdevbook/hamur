# angular

Thin Angular markup over `@hamur/ui-angular`: `<name>/<name>.ts`, standalone directives with
the selector prefix `ui` (`[uiButton]`) layered on the Base UI directives with `hostDirectives`.
Owner: angular-engineer. Rules: `docs/design/10-ui.md`.

```ts
import { Button } from '@/components/ui/button/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog/dialog'
```

```html
<ng-container uiDialog (openChange)="open = $event.open">
  <button uiDialogTrigger uiButton variant="outline">Edit profile</button>
  <ng-template uiDialogPortal>
    <div uiDialogOverlay></div>
    <div uiDialogContent class="sm:max-w-sm">
      <div uiDialogHeader>
        <h2 uiDialogTitle>Edit profile</h2>
        <p uiDialogDescription>Make changes to your profile.</p>
      </div>
      <div uiDialogFooter>
        <button uiDialogClose uiButton variant="outline">Cancel</button>
        <button uiButton>Save changes</button>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- Exported names, variant keys and `data-slot`s are React's and shadcn base-vega's
  (`test/angular/names.test.ts`). Each name is a directive class (`Button` selects `[uiButton]`,
  `DialogContent` selects `[uiDialogContent]`); `buttonVariants` is the shared `cva`.
- `variant`, `size` and `class` are signal inputs. `class` is merged with `cn` into the part's
  classes, so `class="h-12"` replaces the size's `h-9`, as `className` does in React. The Base UI
  inputs of the part pass through (`disabled`, `nativeButton`, `initialFocus`, `className` and
  `styleFn` for the function-of-state forms, …), and the root's outputs (`openChange`,
  `openChangeComplete`).
- `DialogContent` and `DialogFooter` are components with an attribute selector: their
  `showCloseButton` adds a close Button from their template (the content's corner `XIcon` button,
  on by default; the footer's outline "Close", off by default). The other parts are directives.
- React's `render={<Button />}` is a second directive on the element: `<button uiDialogTrigger
  uiButton>`. The part's `data-slot` stays (`dialog-trigger`), whichever order `imports` lists
  them in; `Button` reads the slot already on its element and writes `button` only when there is
  none.

Differences from the React and Vue items, all from what a directive cannot do:

- `DialogContent` is the popup only. A directive cannot render the portal and overlay around its
  host, so the template writes `<ng-template uiDialogPortal>` and `<div uiDialogOverlay>` itself.
- `Dialog` sits on an `ng-container` and has no `data-slot`, as `Dialog.Root` renders no element
  (Vue has none either). `DialogPortal` sits on an `ng-template`; the portal `div` is created by
  `@hamur/ui-angular`, so it has no `data-slot="dialog-portal"` (pass `[attrs]` for one).
- The selector attribute (`uibutton`) and a static input attribute (`variant="outline"`,
  `showclosebutton`) stay on the element, as Angular renders static attributes; bind
  (`[variant]="'outline'"`) to leave them out. The parts' own templates bind.
- The class attribute's order is not `cn`'s (Angular writes the classes one by one); the set is.

## Group 1, style only (BN-319)

Card, Badge, Alert, Skeleton, Table, Breadcrumb, Pagination, Kbd, Spinner, Empty, Item, Button
Group, Input Group and Aspect Ratio, with Separator, Input and Textarea, follow the same rules:
one directive per exported name, `ui` + the name as selector (`<div uiCard size="sm">`,
`<kbd uiKbd>`, `<li uiBreadcrumbItem>`), the element the React item renders written by the
template, `class` merged with `cn`, and React's props as inputs (`variant`, `size`, `orientation`,
`align`, `isActive`, `text`, `ratio`). Static attributes the React item renders (`role`,
`aria-label`, `aria-current`) are host attributes, so one written on the element replaces them
(`<svg uiSpinner aria-label="Saving">`).

```html
<div uiCard>
  <div uiCardHeader><div uiCardTitle>Invoices</div></div>
  <div uiCardContent>
    <div uiTable>
      <thead uiTableHeader>
        <tr uiTableRow>
          <th uiTableHead>Invoice</th>
        </tr>
      </thead>
    </div>
  </div>
</div>
<a uiBadge [variant]="'outline'" href="#inbox">Inbox</a>
<div uiButtonGroup>
  <button uiButton [variant]="'outline'">Copy</button>
  <div uiButtonGroupSeparator></div>
  <button uiButton [variant]="'outline'">Paste</button>
</div>
```

- `useRender` (Badge, Item, ButtonGroupText) comes from
  `@hamur/ui-angular/use-render`: its state gives `data-slot`, `data-variant` and `data-size`,
  and its props carry the `cn` classes. It merges the element's own attributes itself, so there is
  no `mergeProps` call. React's `render={<a />}` is the element the template writes:
  `<a uiItem href="/profile">`, `<label uiButtonGroupText for="url">`.
- A part that is another item extends that item's class (`ItemSeparator` and
  `ButtonGroupSeparator` extend `Separator`, `InputGroupInput` extends `Input`,
  `InputGroupTextarea` extends `Textarea`) and overrides
  `slot`, `partClass` or an input's default, so there is one `cn` over all the classes and the
  shared class string stays in the item that owns it. `Separator` extends the Base UI
  `Separator` (not a host directive) so `ButtonGroupSeparator` can make `vertical` its default.
  `PaginationLink` extends the Base UI `Button` with `nativeButton` false by default and takes the
  `buttonVariants` the button item exports; `PaginationPrevious` and `PaginationNext` extend it
  with their chevron and `text` in a template.
- Components with a template: `Table`, `Spinner`, `BreadcrumbSeparator` (the chevron is
  `<ng-content>`'s fallback, so content of its own replaces it), `BreadcrumbEllipsis`,
  `PaginationPrevious`, `PaginationNext`, `PaginationEllipsis`. The rest are directives.

Differences from the React items:

- `Table` sits on a `div`: a directive cannot wrap its host, so the host is the scrolling
  container (`data-slot="table-container"`) and the `<table>` is the component's, with the content
  projected into it. `class` reaches the table, as `className` does; other attributes stay on the
  container, where React passes them to the table.
- `Spinner` sits on the `svg` the template writes (`svg[uiSpinner]`) and draws its path into it.
- `ratio` takes a number or a static attribute (`ratio="1.5"`, `numberAttribute`).
- `InputGroupButton` is the Base UI Button as a host directive with the `buttonVariants` the
  button item exports, not a subclass of `Button`: its `size` is the group's (`xs`, `sm`,
  `icon-xs`, `icon-sm`), which Button's `size` input cannot narrow to. It takes `type` from the element (`type="submit"`), which the Base UI Button
  keeps; it has no `type` input.

## Group 2a, form controls (BN-320)

Label, Checkbox, Checkbox Group, Radio Group, Switch, Slider, Toggle, Toggle Group, Select,
Native Select, Combobox, Field and Number Field follow the same rules, each part over its
`@hamur/ui-angular` directive as a host directive, with that directive's inputs and outputs
passed through (`checked`, `defaultValue`, `(checkedChange)`, `(valueChange)`, …). There is no
`ControlValueAccessor`: `@hamur/ui-angular` has none, so `ngModel` and reactive forms are not
wired; use the inputs and outputs, or the hidden inputs the parts insert in a native `<form>`.

```html
<div uiField>
  <label uiFieldLabel>Email</label>
  <input uiInput />
  <p uiFieldDescription>We never share it.</p>
</div>
<ng-container uiSelect [items]="fruits">
  <button uiSelectTrigger><span uiSelectValue placeholder="Pick a fruit"></span></button>
  <ng-template hamurSelectPortal>
    <div uiSelectContent>
      <div uiSelectItem value="apple">Apple</div>
    </div>
  </ng-template>
</ng-container>
<ng-container uiCombobox [items]="fruits">
  <div uiComboboxInput placeholder="Fruit" showClear></div>
  <ng-template hamurComboboxPortal>
    <div uiComboboxContent>
      <div uiComboboxEmpty>No fruit found.</div>
      <div uiComboboxList>
        <ng-template uiComboboxCollection let-item>
          <div uiComboboxItem [value]="item">{{ item }}</div>
        </ng-template>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- Inner parts React renders itself are in the component's template: the checkbox and radio
  indicators, the switch thumb, the slider's control, track, range and thumbs (one per value, as
  React counts them), the select trigger's chevron (`hamurSelectIcon` on the `svg`), the item text
  and indicator, the scroll buttons and the list of `SelectContent`, the steppers' icons (the
  `<ng-content>` fallback, so content of their own replaces them), the chip's remove Button.
- A part that is another item extends that item's class: `FieldLabel` extends `Label` (with the
  Base UI field label as a host directive), `ToggleGroupItem` extends `Toggle` (it reads the
  group's variant, size and spacing from `inject(ToggleGroup)`, React's context of props),
  `ComboboxInput` extends `InputGroup` (its `class` input puts `w-auto` before the app's class).
  `FieldSeparator` draws the `Separator` item; the combobox's trigger and clear button are
  `InputGroupButton`s and the chip's remove button a `Button`, on the same element as the Base UI
  part, as React's `render` does.
- `Select` and `Combobox` sit on an `ng-container` (their roots render no element), and
  `ComboboxValue` too when it is bare text. `ComboboxCollection` is an `ng-template`
  (`let-item`), Base UI's collection; `ComboboxList` also takes its function `children`.
- Where React's item passes a prop before the app's, the part gives the hosted Base UI part that
  default with `provideDefaultInputs` (`@hamur/ui-angular`): `SelectContent`'s `sideOffset`
  4, `ComboboxContent`'s `align` `start` and `sideOffset` 6, `Slider`'s `thumbAlignment` `edge`.
  An input bound on the element wins.
- `useComboboxAnchor()` returns a `{ current }` holder; `<div uiComboboxChips [ref]="anchor">`
  fills it (and empties it when the chips go) and `<div uiComboboxContent [anchor]="anchor">` positions against it, as React's
  `ref={anchor}`. A template variable (`#chips`, `[anchor]="chips"`) does the same.

Differences from the React items, all from what a directive cannot do:

- `SelectContent` and `ComboboxContent` are the positioner (the host, with
  `selectContentPositionerClassName`) and the popup (in the template, `data-slot` and `class`).
  The portal must be an `ng-template`, so the app writes Base UI's
  (`<ng-template hamurSelectPortal>`, `<ng-template hamurComboboxPortal>`); React's item has no
  portal name to export. The popup's own inputs (`finalFocus`, `initialFocus`) are not passed.
- `NativeSelect` and `ComboboxInput` sit on the wrapper (`native-select-wrapper`, the input group),
  where React puts `className`; the `<select>` and `<input>` are the component's. The attributes
  React passes to them are inputs: `id`, `name`, `value`, `disabled`, `required` (Native Select;
  bind `[id]`, a static one also stays on the wrapper) and `placeholder`, `disabled` (Combobox
  Input). Other attributes stay on the wrapper. The select's `change` event bubbles to the host.
- `FieldSeparator` cannot tell from its inputs whether it has content, so it reads its content
  span: without content the span is hidden (`display: none`; React leaves it out) and
  `data-content` is `false`.
- `ComboboxValue` and `ComboboxCollection` have no `data-slot` (no element), as Base UI's value
  renders none in React either.

## Group 2b, overlays and menus (BN-321)

Alert Dialog, Sheet, Popover, Tooltip, Hover Card, Dropdown Menu, Context Menu, Menubar and
Navigation Menu follow the same rules, each part over its `@hamur/ui-angular` directive
(`alert-dialog`, `dialog` for Sheet, `popover`, `tooltip`, `preview-card` for Hover Card, `menu`,
`context-menu`, `menubar` with `menu`, `navigation-menu`) with its inputs and outputs passed
through.

```html
<ng-container uiDropdownMenu>
  <button uiDropdownMenuTrigger uiButton [variant]="'outline'">Open</button>
  <ng-template uiDropdownMenuPortal>
    <div uiDropdownMenuContent>
      <div uiDropdownMenuItem>Profile <span uiDropdownMenuShortcut>⌘P</span></div>
      <div uiDropdownMenuCheckboxItem [defaultChecked]="true">Status bar</div>
    </div>
  </ng-template>
</ng-container>
<ng-container uiPopover>
  <button uiPopoverTrigger uiButton [variant]="'outline'">Open</button>
  <ng-template hamurPopoverPortal>
    <div uiPopoverContent side="top">Set the dimensions for the layer.</div>
  </ng-template>
</ng-container>
<ng-container uiSheet>
  <button uiSheetTrigger uiButton [variant]="'outline'">Open</button>
  <ng-template hamurDialogPortal>
    <div uiSheetContent side="left"><h2 uiSheetTitle>Edit profile</h2></div>
  </ng-template>
</ng-container>
```

- The content parts of Popover, Tooltip, Hover Card, Dropdown Menu, Context Menu and Menubar are
  the Base UI positioner (the host, with the positioner classes) and the popup (in the template,
  `data-slot` and `class`), as `SelectContent`. React's placement defaults are the positioner's
  through `provideDefaultInputs` (`DropdownMenuContent` `align` `start` and `sideOffset` 4,
  `ContextMenuContent` `side` `right` and `alignOffset` 4, `MenubarContent` `alignOffset` -4 and
  `sideOffset` 8, the sub-menus `side` `right`, …), and `TooltipProvider`'s `delay` is React's 0.
  An input bound on the element wins.
- The portal is an `ng-template` the app writes: the item's own where React exports one
  (`uiAlertDialogPortal`, `uiDropdownMenuPortal`, `uiContextMenuPortal`, `uiMenubarPortal`, also
  around a sub-menu's content), Base UI's where it does not (`hamurPopoverPortal`,
  `hamurTooltipPortal`, `hamurPreviewCardPortal`, `hamurDialogPortal` for Sheet).
- `AlertDialogContent` is the popup only, as `DialogContent`: the template writes
  `<div uiAlertDialogOverlay>` before it. `SheetContent` renders its overlay itself, as React's
  item exports none: its template has the overlay and the popup (where `side`, `class`,
  `initialFocus` and `finalFocus` go) with the content and the corner close Button, and the host
  holds them with `display: contents`.
- `AlertDialogAction` extends the `Button` item (its `data-slot` is `alert-dialog-action`);
  `AlertDialogCancel` extends it too, with the Base UI close as a host directive and `outline` as
  its `variant` default.
- Menubar is built from the Dropdown Menu item, as in React: `MenubarMenu`, `MenubarGroup`,
  `MenubarPortal`, `MenubarTrigger`, `MenubarContent`, `MenubarItem`, `MenubarLabel`,
  `MenubarSeparator`, `MenubarShortcut`, `MenubarRadioGroup`, `MenubarSub`, `MenubarSubTrigger` and
  `MenubarSubContent` extend its parts, changing their `data-slot` and adding their classes after
  the dropdown menu's (`partClass`); the checkbox and radio items are their own, as in React.
  `DropdownMenuSubContent` extends `DropdownMenuContent`, and `ContextMenuSubContent` extends
  `ContextMenuContent` with `class` replacing its `shadow-lg`, as React's `className` does.
- `inset` writes `data-inset` only when it is set, `true` or `false`, as React's
  `data-inset={inset}`.
- `NavigationMenu` sits on the `nav` and renders, after its content, the Base UI portal with a
  `NavigationMenuPositioner` (its `align` input, `start` by default, goes there).
  `NavigationMenuPositioner` is the Base UI positioner with the popup and viewport in its
  template; the content moves into the viewport. `NavigationMenuIndicator` is the Base UI icon
  with its arrow (`<span uiNavigationMenuIndicator>` in a trigger), and `navigationMenuTriggerStyle`
  is the shared `cva`.

Differences from the React items, all from what a directive cannot do:

- The roots (`AlertDialog`, `Sheet`, `Popover`, `Tooltip`, `TooltipProvider`, `HoverCard`,
  `DropdownMenu`, `DropdownMenuSub`, `ContextMenu`, `ContextMenuSub`, `MenubarMenu`, `MenubarSub`)
  sit on an `ng-container` and have no `data-slot`, as their Base UI roots render no element.
  The portals sit on an `ng-template`; their `div` is the adapter's, without a `data-slot`.
- React's content parts render the portal themselves; here the app writes it, so a sub-menu's
  content needs its portal too (`<ng-template uiDropdownMenuPortal>` inside `uiDropdownMenuSub`).
- `NavigationMenuPositioner` is inside the portal `NavigationMenu` renders, so an app does not
  write it; React's renders its own portal.
- `SheetContent`'s host is an element without a box (`display: contents`) inside the portal;
  attributes other than its inputs stay on it, not on the popup.
- `MenubarSubTrigger`, `MenubarContent` and `MenubarSubContent` repeat the template of the part
  they extend (Angular does not inherit a component's template).

## Group 2c, disclosure and display (BN-322)

Accordion, Collapsible, Tabs, Avatar, Progress, Meter, Scroll Area and Toolbar follow the same
rules, each part over its `@hamur/ui-angular` directive (`accordion`, `collapsible`, `tabs`,
`avatar`, `progress`, `meter`, `scroll-area`, `toolbar`) with its inputs and outputs passed
through (`defaultValue`, `orientation`, `(valueChange)`, `(openChange)`, …). No part needed a
default from `provideDefaultInputs`: the defaults React's items write (`Tabs` `horizontal`,
`ScrollBar` `vertical`) are Base UI's own.

```html
<div uiAccordion>
  <div uiAccordionItem value="shipping">
    <h3 uiAccordionTrigger>Shipping</h3>
    <div uiAccordionContent>Ships in two days.</div>
  </div>
</div>
<div uiTabs defaultValue="account" orientation="vertical">
  <div uiTabsList [variant]="'line'">
    <button uiTabsTrigger value="account">Account</button>
  </div>
  <div uiTabsContent value="account">Account settings</div>
</div>
<div uiProgress [value]="40"><span uiProgressLabel>Upload</span><span uiProgressValue></span></div>
<div uiScrollArea class="h-72">
  <p>…</p>
  <div uiScrollBar orientation="horizontal"></div>
</div>
<div uiToolbar>
  <button uiToolbarButton>Bold</button>
  <div uiToolbarSeparator></div>
  <a uiToolbarLink href="/docs">Docs</a>
</div>
```

- Inner parts React renders itself are in the component's template: the accordion trigger's two
  lucide chevrons, the accordion panel's inner `<div>` (where `class` goes, as base-vega's), the
  progress and meter track and indicator after the content (their own `ProgressTrack` and
  `ProgressIndicator`, `MeterTrack` and `MeterIndicator`), the scroll area's viewport around the
  content with a vertical `ScrollBar` and the corner, the scrollbar's thumb.
- Collapsible has no classes, as in base-vega: its parts have no `class` input, so the element's
  own `class`, static or bound, is the part's.
- `ToolbarButton` and `ToolbarLink` take the `buttonVariants` the button item exports (`ghost` and
  `link` at `sm` by default); they do not extend `Button`, whose host directive is the Base UI
  Button rather than the toolbar's. `AvatarBadge`, `AvatarGroup` and `AvatarGroupCount` are plain
  directives, as base-vega's are plain elements.
- `ProgressValue` and `MeterValue` pass Base UI's `children` input, React's function children.

Differences from the React items, all from what a directive cannot do:

- `AccordionTrigger` sits on the heading (`<h3 uiAccordionTrigger>`): a directive cannot wrap its
  host, so the host is the Base UI header React's trigger renders around itself (with the header's
  classes), and the `<button>` is the component's, with the content projected into it. `class`,
  `disabled`, `id` and `nativeButton` reach the button, as React's props do; other attributes stay
  on the heading.
- A horizontal `ScrollBar` is written in the scroll area's content, as in React, so it is projected
  into the viewport, where React's children go too.

## Group 2d, other libraries' components (BN-323)

Toast, Drawer and Input OTP follow the same rules, each part over its `@hamur/ui-angular`
directive (`toast`, `drawer`, `otp-field`) with its inputs and outputs passed through (`length`,
`(valueComplete)`, `swipeDirection`, `snapPoints`, `(openChange)`, `toast`, …). Command is the
Base UI Autocomplete (`autocomplete`), its list inline.

```html
<div uiToaster></div>
<button uiButton (click)="toast.add({ title: 'Saved', type: 'success' })">Save</button>

<ng-container uiDrawer showSwipeHandle>
  <button uiDrawerTrigger uiButton [variant]="'outline'">Open</button>
  <ng-template uiDrawerPortal>
    <div uiDrawerContent>
      <div uiDrawerHeader><h2 uiDrawerTitle>Move goal</h2></div>
      <div uiDrawerFooter><button uiDrawerClose uiButton>Done</button></div>
    </div>
  </ng-template>
</ng-container>

<div uiInputOTP [length]="6">
  <div uiInputOTPGroup>
    <input uiInputOTPSlot /><input uiInputOTPSlot /><input uiInputOTPSlot />
  </div>
  <div uiInputOTPSeparator></div>
  <div uiInputOTPGroup>
    <input uiInputOTPSlot /><input uiInputOTPSlot /><input uiInputOTPSlot />
  </div>
</div>

<div uiCommand [items]="groups">
  <div uiCommandInput placeholder="Type a command or search..."></div>
  <div uiCommandEmpty>No results found.</div>
  <div uiCommandList>
    <ng-template let-group>
      <div uiCommandGroup [items]="group.items" [heading]="group.value">
        @for (item of group.items; track item) {
        <div uiCommandItem [value]="item">{{ item }}</div>
        }
      </div>
    </ng-template>
  </div>
</div>
```

- `toast` is the file's `createToastManager()`, so `toast.add({ title })` works from anywhere;
  `useToastManager` is Base UI's `injectToastManager` (call it from an injection context below a
  `ToastProvider`), and `createToastManager` is Base UI's. `ToastAction` and `ToastClose` extend
  the `Button` item with the Base UI action and close as host directives (`outline` `sm` and
  `ghost` `icon-sm` by default, as React's `render`); the close button's lucide `X` is the
  `<ng-content>` fallback. `Toaster` lists the toasts with an inner `ToastList` component, as
  React's file does, with the type icons in its template.
- `DrawerContent` reads the root's `modal`, `snapPoints` and `swipeDirection` from the Base UI
  root and `showSwipeHandle` from `inject(Drawer)` (React's context of props), with the root's
  defaults outside a `Drawer`.
- `InputOTPSlot` sits on an `<input>`; `InputOTPSeparator` is the Base UI separator with lucide's
  `Minus` in its template.
- `Command` is the Base UI Autocomplete root with `inline`, `open` and `autoHighlight="always"` as
  its defaults (`provideDefaultInputs`; a bound input wins), and the element React renders inside
  it. `CommandItem` renders its content, then lucide's check; `CommandInput` the Input Group with
  the input and lucide's search icon; `CommandGroup` the Base UI group label for `heading`.

Differences from the React items, all from what a directive cannot do:

- `Toaster` is an element without a box (`display: contents`): `<div uiToaster>`. Its host is the
  Base UI provider, with `toastManager` defaulting to `toast` (`provideDefaultInputs`) and
  `timeout` and `limit` passed through, so content written inside `uiToaster` is below the
  provider, as React's children. Its portal has `data-slot="toast-portal"` (through the portal's
  `attrs`); a `uiToastPortal` the app writes has none, as with Dialog.
- `ToastProvider` sits on an `ng-container`, `ToastPortal` and `DrawerPortal` on an
  `ng-template`; `Drawer` sits on an `ng-container` and has no `data-slot`.
- `DrawerContent`'s host is an element without a box inside the portal, as `SheetContent`: its
  template has the overlay (when modal), the viewport and the popup (where `class`,
  `initialFocus` and `finalFocus` go), the swipe handle and the Base UI content around the
  content. React's renders its own portal; here the app writes `<ng-template uiDrawerPortal>`.
- `Command`'s host is both the Base UI root and React's `data-slot="command"` element, as the
  root renders none. React's function child of `CommandList` is one `<ng-template let-group>` in
  it (rendered through the Base UI collection); items written in the list are projected.
- `CommandInput`'s host is the wrapper `div`; `class`, `placeholder` and `disabled` go to the
  input inside it, as React's props, and other attributes stay on the wrapper.
- `CommandDialog` (`<div uiCommandDialog [open]="open" (openChange)="…">`, no box) is the Base
  UI dialog root with the visually hidden header, and renders the portal, overlay and
  `DialogContent` around the content written inside it, as React's does; that content is created
  while the dialog is closed too.

## Group 2e, Form and Sidebar (BN-324)

Form is Base UI's Form and Field (`form`, `field`), with no form library: no `ControlValueAccessor`,
reactive forms or `ngModel`, as in group 2a. Sidebar is a composition of the Button, Input,
Separator, Sheet, Skeleton and Tooltip items whose open state lives in a Base UI Collapsible
(desktop) and the Sheet item's Dialog (mobile), as React's.

```html
<form uiForm [errors]="errors" (formSubmit)="save($event.values)">
  <div uiFormField uiFormItem name="username" [validate]="required">
    <label uiFormLabel>Username</label>
    <input uiInput />
    <p uiFormDescription>Your public display name.</p>
    <div uiFormMessage></div>
  </div>
  <button uiButton type="submit">Submit</button>
</form>

<div uiSidebarProvider>
  <div uiSidebar collapsible="icon">
    <div uiSidebarContent>
      <div uiSidebarGroup>
        <div uiSidebarGroupLabel>Application</div>
        <ul uiSidebarMenu>
          <li uiSidebarMenuItem>
            <a uiSidebarMenuButton tooltip="Home" href="/" [isActive]="true">Home</a>
          </li>
        </ul>
      </div>
    </div>
    <div uiSidebarRail></div>
  </div>
  <main uiSidebarInset><div uiSidebarTrigger></div></main>
</div>
```

- React's `render={<FormItem />}` on `FormField` is `uiFormItem` on the same element: the field's
  `data-slot` (`form-field`) stays, as `Button` keeps a part's slot, and the item's classes are
  the element's. `FormLabel` extends the `Label` item with the Base UI field label, as
  `FieldLabel`. `FormMessage` is Base UI's field error, so it leaves the document while the field
  is valid; it shows the `validate` message and the server's error from `Form`'s `errors`.
  `onFormSubmit` is the `(formSubmit)` output (`{ values, details }`). `useFormField` is dropped,
  as in React.
- `SidebarProvider` is the wrapper and the Base UI Collapsible root, open at first through
  `provideDefaultInputs` (`defaultOpen` true; `[defaultOpen]="false"` or `open` with
  `(openChange)` win). The widths are static host styles, so a `style` written on the element
  replaces them. `useSidebar()` returns `state`, `open` and `isMobile` as signals (call it from an
  injection context below the provider); `isMobile` is `useMediaQuery` from
  `@hamur/ui-angular/unstable-use-media-query`. No `setOpen`, `toggleSidebar`, `openMobile`,
  shortcut or cookie, as in React.
- `Sidebar` reads `side`, `variant` and `collapsible` as inputs. Below 768px its template renders
  the Sheet item's root on a module-level `createDialogHandle()`, the overlay and the popup
  (`data-slot="sidebar"`, `data-mobile`, the Sheet classes then the sidebar's) with the hidden
  Sheet header, in `hamurDialogPortal`; `SidebarTrigger` and `SidebarRail` open it through the
  handle. `dir` is an input that reaches only the sheet, as React's.
- `SidebarInput` extends the `Input` item and `SidebarSeparator` the `Separator` item;
  `SidebarMenuSkeleton` draws Skeleton items, with `--skeleton-width` (70%) for base-vega's random
  width. `isActive` writes `data-active`, `size` writes `data-size`.

Differences from the React items, all from what a directive cannot do:

- `SidebarTrigger` and `SidebarRail` are elements without a box (`display: contents`):
  `<div uiSidebarTrigger>`. Their template renders the button, a Base UI Collapsible trigger on
  desktop and a Dialog trigger on the module's handle below the breakpoint, as React swaps them;
  a host directive cannot change with the media query. `class`, `variant` and `size` reach the
  trigger's Button; `(click)` on the host sees the click bubble; other attributes stay on the
  host.
- `Sidebar`'s host is the `data-slot="sidebar"` element with `collapsible="none"` and on
  desktop (where `class` goes to the container, as React's `className`; Angular also renders a
  static `class` on the host, so the host's binding sets those names `false` and they come off).
  Below the breakpoint the host has no box and no `data-slot`, and the content moves into the
  sheet. The content is created once and stays its declaration's child, so a `SheetClose` written
  in it does not find the sheet's Dialog root and throws Base UI's missing-root error; close the
  mobile sheet with `SidebarTrigger`, Escape or the overlay. The sheet has no close button
  (React's is in the document but hidden by `[&>button]:hidden`).
- `SidebarMenuButton` is two directives, exported together (`imports: [SidebarMenuButton]`
  imports both) and each on its own (`SidebarMenuButtonElement`, `SidebarMenuButtonWithTooltip`):
  a consumer's `ngc` imports the directives its template matches, and fails with NG3004 for a
  class the file does not export. A part that is a tuple of classes exports its members too
  (`test/angular/names.test.ts`). The two are not shadcn names; import the tuple. Without
  `tooltip`, a plain element; with `tooltip`, the element is also a Base UI Tooltip root and
  trigger, and the template renders the `TooltipContent` item in `hamurTooltipPortal` (`side`
  `right`, `align` `center`), inside an element that is `hidden` unless the sidebar is collapsed
  on desktop. React sets `hidden` on the popup; the `TooltipContent`
  item takes no `hidden` input, and its positioner writes its own. `tooltip` is a string or
  `{ children, side, sideOffset, align, alignOffset, class }`.
- `Form` is on the `<form>`, `FormField` on the item's element; `FormControl` is Base UI's field
  control on the element written (`<input uiFormControl>`), not a slot around its child.

## Group 3, libraries (BN-325 to BN-327)

Data Table, Carousel and Chart follow the same rules, each on the library React's item pins, in
its Angular form, listed in `registry.ts` with their Angular dependencies.
`test/angular/group3-app.test.ts` places the emitted items with an app file each in
`dist/app/angular-group3` and type-checks them with `ngc`; `registry-app.test.ts` covers their
files with every other item's.

### Data Table (BN-325)

TanStack Table on `@tanstack/angular-table@9.3.1`, which is signal-based and works zoneless with
no change of its own: its store's atoms are Angular signals, so a template that reads the table
(`table().getRowModel()`) updates when its state changes.

```ts
import { flexRenderComponent } from '@tanstack/angular-table'
import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
} from '@/components/ui/data-table/data-table'

const helper = createDataTableColumnHelper<Payment>()
const columns = helper.columns([
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('email', {
    header: ({ column }) =>
      flexRenderComponent(DataTableColumnHeader, { inputs: { column, title: 'Email' } }),
  }),
])

@Component({
  imports: [DataTable, DataTablePagination, DataTableViewOptions, Input],
  template: `
    <input
      uiInput
      [value]="$any(table.getColumn('email')?.getFilterValue()) ?? ''"
      (input)="table.getColumn('email')?.setFilterValue($any($event.target).value)"
    />
    <div uiDataTableViewOptions [table]="table"></div>
    <div uiDataTable [table]="table" rowHeader="email" aria-label="Payments"></div>
    <div uiDataTablePagination [table]="table"></div>
  `,
})
class Payments {
  readonly table = useDataTable(() => ({ columns, data }))
}
```

- The file calls TanStack's `createTableHook` once at module scope with React's five features and
  row models; `useDataTable` is its `injectAppTable` and `createDataTableColumnHelper` its
  `createAppColumnHelper`, under React's names. `useDataTable` takes a function of the options
  (TanStack re-reads it when a signal it reads changes) and is called in an injection context, a
  field initializer; React's takes the options object.
- `DataTable`, `DataTablePagination` and `DataTableViewOptions` take the `table` as an input.
  `DataTablePagination`'s controls are a `nav hamurPaginationRoot`, its page buttons
  `button hamurPaginationNext uiButton` (and First, Previous, Last) from
  `@hamur/ui-angular/pagination`.
  Headers and cells are TanStack's `FlexRender` (`*flexRenderHeader`, `*flexRenderCell`): a string,
  or a component from `flexRenderComponent`, React's JSX in a column's `header` or `cell`. A
  selection column is `flexRenderComponent(DataTableSelectAllCheckbox)` and
  `flexRenderComponent(DataTableRowCheckbox)`: components over the headless checkboxes, which
  find their row through the injector `FlexRender` creates them with.
- `DataTable` (0.1.2) is `table hamurDataTableRoot` in table mode inside its template, `sort` and
  `value` computed from TanStack's atoms and written back from `(sortChange)` and
  `(valueChange)`. `rowHeader` names the column of the row headers; `aria-label` and
  `aria-labelledby` are inputs that reach the table and are removed from the host `div`.
- `DataTableColumnHeader` is a component (`flexRenderComponent` needs one) with `column` and
  `title` inputs. `column` is typed as the five methods the header calls: `flexRenderComponent`
  cannot infer a component's type parameters, and TanStack's `Column` is invariant in its row
  type, so React's generic `column` prop would reject every typed column.
- The page-size select is the Select item with number values in `hamurSelectPortal`, its
  `(valueChange)` calling `table().setPageSize`; the menus are the Dropdown Menu item, each item's
  `(click)` calling the column's API. No state or listener of the file's own.

Differences from the React item, all from what a directive cannot do:

- `DataTableViewOptions` is an element without a box (`display: contents`):
  `<div uiDataTableViewOptions [table]="table">`. React's renders no element of its own; the
  trigger Button and the menu are in the template, so the trigger's `ml-auto` still reaches the
  toolbar's flex row.

### Carousel (BN-326)

The headless Carousel of `@hamur/ui-angular/carousel` (decision 15 of
`docs/design/log/carousel.md`), with no Embla.

```html
<div uiCarousel aria-label="Numbers" [loop]="true" (setApi)="api = $event" class="w-full max-w-xs">
  <div uiCarouselContent>
    @for (slide of slides; track slide) {
    <div uiCarouselItem class="basis-1/2">{{ slide }}</div>
    }
  </div>
  <button uiCarouselPrevious></button>
  <button uiCarouselNext></button>
</div>
```

- `uiCarousel` has the Root as a host directive, with its inputs (`loop`, `align`, `defaultValue`,
  `slidesPerMove`, `snapType`, `orientation`, `autoplay`, …) and outputs, and `mouseDrag` on by
  default (`provideDefaultInputs(CarouselRoot, { mouseDrag: true })`; a bound input wins). A host
  directive cannot map an object onto inputs, so shadcn's `opts` is gone, as is `plugins`: set the
  inputs. `(setApi)` is emitted with the API in a microtask after the directive is created: `value`,
  `pageCount`, `on` and `off` for `select` and `settle`, and the Root's actions (`scrollTo`, `next`,
  `previous`, `play`, `stop`) when `[actionsRef]` is bound to a `{ current: null }` object that the
  Root fills (the Root no longer exposes a controller). `value` and `pageCount` are getters, not signals.
- `useCarousel()` is `inject(Carousel)` with React's error outside one (call it in an injection
  context below `uiCarousel`). It returns the `Carousel` directive: `orientation` is the Root's input
  signal, `api` the API, and `scrollPrev()` and `scrollNext()` are methods.
- `uiCarouselContent` is the Viewport (the scroller; `class` is on it), `uiCarouselItem` the Slide.
  `CarouselPrevious`, `CarouselNext` and the new `CarouselAutoplayControl` have the headless button
  as a host directive and extend the `Button` item (`outline` `icon-sm` by default, their own
  `data-slot`), with the icon and a visually hidden label in their template. The input `disabled`
  and the like reach the Button item's headless button.
- The headless Root gained `ɵdefaultInputs` for `mouseDrag` (its input is `undefined` until bound),
  and `@hamur/ui-angular/carousel` exports `provideDefaultInputs`, as Popover's does.

### Chart (BN-327)

Unovis on `@unovis/angular@1.7.1` and `@unovis/ts@1.7.1`, as React's on `@unovis/react`: Base UI
Tooltip triggers in a Base UI Toolbar over the plot, a visually hidden table of the data, a legend
for two or more series, and the fixed margin and x range.

```html
<div uiChartContainer [config]="config" [data]="data" index="month">
  <vis-grouped-bar [x]="x" [y]="y" [color]="colors"></vis-grouped-bar>
  <vis-axis type="x" [tickValues]="ticks" [tickFormat]="month"></vis-axis>
  <div uiChartTooltip><div uiChartTooltipContent indicator="dashed"></div></div>
  <div uiChartLegend verticalAlign="top"></div>
</div>
```

- `ChartContainer` is Unovis's `VisXYContainerComponent` extended with its own template. It finds
  the marks with Unovis's own content query, so they have to be direct children of the
  `uiChartContainer` element. It is started, updated and destroyed by Unovis's own hooks. Its
  `getConfig()` adds React's margin (`margin` sides over 8, 12, 24, 40), `autoMargin: false`,
  `xDomain` of `[-0.5, n - 0.5]` and no side bleed. The file has no hook of its own. The app imports
  the Unovis modules of its marks (`VisGroupedBarModule`, `VisAxisModule`, ...).
- `config`, `index` and `id` are signal inputs. `data` and `margin` are Unovis's plain `@Input`s,
  so the container binds `data` to a small directive in its template (`[uiChartData]`), which the
  parts read as the signal `rows`. Without it, a tooltip outside the container's view would not
  see new data in a zoneless app.
- `ChartTooltip`'s host is the Toolbar (`hostDirectives`: `ToolbarRoot` and `TooltipRoot`), with
  one `hamurToolbarButton hamurTooltipTrigger` per datum and the portal, positioner (`side` top,
  `sideOffset` 8) and popup in its template. `cursor` and `aria-label` (default "Chart data") are
  inputs.
- React's `content={<ChartTooltipContent ... />}` and `content={<ChartLegendContent ... />}` are a
  `uiChartTooltipContent` or `uiChartLegendContent` child. Without one, a default is rendered
  (`ng-content` fallback). The content reads `active`, `payload` and `label` (tooltip) or `payload`
  and `verticalAlign` (legend) from its parent, unless they are bound.
- `useChart()` is `inject(ChartContainer)`, with React's error outside one. It is the file's own,
  not exported, as in React's and shadcn's (the names test holds the exports to theirs).

Differences from the React item:

- The `<style>` with the `--color-<key>` variables is added by `[hamurRef]` in `ChartStyle` (a
  hidden element in the container), because Angular strips `<style>` from templates and
  `bypassSecurityTrustHtml` would need `@angular/platform-browser`, which the registry does not take
  as a peer. It is therefore added in the browser only, not in server-rendered HTML; the chart
  itself is drawn only in the browser too.
- `ChartTooltipContent`, `ChartLegendContent` and `ChartLegend` have `display: contents` hosts
  and render nothing while inactive or with fewer than two series, where React's return `null`.
  The legend content's parent element is therefore the `uiChartLegend` host, not the chart.
- `label` in the config is a string, and `icon` is a component type (rendered with
  `NgComponentOutlet`). `formatter` and `labelFormatter` return text, not nodes.
- Unovis's other container inputs (`yDomain`, `duration`, ...) can be bound as on
  `vis-xy-container`. `autoMargin`, `xDomain` and `bleed` are always the chart's.
- The tests run in jsdom only (there is no Chromium project for the Angular items). They check
  that Unovis gets the marks and the config, but not the drawn bars or their positions, which
  React's browser tests measure.

## Rating and Rating Display

`rating` (`uiRating`, `uiRatingItem`, `uiRatingClear`, `uiRatingValue`) and `rating-display`
(`uiRatingDisplay`, `uiRatingDisplayItem`) are hamur's own components, with no shadcn item
and Base UI IDs as slugs, over `@hamur/ui-angular/rating` and `/rating-display` with every
input and output passed through. `uiRatingItem` and `uiRatingDisplayItem` are components whose
template is lucide's Star twice (the filled copy cut at `--rating-item-fill`) as `<ng-content>`'s
fallback; `uiRatingClear`'s fallback is lucide's X, which keeps Base UI's `labels.clear` name.

## Attachment and File Upload

`attachment` (`uiAttachment`, `uiAttachmentMedia`, `uiAttachmentContent`, `uiAttachmentTitle`,
`uiAttachmentDescription`, `uiAttachmentActions`, `uiAttachmentAction`, `uiAttachmentTrigger`,
`uiAttachmentGroup`) is shadcn's item; `uiAttachmentAction` puts the Base UI Angular Button on the
host with `buttonVariants` (ghost, `icon-xs`), and `uiAttachmentTrigger` writes `type="button"` on
a `button` that has no `type`. `file-upload` (`uiFileUpload`, `uiFileUploadDropzone`,
`uiFileUploadTrigger`, `uiFileUploadList`, `uiFileUploadItem`, `uiFileUploadItemPreview`,
`uiFileUploadItemName`, `uiFileUploadItemSize`, `uiFileUploadItemError`, `uiFileUploadItemRemove`,
`uiFileUploadClear`) is hamur's own, over `@hamur/ui-angular/file-upload` with every
input and output passed through. `uiFileUploadList` is exported as `uiFileUploadList` with the Base
UI list's `files()`: `@for (file of list.files(); track file)`. The Dropzone's template is lucide's
Upload and a default text as `<ng-content>`'s fallback; ItemRemove's is lucide's X and Clear's
lucide's Trash 2, which keep Base UI's `labels.remove` and `labels.clear` names.

## Color Picker, Color Swatch and Color Swatch Picker

`color-picker` (`uiColorPicker`, `uiColorPickerTrigger`, `uiColorPickerPortal`,
`uiColorPickerPositioner`, `uiColorPickerPopup`, `uiColorPickerClose`, `uiColorPickerArea`,
`uiColorPickerAreaThumb`, `uiColorPickerChannelSlider`, `uiColorPickerChannelSliderThumb`,
`uiColorPickerWheel`, `uiColorPickerWheelThumb`, `uiColorPickerInput`,
`uiColorPickerChannelInput`, `uiColorPickerSwatch`, `uiColorPickerValue`,
`uiColorPickerEyeDropper`), `color-swatch` (`uiColorSwatch`) and `color-swatch-picker`
(`uiColorSwatchPicker`, `uiColorSwatchPickerItem`) are hamur's own components, with no
shadcn item and Base UI IDs as slugs, over `@hamur/ui-angular/color-picker`, `/color-swatch`
and `/color-swatch-picker` with every input and output passed through. The popup is written as
`<ng-template uiColorPickerPortal>` around `uiColorPickerPositioner` (`sideOffset` 4 unless bound)
and `uiColorPickerPopup`. `uiColorPickerTrigger`, `uiColorPickerClose` and
`uiColorPickerEyeDropper` take the `buttonVariants` the button item exports (outline; sm for Close,
icon for EyeDropper). The Trigger is a component whose template is a swatch of the color before
`<ng-content>`; Close's fallback content is "Done" and EyeDropper's is lucide's Pipette, which
keeps Base UI's `labels.eyeDropper` name. The thumbs create their range inputs themselves.

## Tree and Tree Select

`tree` (`uiTree`, `uiTreeItem`, `uiTreeItemContent`, `uiTreeItemToggle`, `uiTreeItemIndicator`,
`uiTreeItemText`, `uiTreeGroup`, `uiTreeEmpty`) and `tree-select` (`uiTreeSelect` on an
`ng-container`, `uiTreeSelectTrigger`, `uiTreeSelectValue`, `uiTreeSelectIcon`, `uiTreeSelectClear`,
`uiTreeSelectPortal` on an `ng-template`, `uiTreeSelectBackdrop`, `uiTreeSelectPositioner`,
`uiTreeSelectPopup`, `uiTreeSelectArrow`, `uiTreeSelectInput`, `uiTreeSelectTree`, the item parts
`uiTreeSelectItem` to `uiTreeSelectGroup`, `uiTreeSelectEmpty`, `uiTreeSelectStatus`) are Base UI
Next's own, over `@hamur/ui-angular/tree` and `/tree-select` with every input and output passed
through. The toggles' template is lucide's Chevron Right as `<ng-content>`'s fallback, the
indicators' its Check and Minus, `uiTreeSelectIcon`'s its Chevron Down (the trigger's template puts
it after the content) and `uiTreeSelectClear`'s its X; the Clear writes `aria-label="Clear"` on its
host, which an `aria-label` written on the element replaces. `uiTreeSelectPositioner` has
`sideOffset` 4 unless bound.

## Grid List

`grid-list` (`uiGridList`, `uiGridListItem`, `uiGridListItemContent`, `uiGridListItemText`,
`uiGridListItemDescription`, `uiGridListItemIndicator`, `uiGridListItemHandle`, `uiGridListGroup`,
`uiGridListGroupLabel`, `uiGridListEmpty`) is hamur's own, over
`@hamur/ui-angular/grid-list` with every input and output passed through (an Item's `onAction`
is an input there). The indicator's template is lucide's Check as `<ng-content>`'s fallback and
the handle's its Grip Vertical.

## Resizable

`resizable` (`uiResizablePanelGroup`, `uiResizablePanel`, `uiResizableHandle`) is shadcn's item on
`@hamur/ui-angular/splitter` with every input and output passed through (`valueChange` and
`valueCommitted` in place of shadcn's `onLayoutChange` and `onLayoutChanged`). `uiResizableHandle` is
a component: its template draws the grip while `withHandle` is set.

## Calendar, Range Calendar, Date Picker and Date Range Picker

`calendar` (`uiCalendar`, `uiCalendarContent`, `uiCalendarDayButton`) is shadcn's item on
`@hamur/ui-angular/calendar` with every input and output passed through (`valueChange` and
`visibleMonthChange` in place of `onSelect` and `onMonthChange`). `uiCalendar` is a component: the
element carries the Root, and its template draws the header and the grids (`uiCalendarContent`,
`months` its `visibleMonths`, `buttonVariant` and `showOutsideDays`) as `<ng-content>`'s fallback, so
content written inside it replaces them. `uiCalendarDayButton` is the headless Day drawn as
`buttonVariants` ghost icon; `uiCalendarContent` is not in base-vega.

`range-calendar` (`uiRangeCalendar`) is hamur's own, with the Calendar's content and classes on
the range Root. `date-picker` (`uiDatePicker`, `uiDatePickerControl`, `uiDatePickerInput`,
`uiDatePickerSegment`, `uiDatePickerClear`, `uiDatePickerTrigger`, `uiDatePickerPortal`,
`uiDatePickerPositioner`, `uiDatePickerPopup`, `uiDatePickerCalendar`, `uiDatePickerPreset`,
`uiDatePickerClose`) and `date-range-picker` (the same under `uiDateRangePicker`, with
`uiDateRangePickerSeparator`) are hamur's own, one name per Base UI part, over
`@hamur/ui-angular/date-picker` and `/date-range-picker`. `uiDatePicker` sits on an
`ng-container`. The inputs draw their segments, the clear button its X, the trigger lucide's
Calendar, the separator an en dash and `uiDatePickerCalendar` the Calendar's content, each as
`<ng-content>`'s fallback. A range input is the primitive's pair: `uiDateRangePickerInput` wraps the
`hamurDateFieldInput` it draws itself. `uiDatePickerPositioner` is aligned to the start with `sideOffset`
4 unless bound.

`uiCalendar` and `uiRangeCalendar` also pass `views`, `view`, `defaultView`, `columns`,
`yearsPerPage` and `viewChange` through, and with `views` their content draws the caption, a
`uiCalendarViewTrigger`, and `uiCalendarMonthGrid` and `uiCalendarYearGrid` with `uiCalendarMonth`
and `uiCalendarYear` in their cells.

## Month and Year Calendars, Fields and Pickers

`month-calendar` (`uiMonthCalendar`, `uiMonthCalendarContent` and one `uiMonthCalendar<Part>` per
Base UI part), `year-calendar` (the same under `uiYearCalendar`), `month-range-calendar`
(`uiMonthRangeCalendar`), `year-range-calendar` (`uiYearRangeCalendar`), `month-field` and
`year-field` (as `uiTimeField…`), and `month-picker`, `month-range-picker`, `year-picker` and
`year-range-picker` (as `uiDatePicker…` and `uiDateRangePicker…`) are hamur's own (decision
70), over `@hamur/ui-angular/<id>` with every input and output passed through. The calendars
are components whose template is `<ng-content>`'s fallback; the grids render their rows only in
their view. The pickers' Calendar draws `uiMonthCalendarContent` (with the Root's `visibleYears`) or
`uiYearCalendarContent`.

## Date Field, Time Field, Date Time Field and Listbox

`date-field`, `time-field` and `date-time-field` (`uiDateField`, `uiDateFieldInput`,
`uiDateFieldSegment`, `uiDateFieldClear`, and the same under `uiTimeField…` and `uiDateTimeField…`)
and `listbox` (`uiListbox`, `uiListboxItem`, `uiListboxItemText`, `uiListboxItemIndicator`,
`uiListboxGroup`, `uiListboxGroupLabel`, `uiListboxSeparator`, `uiListboxEmpty`) are hamur's
own, over `@hamur/ui-angular/date-field`, `time-field`, `date-time-field` and `listbox` with every
input and output passed through. A field's Input is a component: left empty it renders every segment
itself, an `input` or a `span` of `uiDateFieldSegment`, in the locale's order, and its own content
replaces them. Clear's template is lucide's X and the indicator's lucide's Check, both as
`<ng-content>`'s fallback.

## Stepper

`stepper` (`uiStepper`, `uiStepperList`, `uiStepperItem`, `uiStepperTrigger`, `uiStepperIndicator`,
`uiStepperTitle`, `uiStepperDescription`, `uiStepperSeparator`, `uiStepperPanel`,
`uiStepperPrevious`, `uiStepperNext`, `uiStepperValue`) is hamur's own, over
`@hamur/ui-angular/stepper` with every input and output passed through. The indicator is a
component whose template is the step's number with lucide's Check and X as `<ng-content>`'s
fallback; `uiStepperPrevious` and `uiStepperNext` take `buttonVariants`' `variant` (`outline`,
`default`) and `size`.

## Password Input

`password-input` (`uiPasswordInput`, `uiPasswordInputInput`, `uiPasswordInputToggle`,
`uiPasswordInputIndicator`) is hamur's own, over `@hamur/ui-angular/password-input` with
every input and output passed through. `uiPasswordInputIndicator` is a component whose template is
lucide's Eye and EyeOff as `<ng-content>`'s fallback, and `uiPasswordInputToggle` one whose fallback
is the indicator; it takes `buttonVariants`' `variant` (`ghost`) and `size` (`icon-xs`).

## Masked Input

`masked-input` (`uiMaskedInput`, `uiMaskedInputInput`, `uiMaskedInputGuide`) is hamur's own,
over `@hamur/ui-angular/masked-input` with every input and output passed through.
`uiMaskedInputGuide` is exported as `uiMaskedInputGuide` with the base part's `typed()` and
`remaining()`, so content given to the Guide can draw the template another way.

## Currency Input

`currency-input` (`uiCurrencyInput`, `uiCurrencyInputInput`, `uiCurrencyInputSymbol`) is Base UI
Next's own, over `@hamur/ui-angular/currency-input` with every input and output passed through.
`uiCurrencyInputSymbol` is exported as `uiCurrencyInputSymbol` with the base part's `symbol()` and
`side()`, so content given to the Symbol can draw the currency another way.

## Textarea Autosize

`textarea-autosize` (`uiTextareaAutosize`) is hamur's own, over
`@hamur/ui-angular/textarea-autosize` with every input and output passed through. It is
exported as `uiTextareaAutosize` with the base part's `updateHeight()`, which sizes the textarea
again after its value was written from script.

## Week Calendar and Week Picker

`week-calendar` (`uiWeekCalendar`, `uiWeekCalendarContent` and one `uiWeekCalendar<Part>` per part)
and `week-picker` (`uiWeekPicker`, on an `ng-container`, and `uiWeekPicker<Part>`) are Base UI
Next's own, over `@hamur/ui-angular/week-calendar` and `@hamur/ui-angular/week-picker` with
every input and output passed through. `uiWeekCalendarGrid` is exported as `uiWeekCalendarGrid`
with the base part's `grid()`, `weeks()` and `weekdays()`, so a template can draw the rows itself;
the popup is written as `<ng-template uiWeekPickerPortal>` > `uiWeekPickerPositioner` >
`uiWeekPickerPopup`.

## Sortable List

`sortable-list` (`uiSortableList`, `uiSortableListList`, `uiSortableListItem`, `uiSortableListHandle`,
`uiSortableListMoveButton`) is hamur's own, over `@hamur/ui-angular/sortable-list` with
every input and output passed through. `uiSortableListList` is exported as `uiSortableListList` with
`items()`, the Root's value: `@for (item of list.items(); track item)`. The Handle and the
MoveButton draw their icons when given no content.

## Search Field

`search-field` (`uiSearchField`, `uiSearchFieldInput`, `uiSearchFieldIcon`, `uiSearchFieldClear`) is
hamur's own, over `@hamur/ui-angular/search-field` with every input and output passed
through. `onSearch` is a function input on `uiSearchField`, not an output: `[onSearch]="search"`. The
Icon and the Clear are components whose template is lucide's Search or X as `<ng-content>`'s fallback;
the Clear takes `buttonVariants`' `variant` (`ghost`) and `size` (`icon-xs`).

## Cascader

`cascader` (`uiCascader` on an `ng-container`, `uiCascaderLabel`, `uiCascaderTrigger`,
`uiCascaderValue`, `uiCascaderIcon`, `uiCascaderClear`, `uiCascaderPortal` on an `ng-template`,
`uiCascaderBackdrop`, `uiCascaderPositioner`, `uiCascaderPopup`, `uiCascaderArrow`,
`uiCascaderInput`, `uiCascaderColumns`, `uiCascaderColumn`, `uiCascaderItem`, `uiCascaderItemText`,
`uiCascaderItemIndicator`, `uiCascaderItemIcon`, `uiCascaderEmpty`, `uiCascaderStatus`) is Base UI
Next's own, over `@hamur/ui-angular/cascader` with every input and output passed through;
`onItemHighlighted` is a function input. `uiCascaderColumns` exports `columns()`
(`#columns="uiCascaderColumns"`), which the template renders with `@for`, and each column's `items`
the same way. The Icon, ItemIcon, ItemIndicator and Clear are components whose template is lucide's
Chevron Down, Chevron Right, Check and Minus, or X as `<ng-content>`'s fallback; the Clear takes
`buttonVariants`' `variant` (`ghost`) and `size` (`icon-sm`), and the Positioner's `sideOffset` is 4.

## Image Cropper

`image-cropper` (`uiImageCropper`, `uiImageCropperViewport`, `uiImageCropperImage`,
`uiImageCropperArea`, `uiImageCropperHandle`, `uiImageCropperGrid`, `uiImageCropperStatus`) is Base UI
Next's own, over `@hamur/ui-angular/image-cropper` with every input and output passed through.
`valueChange` and `valueCommitted` emit `{ value, details }`, `zoomChange` `{ zoom, details }`,
`rotationChange` `{ rotation, details }` and `flipChange` `{ flip, details }`; `actionsRef` is an input
whose `current` the Root fills. The Area is in the document once the image is measured, and the Handles
take `position` as an input.

## Signature Pad

`signature-pad` (`uiSignaturePad`, `uiSignaturePadControl`, `uiSignaturePadStrokes`,
`uiSignaturePadGuide`, `uiSignaturePadUndo`, `uiSignaturePadRedo`, `uiSignaturePadClear`) is Base UI
Next's own, over `@hamur/ui-angular/signature-pad` with every input and output passed through.
`valueChange` emits `{ value, details }`; `actionsRef` is an input whose `current` the Root fills.
Put `uiSignaturePadStrokes` on an `svg` inside the Control. Undo, Redo and Clear are components whose
template is lucide's Undo 2, Redo 2 or Eraser as `<ng-content>`'s fallback, taking `buttonVariants`'
`variant` (`ghost`) and `size` (`icon-xs`).

## Focus Trap

`focus-trap` (`uiFocusTrap`) is hamur's own, over `@hamur/ui-angular/focus-trap` with
every input and output passed through. `activeChange` emits `{ active, details }`; `inside`,
`initialFocus` and `finalFocus` take elements or `{ current }` refs.

## Meter Group and Progress Group

`meter-group` (`uiMeterGroup`, `uiMeterGroupLabel`, `uiMeterGroupValue`, `uiMeterGroupTrack`,
`uiMeterGroupIndicator`, `uiMeterGroupItem`, `uiMeterGroupItemLabel`, `uiMeterGroupItemValue`) and
`progress-group` (`uiProgressGroup` and the same parts) are hamur's own, over
`@hamur/ui-angular/meter-group` and `@hamur/ui-angular/progress-group` with every input
passed through. `uiMeterGroupItemLabel` and `uiMeterGroupItemValue` are Meter's (Progress's) Label and
Value under the group's names; put them inside a `uiMeterGroupItem`.

## Angle Slider

`angle-slider` (`uiAngleSlider`, `uiAngleSliderLabel`, `uiAngleSliderControl`,
`uiAngleSliderIndicator`, `uiAngleSliderMarker`, `uiAngleSliderThumb`, `uiAngleSliderValue`) is Base
UI Next's own, over `@hamur/ui-angular/angle-slider` with every input and output passed through.
Put the indicator, the markers, the value (an `<output>`) and the thumb inside `uiAngleSliderControl`.

## Clipboard

`clipboard` (`uiClipboard`, `uiClipboardLabel`, `uiClipboardInput`, `uiClipboardValue`,
`uiClipboardTrigger`, `uiClipboardIndicator`) is hamur's own, over
`@hamur/ui-angular/clipboard` with every input and output passed through; `uiClipboardTrigger`
takes `buttonVariants`' `variant` and `size` (`outline`, `icon`). Put a `<span uiClipboardIndicator>`
inside the trigger: it has no `render`, so its lucide Copy, Check and X are picked with CSS on its
`data-copied` and `data-failed`; content of its own replaces them.

## QR Code

`qr-code` (`uiQrCode`, `uiQrCodeFrame`, `uiQrCodePattern`, `uiQrCodeOverlay`,
`uiQrCodeDownloadTrigger`) is hamur's own, over `@hamur/ui-angular/qr-code` with every
input passed through; `uiQrCodeDownloadTrigger` takes `buttonVariants`' `variant` and `size`
(`outline`, `default`). Put a `<path uiQrCodePattern />` inside an `<svg uiQrCodeFrame>`, and the
logo inside a `<div uiQrCodeOverlay>`.

## Timer

`timer` (`uiTimer`, `uiTimerLabel`, `uiTimerValue`, `uiTimerSegment`, `uiTimerSegmentLabel`,
`uiTimerSeparator`, `uiTimerTrigger`) is hamur's own, over `@hamur/ui-angular/timer`
with every input and output passed through; `uiTimerTrigger` takes `buttonVariants`' `variant` and
`size` (`outline`, `icon`). Put the Value on a `<time uiTimerValue>` and each Trigger on a
`<button uiTimerTrigger action="toggle">`: lucide's Play, Pause and RotateCcw are picked with CSS
on its `data-action` and status; content of its own replaces them.

## Floating Panel

`floating-panel` (`uiFloatingPanel`, `uiFloatingPanelTrigger`, `uiFloatingPanelPortal`,
`uiFloatingPanelPopup`, `uiFloatingPanelDragHandle`, `uiFloatingPanelTitle`,
`uiFloatingPanelDescription`, `uiFloatingPanelBody`, `uiFloatingPanelMinimize`,
`uiFloatingPanelMaximize`, `uiFloatingPanelClose`, `uiFloatingPanelResizeHandle`) is hamur's
own, over `@hamur/ui-angular/floating-panel` with every input and output passed through
(`positionChange`, `sizeChange`, `stageChange` and the committed outputs among them). Put the Root
on an `<ng-container uiFloatingPanel>` and the Portal on an `<ng-template uiFloatingPanelPortal>`;
Minimize, Maximize and Close take `buttonVariants`' `variant` and `size` (`ghost`, `icon-xs`), and
their lucide icons, like the ResizeHandle's grip, are replaced by content of their own.

## Marquee

`marquee` (`uiMarquee`, `uiMarqueePlayControl`, `uiMarqueeViewport`, `uiMarqueeContent`,
`uiMarqueeContentElement`) is hamur's own, over `@hamur/ui-angular/marquee` with every
input and output passed through; `uiMarqueePlayControl` takes `buttonVariants`' `variant` and
`size` (`outline`, `icon-sm`), and lucide's Pause and Play are picked with CSS on its
`data-playing`; content of its own replaces them. The Viewport stamps the content once per copy, so
it is a template: `<ng-template uiMarqueeContent let-props="props">` whose root element takes
`[uiMarqueeContentElement]="props"`. `MarqueeContent` is the two directives, exported together
(`imports: [MarqueeContent]`) and each on its own (`MarqueeContentTemplate`,
`MarqueeContentElement`), as `SidebarMenuButton` is.

## Media Player

`media-player` (`uiMediaPlayer`, `uiMediaPlayerMedia`, `uiMediaPlayerControls`,
`uiMediaPlayerPlayButton`, `uiMediaPlayerSeekButton`, `uiMediaPlayerSeek`,
`uiMediaPlayerSeekControl`, `uiMediaPlayerSeekTrack`, `uiMediaPlayerSeekBuffered`,
`uiMediaPlayerSeekIndicator`, `uiMediaPlayerSeekThumb`, `uiMediaPlayerTime`,
`uiMediaPlayerMuteButton`, `uiMediaPlayerVolume`, `uiMediaPlayerVolumeControl`,
`uiMediaPlayerVolumeTrack`, `uiMediaPlayerVolumeIndicator`, `uiMediaPlayerVolumeThumb`,
`uiMediaPlayerCaptionsButton`, `uiMediaPlayerPictureInPictureButton`,
`uiMediaPlayerFullscreenButton`, `uiMediaPlayerError`) is hamur's own, over
`@hamur/ui-angular/media-player` with every input and output passed through (`volumeChange`,
`playingChange`, `error` and the rest). Put `uiMediaPlayerMedia` on the app's `<video>` or
`<audio>`; the six buttons take `buttonVariants`' `variant` and `size` (`ghost`, `icon-sm`), and
their lucide icons are replaced by content of their own; the SeekButton's icon follows the sign of
its `amount`.

## Scheduler

`scheduler` (`uiScheduler`, `uiSchedulerHeading`, `uiSchedulerPrevButton` … `uiSchedulerEmpty`, one
per part) is hamur's own, over `@hamur/ui-angular/scheduler` with every input and output
passed through; the navigation buttons take `buttonVariants`' `variant` and `size` (`outline`,
`icon-sm` for Prev and Next, `sm` for Today), and lucide's chevrons and the MoveHandle's grip are
content of their own until the app gives some. The Grid and the Agenda map their model in a
template: `<ng-template uiSchedulerGridContent let-grid>` inside `[uiSchedulerGrid]`, and
`uiSchedulerAgendaContent let-agenda` inside `[uiSchedulerAgenda]`. `SchedulerGrid` and
`SchedulerAgenda` are each the element and its template directive, exported together
(`imports: [SchedulerGrid]`) and each on its own (`SchedulerGridElement`, `SchedulerGridContent`,
`SchedulerAgendaElement`, `SchedulerAgendaContent`), as `MarqueeContent` is.

## Mention Input

`mention-input` (`uiMentionInput`, `uiMentionInputInput`, `uiMentionInputPortal` …
`uiMentionInputSeparator`, one per part) is hamur's own, over
`@hamur/ui-angular/mention-input` with every input and output passed through (`valueChange`,
`queryChange`, `itemInsert` and the rest). Put `uiMentionInput` on an `ng-container` and
`uiMentionInputInput` on the `<textarea>`; the popup is `<ng-template uiMentionInputPortal>` >
`uiMentionInputPositioner` > `uiMentionInputPopup`, and `<ng-template uiMentionInputCollection
let-item>` inside `uiMentionInputList` renders each matching item. The popup parts are the
Combobox's directives, which the Root switches to the Mention Input's behaviour; the Positioner's
`sideOffset` is 4 unless bound.

## Segment Group

`segment-group` (`uiSegmentGroup`, `uiSegmentGroupIndicator`, `uiSegmentGroupItem`) is hamur's
own, over `@hamur/ui-angular/segment-group`. The host directives list only the segment parts'
own inputs (`orientation`, `className`, `styleFn`; the Indicator's `renderBeforeHydration`): the
inputs and `valueChange` that `hamurSegmentGroupRoot` and `hamurSegmentGroupItem` take from
`hamurRadioGroup` and `hamurRadioRoot` reach the element through their own host directives, and Angular
refuses to list them a second time (NG0311).

## Transfer List

`transfer-list` (`uiTransferList`, `uiTransferListSource`, `uiTransferListTarget`,
`uiTransferListLabel`, `uiTransferListFilter`, `uiTransferListList`, `uiTransferListItem`,
`uiTransferListItemText`, `uiTransferListItemIndicator`, `uiTransferListEmpty`,
`uiTransferListActions`, `uiTransferListAction`) is hamur's own, over
`@hamur/ui-angular/transfer-list`. `uiTransferListList` is exported as `uiTransferListList` with
`shown()`, the side's items the Filter keeps: `@for (item of list.shown(); track item)`. As with
Segment Group, the host directives list only each part's own inputs: the List's `orientation`,
`loopFocus`, `virtualized` and `highlightedValue`, the Item's `value` and `index` and the
ItemIndicator's `keepMounted` come from the Listbox directives the base parts host, and reach the
element through them. `uiTransferListActions` is a plain layout directive with no base part.

## Tags Input and Tag Group

`tags-input` (`uiTagsInput`, `uiTagsInputList`, `uiTagsInputTag`, `uiTagsInputTagContent`,
`uiTagsInputTagText`, `uiTagsInputTagRemove`, `uiTagsInputTagEditInput`, `uiTagsInputInput`,
`uiTagsInputClear`) and `tag-group` (`uiTagGroup`, `uiTagGroupTag`, `uiTagGroupTagContent`,
`uiTagGroupTagText`, `uiTagGroupTagRemove`, `uiTagGroupEmpty`) are hamur's own, over
`@hamur/ui-angular/tags-input` and `@hamur/ui-angular/tag-group` with every input and output
passed through. The remove buttons and Clear are components whose template is lucide's X as
`<ng-content>`'s fallback, taking `buttonVariants`' `variant` (`ghost`) and `size` (`icon-xs`);
`uiTagGroupTagContent` draws lucide's Check before its content. To suggest tags, put
`uiTagsInputInput` and the Autocomplete's input directive on one `input`.

## Tour

`tour` (`uiTour`, `uiTourTrigger`, `uiTourPortal`, `uiTourBackdrop`, `uiTourSpotlight`,
`uiTourPositioner`, `uiTourPopup`, `uiTourArrow`, `uiTourTitle`, `uiTourDescription`,
`uiTourProgress`, `uiTourPrevious`, `uiTourNext`, `uiTourSkip`, `uiTourClose`) is hamur's own,
over `@hamur/ui-angular/tour` with every input and output passed through. `uiTour` goes on an
`ng-container` and `uiTourPortal` on an `ng-template`, as the Base UI parts; the shown step is read
from the Root's signals through `#tour="hamurTourRoot"`. Previous, Next, Skip and Close write their
label unless the element has content, and take `buttonVariants`' `variant` (`outline`, `default`,
`ghost`, `ghost`) and `size`.

## Editable

`editable` (`uiEditable`, `uiEditablePreview`, `uiEditableInput`, `uiEditableEditTrigger`,
`uiEditableSubmitTrigger`, `uiEditableCancelTrigger`) is hamur's own, over
`@hamur/ui-angular/editable` with every input and output passed through. Put `uiEditableInput`
on a `textarea` for a multiline value. The triggers are components whose template is lucide's
Pencil, Check or X as `<ng-content>`'s fallback, taking `buttonVariants`' `variant` (`ghost`) and
`size` (`icon-xs`).
