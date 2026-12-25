# @hamur/ui-web

Web Components on the framework-agnostic `@hamur/ui-core` and `@hamur/ui-dom`: every
component as light-DOM custom elements, usable with no framework (plain HTML, a server template,
or any framework that renders DOM). The elements carry the same roles, ARIA, data attributes and
behavior as the five framework packages, from the same primitives.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

Status: the renderer, its server entry and its checks (BN-552), and these components of M15's
wave 1 (BN-554): `separator`, `button`, `toggle`, `progress`, `meter`, `direction-provider`,
`csp-provider`, `input`, `avatar`, `switch`, `checkbox`, `checkbox-group`, `radio`, `radio-group`,
`field`, `fieldset`, `form`, `number-field`, `slider`, `collapsible` and `otp-field`; of wave 2
(BN-555), the popups `popover`, `popconfirm`, `truncated-text`, `tooltip` (with `tooltip/provider`),
`preview-card`, `dialog`, `alert-dialog`, `drawer` (with `drawer/provider`) and `toast`; and of wave 3 (BN-556): `toggle-group`, `toolbar`, `tabs`, `accordion` and
`scroll-area`; and of wave 4 (BN-557), the lists `listbox`, `select`, `combobox` and
`autocomplete`, and the menus `menu`, `context-menu`, `menubar`, `navigation-menu` and `spotlight`;
and of wave 5 (BN-704), the utilities `hotkeys`, `visually-hidden`, `skip-nav-link`, `presence`,
`live-announcer`, `clipboard`, `focus-trap`, `composite` and `qr-code`, the navigation family
`progress-group`, `meter-group`, `breadcrumb`, `pagination`, `segment-group`, `stepper`, `timer`
and `overflow-list`, and the layout family `splitter`, `floating-panel`, `carousel`, `marquee`,
`tour` and `media-player`; and of wave 5 (BN-705), the inputs `password-input`, `search-field`,
`masked-input`, `currency-input`, `phone-input`, `textarea-autosize`, `editable`, `rating`,
`rating-display`, `angle-slider`, `color-swatch`, `color-swatch-picker`, `color-picker`,
`tag-group`, `tags-input`, `mention-input`, `token-field`, `signature-pad`, `file-upload` and `image-cropper`;
and of wave 5 (BN-706), the date fields `date-field`, `date-time-field`, `time-field`,
`month-field` and `year-field` and
the calendars `calendar`, `range-calendar`, `month-calendar`, `month-range-calendar`,
`year-calendar`, `year-range-calendar` and `week-calendar`, and the pickers `week-picker`,
`date-picker`, `date-range-picker`, `month-picker`, `month-range-picker`, `year-picker`,
`year-range-picker`, `time-picker` and `time-range-picker`, and `scheduler`; `duration-field`; `sidebar`; `lightbox`; `calendar-heatmap`; `availability-grid`; `prompt-input`; `image-compare`; `bottom-navigation`; `list-detail`; `announcement-banner`; `camera-capture`; `payment-card`; `voice-recorder`; `alphabet-index`; `sticky`; `table-of-contents`; `header`; `loading-overlay`; `zoomable-view`; `link-card`; `wheel-picker`; `log`; `drill-down-menu`; `stories`; `rolling-number`; `reasoning-disclosure`; `inline-completion`; `search-highlight`; `repeater`; `save-bar`; and of wave 5 (BN-707), the lists `virtualizer`,
`infinite-scroll`, `sortable-list`, `grid-list`, `transfer-list`, `data-table` and `treegrid`, each an entry
`@hamur/ui-web/<id>`. The
other components arrive in the waves (BN-555 to BN-558).

## Install

```sh
npm install @hamur/ui-web
```

It has no peer dependency: a page that uses it pays no framework runtime.

```json
{ "dependencies": { "@hamur/ui-web": "^0.8.0" } }
```

The docs site shows the package beside the five frameworks (BN-658): a component's page has a Web
preview and the example's HTML once `apps/ui-examples/app/islands/html/<Component>.html` exists,
and `/compare` has a `next-web` tile for each scenario with a web demo.
`bun scripts/ui/docs/gen.ts` writes each part's element and each prop's attribute, property or event
into `scripts/ui/reports/docs/<id>.json` (`frameworks.web`), from the generated `custom-elements.json` files.

Each component is its own entry point, `@hamur/ui-web/<component>`, which defines that
component's elements when it is imported. The root entry, `@hamur/ui-web`, has no side effects:
it exports `defineParts`, which defines the elements of any primitive. A control's form
association (below) comes with its component's entry, so an entry with no control does not carry
it.

## A Switch in plain HTML

```html
<hamur-switch aria-label="Notifications" name="notifications" checked>
  <hamur-switch-thumb></hamur-switch-thumb>
</hamur-switch>

<script type="module">
  import '@hamur/ui-web/switch'

  const notifications = document.querySelector('hamur-switch')
  notifications.addEventListener('checkedchange', (event) => {
    console.log(event.detail.value, event.detail.details.reason)
  })
</script>
```

- **Elements.** `hamur-<component>` is the root; each other part is `hamur-<component>-<part>`, the
  names `data-slot` carries. A part whose element is a native one with its own behavior (a
  `button`, `a`, `input`, `textarea`, `select`, `img`, `label`, `form`, `fieldset`, `svg`, or a
  table's `table`, `thead`, `tbody`, `tr`, `th` and `td`) wraps yours:
  write the element inside it
  (`<hamur-dialog-trigger><button>Open</button></hamur-dialog-trigger>`). The control gets the part's
  attributes and listeners; the wrapper gets `display: contents` and nothing else.
- **Options.** A `string`, `number`, `boolean` or `enum` option is an attribute in kebab case
  (`loop-focus`), reflected by a property in camel case (`loopFocus`). Other options (an array, an
  element, a value of any type) are properties. A few of them also take an attribute, as an html
  author writes them, unless the property was written: a string `value` on a Radio, a RadioGroup, a
  SegmentGroup and its Items and a ColorSwatchPicker; an AngleSlider's number `value`; a Splitter
  Panel's sizes (`default-size="35"`, a number in percent or a length such as `240px`); and a
  JsonTreeView's `value`, the JSON text of the value.
- **Value and default.** As on a native form control, the attribute is the default and the property
  the current value: `checked` starts the Switch on, `element.checked` reads and writes the current
  state, and a property write dispatches no event. Writing `undefined` puts the default back (a
  CheckboxGroup's `value` is `[]` again).
- **Events.** Each change is a `<key>change` event (`checkedchange`, `valuechange`), dispatched
  before the value changes, not bubbling and composed, with `detail: { value, details }`;
  `event.detail.details.cancel()` keeps the current value.
- **Detached parts.** A part outside its root names it with `for`, as a `<label for>` does:
  `<hamur-popover-trigger for="filters">`.
- **Event order.** Your listeners on a part and its ancestors run before the part's own handling;
  `event.preventBaseUIHandler()` skips it.

## Forms

A control that has a hidden input in the five (Switch, Checkbox, Radio, NumberField, OTPField) is a
form-associated custom element: it has no hidden input, and its `ElementInternals` give the form
what the input would.

- **Submission.** The form submits the control's `name` and `value` while it is checked (`on` with
  no `value`), and `unchecked-value` while it is not, as a native checkbox with its hidden partner.
  A `form` attribute names a form elsewhere in the document; the `form` property is the form
  owner, as on a native control. A RadioGroup's `form` is written on each of its radios, unless a
  radio has its own.
- **Reset and restore.** When the browser accepts a form reset, controls with a reset handler
  restore their defaults and report changes through their usual events. For example, changing a
  rating from 2 to 4 and resetting the form emits `valuechange` with 2. MonthCalendar,
  MonthRangeCalendar, YearCalendar, YearRangeCalendar, WeekCalendar and WeekPicker restore
  their values without emitting `valuechange`. Controls without a reset handler also reset
  silently. Cancelling the reset keeps the current values. The browser can also restore saved
  values on back navigation.
- **Disabled.** `disabled` is the element's own boolean attribute. A disabled `<fieldset>` around
  it disables it too (`data-disabled`, `aria-disabled`, not submitted) without writing the
  attribute, and enables it again.
- **Validity.** `validity`, `validationMessage`, `willValidate`, `checkValidity()` and
  `reportValidity()` read the control's state at once, a `required` written a moment before
  included.
- **Labels.** A `<label for="<id>">` names the control and toggles it, as it does a native one.
- **The `id`.** A control root's `id` (Checkbox, Radio, Slider, NumberField, OTPField, Input) is
  its `id` option, written where the five write it: an OTPField's moves to its first input, so a
  `<label for>` names that input. Changing it later moves what refers to it (a Slider's label id),
  and so does changing a part's own `id` (a Fieldset legend's).
- **Slider.** Each `<hamur-slider-thumb>` holds its own `<input type="range">`, which the form
  submits under the root's `name` (one entry per thumb): the thumb adds one as its last child, or
  takes the `<input>` you write inside it, with your attributes on it (`aria-label`, `tabindex`).
  `<hamur-slider>` is form-associated with no value of its own, for reset, a disabled fieldset and
  the form owner. A thumb is keyed by its `key` property, else its `index`, else its element.
  `<hamur-slider>` sets `--slider-range-start` and `--slider-range-end` in its style: the first and
  the last value as percentages of `min` to `max`, both measured from `min`.
- **Submit buttons.** A Button wraps your `<button>`, so `type="submit"`, `name` and `value` are
  the button's own: only the pressed one submits its value. A wrapped control's `type` is the one
  attribute your markup keeps over the part's.

## Fields

```html
<hamur-form>
  <form>
    <hamur-field name="email">
      <hamur-field-label><label>Email</label></hamur-field-label>
      <hamur-input><input type="email" required /></hamur-input>
      <hamur-field-description>Your work address</hamur-field-description>
      <hamur-field-error></hamur-field-error>
    </hamur-field>
    <button type="submit">Send</button>
  </form>
</hamur-form>
```

- **Context by nesting.** A control reads the `<hamur-field>`, `<hamur-fieldset>` and `<hamur-form>`
  it sits in, as a framework's control reads their contexts; one that connects after the control
  is followed from then on.
- **Form values.** `<hamur-form>`'s `onFormSubmit` property gets each Field's value by its `name`;
  `errors` is a property too. A CheckboxGroup submits the values of its checked checkboxes that
  belong to the form, are connected and are not disabled (a disabled `<fieldset>` included). New
  `errors` after a submit focus the first invalid field once the fields show them.
- **Imperative validation.** Assign `{ current: null }` to a form or field's `actionsRef` property.
  Call `ref.current.validate()` to validate it or `ref.current.validate('email')` on a form to
  validate only the named field. Both return `void`. The ref clears when the element disconnects.
- **Messages.** A `<hamur-field-error>` with no children shows the error's message (a list when
  there are several); with children, it shows them while it matches.
- **Text controls.** A text control a part shows the value of (NumberField's
  `<hamur-number-field-control>` around your `<input>`) keeps that value: after each `input`,
  `change`, `keydown`, `paste` or `blur` the part handled, the input shows the part's text again,
  so an edit the part rejects is undone, as in a controlled input. NumberField's `value`, `step`,
  `format` and `locale` are properties.
- **Direction.** A Slider reads the `direction` of the closest `<hamur-direction-provider>` and
  follows a change of it.
- **OTP inputs.** Each `<hamur-otp-field-slot>` holds your `<input>`; its index is its place among
  the field's inputs in document order, read again when inputs are added or removed. With
  `auto-submit`, the form submits after the last character shows. A form that reports the field
  invalid focuses its first input. `onValueComplete` and `onValueInvalid` are properties.

## Composites

```html
<hamur-accordion>
  <hamur-accordion-item>
    <hamur-accordion-item-header>
      <hamur-accordion-item-trigger><button>Shipping</button></hamur-accordion-item-trigger>
    </hamur-accordion-item-header>
    <hamur-accordion-item-panel>Ships in two days.</hamur-accordion-item-panel>
  </hamur-accordion-item>
</hamur-accordion>
```

- **Nesting is the context.** A Toggle reads the `<hamur-toggle-group>` and the `<hamur-toolbar>`
  it sits in, a ToggleGroup the Toolbar and the `disabled` of its `<hamur-toolbar-group>`, an
  Accordion item its `<hamur-accordion>`; one that connects later is followed.
- **Keys.** A repeated part (a tab, a panel, a toolbar item, an accordion item) is keyed by its
  element. A tab's, a panel's and an accordion item's `value`, and their roots' and a
  ToggleGroup's, are properties (any value); an accordion item with none gets a generated one. A
  tab's and a panel's ids are your `id`s, or generated ones written on the elements so they can
  name each other.
- **Accordion.** `<hamur-accordion-item>` has its parts as `hamur-accordion-item-header`,
  `-trigger` and `-panel` (the item primitive's name). The header has `role="heading"` and
  `aria-level="3"` where the five render an `<h3>`; an item's open change is its `onOpenChange`
  property and an `openchange` event.
- **ScrollArea.** The root writes the `<style>` that hides the native scrollbars before itself,
  unless the closest `<hamur-csp-provider>` has `disable-style-elements` (its `nonce` is the
  style's), and keeps the one a server template wrote there. Its id names the viewport's and
  scrollbars' `data-id`; it reads the direction of the closest `<hamur-direction-provider>` and
  follows a change of it.

## Popups

```html
<hamur-popover>
  <hamur-popover-trigger><button type="button">Notifications</button></hamur-popover-trigger>
  <hamur-popover-portal>
    <hamur-popover-positioner>
      <hamur-popover-popup>You are all caught up.</hamur-popover-popup>
    </hamur-popover-positioner>
  </hamur-popover-portal>
</hamur-popover>
```

- **The portal.** `<hamur-popover-portal>` moves itself to its container when it connects: the
  `container` property (an element, or `{ current }`), else the `container` attribute (a
  selector), else the closest enclosing portal, else the body. `container = null` keeps it in
  place. It stays the root's part where it is moved, and goes when its root is removed. A closed
  portal there takes the outside marking (`aria-hidden`, `inert`) of a modal popup that opens; it
  drops it when it opens itself, as the five mount the portal only then.
- **No portal element.** A Positioner written without one stays where it is and joins the top
  layer from there (decision 91).
- **Guards.** While the open popup does not trap focus, the outside focus guards and a visually
  hidden `aria-owns` span are where the portal element was written, as the five render them where
  the Portal is.
- **Detached triggers.** A trigger outside its root names it with `for`, or shares its `handle`
  property (`Popover.createHandle()`) with the root; the triggers of a handle bind in document
  order. A trigger's key is its `id` or its control's.
- **Options and events.** `default-open` is the attribute; `open` is the property. Each change is
  an `openchange` event (`detail: { value, details }`, `details.reason`), and an `onOpenChange`
  property runs first. Positioner options (`side`, `sideOffset`, `align`, `collisionPadding`) are
  properties.
- **Tooltips.** A trigger reads the closest `<hamur-tooltip-provider>` (`@hamur/ui-web/tooltip`
  defines it too).

## Dialogs, drawers and toasts

```html
<hamur-dialog>
  <hamur-dialog-trigger><button type="button">Open</button></hamur-dialog-trigger>
  <hamur-dialog-portal>
    <hamur-dialog-backdrop></hamur-dialog-backdrop>
    <hamur-dialog-popup>
      <hamur-dialog-title>Discard draft?</hamur-dialog-title>
      <hamur-dialog-close><button type="button">Keep editing</button></hamur-dialog-close>
    </hamur-dialog-popup>
  </hamur-dialog-portal>
</hamur-dialog>
```

- **Dialog, AlertDialog, Drawer.** The portal, the guards, the detached triggers and the options
  are the popups' (above). A dialog written inside another one's popup is nested in it, whichever
  of the three they are and wherever their portals go; Dialog and AlertDialog take `modal` and
  `disablePointerDismissal` as properties, a Drawer its `swipeDirection` and `snapPoints`.
- **Drawer.** `<hamur-drawer-provider>` holds the registry of the drawers inside it, with
  `<hamur-drawer-provider-indent>` and `<hamur-drawer-provider-indent-background>`; a drawer reports
  to the closest one. `<hamur-drawer-virtual-keyboard-provider>` around the content connects the
  drawer's keyboard handling while it is in the page. A swipe area's key is its `id`, or one
  generated for the element.
- **Toast.** `<hamur-toast>` holds the toasts, with `timeout` and `limit` as attributes and
  `toastManager` (`Toast.createToastManager()`) as a property. Its `manager` property is `add`,
  `close`, `update` and `promise`; `toasts` is the list, and each change of it a `toastschange`
  event (`detail.value`). `<hamur-toast-viewport>` renders the focus guards around itself, the
  announcer of the high priority toasts after it, and a toast of its `<template>` for each toast:
  the content of the template is cloned, and every `<hamur-toast-toast>` and
  `<hamur-toast-positioner>` in the clone gets the toast as its `toast` property. A page that builds
  the toasts itself sets `toast` on each root, and the parts inside it follow it; the viewport keeps
  its end guard after what the page appends, and the page keeps its toasts in the list's order. A
  title and a description show the toast's text unless they have content of their own, an action
  the toast's `actionProps` (`children`, `onClick`, attributes) on the button inside it; a part
  with nothing to show is `hidden` and has no id.

## Lists

```html
<hamur-select id="apple">
  <hamur-select-trigger>
    <button type="button">
      <hamur-select-value placeholder="Select apple"></hamur-select-value>
    </button>
  </hamur-select-trigger>
  <hamur-select-portal>
    <hamur-select-positioner>
      <hamur-select-popup>
        <hamur-select-list>
          <hamur-select-item value="gala"
            ><hamur-select-item-text>Gala</hamur-select-item-text></hamur-select-item
          >
          <hamur-select-item value="fuji"
            ><hamur-select-item-text>Fuji</hamur-select-item-text></hamur-select-item
          >
        </hamur-select-list>
      </hamur-select-popup>
    </hamur-select-positioner>
  </hamur-select-portal>
</hamur-select>
```

- **The items are your markup.** `<hamur-listbox-item>`, `<hamur-select-item>`, `<hamur-combobox-item>`
  and `<hamur-autocomplete-item>` are the options; an item's `value` is the attribute, or the
  `value` property for any other value (an object). There is no children function: the list is the
  markup you wrote.
- **Filtering.** A Combobox or an Autocomplete with `items` (a property) keeps the items the filter
  lets through in the list and takes the others, and a group with none left, out of the document
  until they match again; `filteredItems`, `filter` and `inputValue` work as on the other
  frameworks. `Combobox.createItems` and `Combobox.useFilter` are functions.
- **Labels.** `<hamur-select-value>` and `<hamur-combobox-value>` show the selected labels (from
  `items`, `itemToStringLabel` or the value itself) unless they have content of their own, and
  their `placeholder` attribute while nothing is selected.
- **Forms.** The roots of a Listbox, a Select, a Combobox and an Autocomplete are form-associated
  custom elements, as the form controls above: the value, its `name`, `required` and the entries of
  a `multiple` value reach the form through `ElementInternals`, and no hidden input is in the
  page. The Field around them gives the name and the control id.
- **Popups.** A Select, a Combobox and an Autocomplete are popups as above (`portal`, `container`,
  `openchange`), and a Select's `alignItemWithTrigger` is a property of its positioner.

## Menus

```html
<hamur-menu>
  <hamur-menu-trigger><button type="button">Actions</button></hamur-menu-trigger>
  <hamur-menu-portal>
    <hamur-menu-positioner>
      <hamur-menu-popup>
        <hamur-menu-item>Rename</hamur-menu-item>
        <hamur-menu-checkbox-item default-checked>Show grid</hamur-menu-checkbox-item>
        <hamur-menu-submenu-root>
          <hamur-menu-submenu-trigger>Share</hamur-menu-submenu-trigger>
          <hamur-menu-portal>
            <hamur-menu-positioner>
              <hamur-menu-popup><hamur-menu-item>Copy link</hamur-menu-item></hamur-menu-popup>
            </hamur-menu-positioner>
          </hamur-menu-portal>
        </hamur-menu-submenu-root>
      </hamur-menu-popup>
    </hamur-menu-positioner>
  </hamur-menu-portal>
</hamur-menu>
```

- **Items are your markup.** Each item is an element you write inside the popup; its key is its
  `id` (the control's, for a link item), else one generated for the element. A group, a radio
  group and a group label find each other by their position: the label's id names the group.
  `<hamur-menu-checkbox-item>` fires `checkedchange` and `<hamur-menu-radio-group>` fires
  `valuechange` (`detail: { value, details }`).
- **Submenus.** `<hamur-menu-submenu-root>` inside a menu's popup (a menu's or a context menu's)
  is a menu nested in it; its parts are the menu's own elements.
- **Filtering.** `<hamur-menu-filter-provider>` around a root makes it filterable
  (`filter`, `value`, `defaultValue`, `autoHighlight`, `locale` and `onValueChange` as properties,
  and a `valuechange` event); `<hamur-menu-input>` wraps the `<input>`, `<hamur-menu-clear>` a button.
- **ContextMenu.** `<hamur-context-menu>` has its own trigger area and the parts of a menu under
  `hamur-context-menu-*` names.
- **Menubar.** `<hamur-menubar>` around `<hamur-menu>` roots makes their triggers its roving focus
  group; the menus open on hover while one of them is open.
- **NavigationMenu.** An item's `value` is the property (or attribute) of
  `<hamur-navigation-menu-item>`. Its content moves into the viewport while it is mounted, and
  goes back to the item when it is not; `valuechange` reports the open item.
- **Spotlight.** `<hamur-spotlight>` and its dialog parts, and the command parts inside the popup:
  `hamur-spotlight-input`, `-list`, `-group`, `-group-label`, `-item`, `-separator`, `-empty` and
  `-status`, which are the Autocomplete's. The popup puts its children in a
  `<hamur-spotlight-command>` element (`display: contents`) that holds the command instance, so the
  commands are your markup: an item's `value` and the root's `items` property (as the Autocomplete's)
  filter the list, an item with `close-on-click="false"` keeps the palette open, and the Status
  shows its content once the query has held for its `delay`.

## Utilities

- **Color Mode.** `@hamur/ui-web/color-mode` has no elements: it exports `createColorMode`,
  `getColorModePrehydrationScript`, `getColorModeRootAttributes` and `readColorModeCookie`; the
  server entry `@hamur/ui-web/server` exports the last three. Use the store's `getSnapshot`, `subscribe` and
  `setPreference` with any control.
- **Hotkeys.** `@hamur/ui-web/hotkeys` has no elements: it exports `registerHotkey`, `matchesHotkey`,
  `getHotkeyKeys` and `isValidHotkey`, as the framework packages' hotkeys entries do.
- **VisuallyHidden, SkipNavLink, LiveAnnouncer.** The part writes its hidden style after your
  `style` declarations, so a declaration you give that the hidden style also sets does not win.
  `<hamur-skip-nav-link>` wraps your `<a>`. `<hamur-live-announcer>` holds its two regions,
  `hamur-live-announcer-polite` and `-assertive` (a server template's are kept), and nothing else;
  `announce()` writes into them.
- **Presence.** `<hamur-presence present>` shows its children and plays their enter and exit
  styles; while not present it keeps its element, `hidden`, as an absent part does.
- **FocusTrap and Clipboard.** `<hamur-focus-trap>` adds its guards (`hamur-focus-trap-before-guard`,
  `-after-guard`) as its first and last children, and `<hamur-clipboard>` its status region
  (`hamur-clipboard-status`) as its last; a server template's are kept. `statuschange` reports a
  Clipboard's status. A Trigger named by its text has no `aria-label` from its first write.
- **Composite.** `<hamur-composite-item>`s are the items; an item's `index` property places it, or
  its order among the items does. `highlightedindexchange` and `mapchange` report the roving focus.
  The direction is the closest `<hamur-direction-provider>`'s, not `dir`.
- **QrCode.** `<hamur-qr-code-frame>` wraps your `<svg>`; the Pattern is the `<path>` inside it,
  which the Frame adds when the `<svg>` has none.

## Navigation

```html
<hamur-pagination total-pages="10">
  <hamur-pagination-previous><button>Previous</button></hamur-pagination-previous>
  <hamur-pagination-item value="1"><button>1</button></hamur-pagination-item>
  <hamur-pagination-item value="2"><button>2</button></hamur-pagination-item>
  <hamur-pagination-next><button>Next</button></hamur-pagination-next>
  <hamur-pagination-value></hamur-pagination-value>
</hamur-pagination>
```

- **The entries are your markup.** No part takes a children function or renders a collection:
  Pagination's items and ellipses, Breadcrumb's levels, Stepper's steps and an OverflowList's
  items are elements you write, and a part with no content of yours shows the default text
  (a page number, the separator, a step's number, Pagination's and Stepper's Value).
- **Values.** A Pagination Item's `value` is its attribute; a SegmentGroup Item's is the property;
  a Stepper Item's or Panel's and an OverflowList Item's is the property, else the attribute; a
  MeterGroup or ProgressGroup Item's `index` is the attribute.
- **SegmentGroup** is a form-associated control, as a RadioGroup: its `name` submits the checked
  Item's value, with no hidden input.
- **OverflowList** fires `hiddenitemschange` (`detail: { value, details }`) after the
  `onHiddenItemsChange` property; its Indicator's content is yours, so you write the count it shows
  from that event.
- **Timer** and **Stepper** add their status region (`hamur-timer-status`, the Root's last child;
  `hamur-stepper-status`, after the Root), and a Timer Value its two texts
  (`hamur-timer-value-spoken` and `hamur-timer-value-drawn`); ones a server template already
  holds are kept.

## Layout

```html
<hamur-splitter>
  <hamur-splitter-panel value="files" aria-label="Files"></hamur-splitter-panel>
  <hamur-splitter-separator></hamur-splitter-separator>
  <hamur-splitter-panel value="editor" aria-label="Editor"></hamur-splitter-panel>
</hamur-splitter>
```

- **Splitter.** A Panel's key is its `value` attribute; its sizes (`defaultSize`, `minSize`,
  `maxSize`, `collapsedSize`, `collapseThreshold`) are properties, a number in percent or a string
  in px (`'240px'`). A Panel with no `id` gets one, which its Separators name by `aria-controls`.
  Before the first layout the Root shares what the sized Panels leave among the others, as the five
  render on the server.
- **FloatingPanel.** A popup as above, with `position`, `size` and `stage` as properties (their
  defaults too) and `positionchange`, `sizechange` and `stagechange` events. Maximize and Minimize
  wrap your `<button>`.
- **Carousel.** Slides are your markup, keyed by their element. A Tab names its page with `page`;
  `<hamur-carousel-tab-list>` holds Tabs you write (there is no page function), and
  `<hamur-carousel-value>` with no children shows the current position. `valuechange` and
  `playingchange` report the changes. A server template that wants the Viewport scrolled to the
  current slide before the upgrade writes the `<script>` of `getCarouselPrehydrationScript` (from
  `@hamur/ui-dom`) right after the Viewport, as the five do with `renderBeforeHydration`.
- **Marquee.** `<hamur-marquee-content>` is the original; the copies are clones of it, drawn after
  it as the Viewport needs them. The motion's `<style>` goes just before the root (adopted when a
  server template wrote it there), unless the closest `<hamur-csp-provider>` disables style
  elements.
- **Tour.** `steps` is a property; a step's `target` is an element, a selector or a getter. The
  title and description are your markup, which you fill from `stepchange` (`detail.value` is the
  step's id): the root has no children function. Progress, Previous, Next, Skip and Close with no
  children show the step's text.
- **MediaPlayer.** `<hamur-media-player-media>` wraps your `<video>` or `<audio>`. The Seek and the
  Volume are Sliders bound to the player (`hamur-media-player-seek`, `-seek-control`, `-seek-track`,
  `-seek-indicator`, `-seek-thumb`, and the same under `volume`); a thumb's `aria-label` and
  `aria-valuetext` are the player's unless you write your own. A Time writes its spoken and drawn
  `<span>`s, and the root appends the status region (`hamur-media-player-status`) unless you wrote
  one. The settings are properties with a `<key>change` event each (`volumechange`, `mutedchange`,
  `playingchange`, `currenttimechange`, ...).

## Text inputs

```html
<hamur-masked-input name="phone" mask="(999) 999-9999">
  <hamur-masked-input-control><input id="phone" /></hamur-masked-input-control>
  <hamur-masked-input-guide></hamur-masked-input-guide>
</hamur-masked-input>
```

- **The input is yours.** PasswordInput's and SearchField's Input, MaskedInput's and
  CurrencyInput's Control and Editable's Input wrap your `<input>`; TextareaAutosize wraps your
  `<textarea>`. Your `id` stays the Field's control id, so a `<label for>` points at it.
- **MaskedInput, CurrencyInput and Editable** are form-associated controls: the root submits the
  value under its `name`, with no hidden input. A MaskedInput's `value` attribute is its default; a
  CurrencyInput's and an Editable's `value` (and Editable's `editing`) are properties, set before
  the upgrade. The props only the root takes (`name`, `required`, `disabled`, ...) are moved off
  the input you write, with the development warning the five give.
- **PasswordInput and SearchField** keep the form on your `<input>`: its `name` is submitted as it
  is. The Toggle and the Clear wrap your `<button>`, which gets `type="button"` when it has none.
- **Default content.** A Guide with no children writes its two spans (`data-typed` and
  `data-remaining`), and a CurrencyInput Symbol with none the currency's symbol.
- **Editable** adds its status region (`hamur-editable-status`) after the Root; one a server
  template already holds is kept. The Preview while editing and the Input while not keep their
  elements, `hidden`.
- **PhoneInput.** `<hamur-phone-input-trigger>` wraps your `<button>` (name it with
  `aria-label`), `<hamur-phone-input-control>` your number `<input>`, and the picker's Search is
  `<hamur-phone-input-input>` inside the Popup; the other picker parts are a Combobox's, under the
  `hamur-phone-input-` prefix. The items are your markup, one `<hamur-phone-input-item value="TR">`
  per region, which the Search filters by name and calling code; a Flag or a CallingCode in an item
  shows the item's region. `metadata` is a property of the root (`@hamur/phone-data`'s set or a
  merge of its modules), as are `loadMetadata` and `getCountryName`; `valuechange` reports the
  number in E.164 and `countrychange` the region. Form-associated: the form gets the number under
  the root's `name` and, with `country-name`, the region under that name. A Value, Flag or
  CallingCode with no children shows the country's name (or its `placeholder`), flag or `+code`.

## Color and rating inputs

```html
<hamur-rating name="score" aria-label="Score" value="3">
  <hamur-rating-item value="1"></hamur-rating-item>
  <hamur-rating-item value="2"></hamur-rating-item>
  <hamur-rating-item value="3"></hamur-rating-item>
  <hamur-rating-clear><button>Clear</button></hamur-rating-clear>
  <hamur-rating-value></hamur-rating-value>
</hamur-rating>
```

- **Form controls.** The roots of a Rating, an AngleSlider, a ColorSwatchPicker and a ColorPicker
  are form-associated: `name` submits the value with no hidden input (an AngleSlider's through its
  thumb's own `<input type="range">`, as a Slider's), a form reset puts the first value back and a
  disabled `<fieldset>` disables them.
- **Rating.** A star's `value` is its attribute; Clear wraps your `<button>` and is named by your
  label or text, else by `labels.clear`. `previewvaluechange` reports the hovered value.
- **ColorPicker.** The Area, ChannelSliders and the Wheel are elements of their own
  (`hamur-color-picker-area`, `-channel-slider`, `-wheel`), a ChannelSlider's and a
  ChannelInput's `channel` a property (a ChannelSlider's `channel` attribute is its channel until
  the property is set, since a closed popup's parts are out of the document); each thumb adds its range inputs as its last children
  (`hamur-color-picker-area-input-x` and `-input-y`, `-channel-slider-input`, `-wheel-input`)
  unless you wrote them. Input and ChannelInput wrap your `<input>`. With a
  `<hamur-color-picker-trigger>` the editor parts go in the Popover parts under the picker's name
  (`-portal`, `-positioner`, `-popup`, `-close`); the picker adds the popover element they share
  (`hamur-color-picker-popover`, hidden) when the first of them upgrades. `default-open` and `modal`
  are the picker's attributes and `openchange` its event. Set `actionsRef` to `{ current: null }`
  before connecting the picker. Its `current` exposes `close()` and `unmount()`, both returning
  `void`. The `onOpenChangeComplete(open)` callback receives a boolean after each transition. A `<hamur-color-swatch>` or
  `<hamur-color-swatch-picker>` inside the picker, its popup included, shows and sets its color.

## Collection inputs

```html
<hamur-tags-input name="topics">
  <hamur-tags-input-list aria-label="Topics"></hamur-tags-input-list>
  <hamur-tags-input-input><input placeholder="Add a topic" /></hamur-tags-input-input>
</hamur-tags-input>
```

- **TagGroup and TagsInput.** The Tags are your markup, one `<hamur-tag-group-tag>` (or
  `<hamur-tags-input-tag>`) per value, its `value` a property; a Tag's TagText with no children
  shows its value. The roots fire `valuechange` (a TagsInput `inputvaluechange` too) and a
  TagGroup calls its `onRemove` property, and you add or remove the Tags from them. TagRemove and
  Clear wrap your `<button>`, the Input your `<input>`. A TagsInput is form-associated: the form
  gets one entry per tag under its `name`.
- **MentionInput.** `<hamur-mention-input-input>` wraps your `<textarea>` (or a single-line
  `<input>`); the popup parts are an Autocomplete's. The items are your markup, each with its item
  as `value`, and `items`, `itemToStringValue` and `itemToInsertText` are properties of the root;
  `valuechange` and `querychange` report the text and the query. Form-associated: the form gets the
  text under the root's `name`.
- **TokenField.** `<hamur-token-field-input>` is the editing host itself: leave it empty. The
  popup parts are an Autocomplete's. `value`, `defaultValue`, `items`, `itemToToken`,
  `tokenize`, `getTokenProps` and `onSubmit` are properties of the root; `valuechange` and
  `querychange` report the content and the query. Form-associated: the form gets the text under the
  root's `name`.
- **SignaturePad.** The Strokes wrap your `<svg>`, which gets one `<path>` per stroke; Clear, Undo
  and Redo wrap your `<button>` (an `aria-label` you write on one replaces its label text).
  `valuechange` reports the strokes. Form-associated: the form gets them under the root's `name`,
  in the `format` it names.
- **FileUpload.** Each List renders its `<template>` once per file (`rejected` lists the rejected
  ones) and gives every `<hamur-file-upload-item>` in a copy its `file` property; the Item's parts
  read it. The root takes `value` and `defaultValue` as properties and fires `valuechange`; it
  adds `<hamur-file-upload-input>` with its file `<input>` when you wrote none. Form-associated: the
  form gets the files under the root's `name` (the file input has none).
- **ImageCropper.** `<hamur-image-cropper-image>` wraps your `<img>`, whose `src` is the Image's
  `src` property (a URL or a `Blob`); `loadingstatuschange` reports its loading. The Area appends
  its instructions after your Handles; a Handle's `position` attribute is its position until the
  property is set. `zoom`, `rotation`, `flip` and `value` are properties with a
  `<key>change` event each. Form-associated: the form gets the crop under the root's `name`.

## Date fields

```html
<hamur-date-field name="due" locale="en-US" aria-label="Due date">
  <hamur-date-field-input></hamur-date-field-input>
  <hamur-date-field-clear><button>Clear</button></hamur-date-field-clear>
</hamur-date-field>
```

- **The segments are rendered for you.** An Input with no children renders one
  `<hamur-date-field-segment>` per segment, in the locale's order: a spin button `<input>` for an
  editable segment, a `<span>` for a literal. A server template's segments are kept, each given its
  segment from the model by its place. DateTimeField, TimeField, MonthField and YearField have the
  same parts under their own names (`hamur-time-field-input`, ...).
- **DurationField.** `<hamur-duration-field>` has the same parts; its `value` is an ISO 8601
  duration such as `PT1H30M`, and `largest-unit`, `granularity`, `unit-display`, `step`, `min` and
  `max` are attributes.
- **Form controls.** The roots are form-associated: `name` submits the complete value (`''` while
  there is none) with no hidden input, a partial value is invalid with the incomplete message,
  `required`, `min`, `max` and `step` give the native validity, a form reset puts the default back
  and a disabled `<fieldset>` disables every segment. A `<label for>` naming the root focuses its
  first empty segment.
- **Attributes and properties.** `value` is a property, set before the upgrade; `valuechange` and
  `incompletechange` report a complete value and the parts typed so far. `locale`, `min`, `max`,
  `today`, `hour-cycle`, `granularity` and `auto-complete` are attributes; `labels` and a
  DateField's `isDateUnavailable` are properties.
- **The value text** the group's name reads (`hamur-date-field-value-text`) is the Root's next
  sibling; one a server template already holds is kept.

## Calendars

```html
<hamur-calendar name="arrival" aria-label="Arrival">
  <hamur-calendar-prev-button><button>‹</button></hamur-calendar-prev-button>
  <hamur-calendar-heading></hamur-calendar-heading>
  <hamur-calendar-next-button><button>›</button></hamur-calendar-next-button>
  <hamur-calendar-grid><table></table></hamur-calendar-grid>
</hamur-calendar>
```

- **The grid renders its rows.** A Grid, MonthGrid or YearGrid wraps your `<table>`; left empty,
  the table gets the grid's own sections, rows and Cells, each Cell with its Day, Month or Year,
  kept by value while the page changes (the five's children function). A table you fill is yours:
  its Cells take their value from `date`, `month` or `year`. The sections, rows and cells wrap a
  `<thead>`, `<tbody>`, `<tr>`, `<th>` or `<td>`, which get the attributes, so style those (by
  `data-slot` and the state attributes). A Heading with no children shows the page's name, a
  HeaderCell the weekday's short name. A WeekCalendar's Grid renders one Row per week with its
  WeekNumber.
- **Values and events.** `value` and `visibleMonth` (`visibleYear`) are attributes, a range's and
  a `multiple` value properties; the root fires `valuechange`, `visiblemonthchange` (or
  `visibleyearchange`) and `highlightchange`.
- **Form-associated.** The form gets the value under `name` (a range's `<name>-start` and
  `<name>-end`, one entry per date with `multiple`); with `required` it is invalid while empty,
  and a Field shows it. The status region is the root's next sibling (a WeekCalendar's last child).

## Pickers

```html
<hamur-date-picker name="due" locale="en-US">
  <hamur-date-picker-control aria-label="Due date">
    <hamur-date-picker-input></hamur-date-picker-input>
    <hamur-date-picker-clear><button>×</button></hamur-date-picker-clear>
    <hamur-date-picker-trigger><button>Open</button></hamur-date-picker-trigger>
  </hamur-date-picker-control>
  <hamur-date-picker-portal>
    <hamur-date-picker-positioner>
      <hamur-date-picker-popup>
        <hamur-date-picker-calendar>
          <hamur-calendar-prev-button><button>‹</button></hamur-calendar-prev-button>
          <hamur-calendar-heading></hamur-calendar-heading>
          <hamur-calendar-next-button><button>›</button></hamur-calendar-next-button>
          <hamur-calendar-grid><table></table></hamur-calendar-grid>
        </hamur-date-picker-calendar>
        <hamur-date-picker-close><button>Done</button></hamur-date-picker-close>
      </hamur-date-picker-popup>
    </hamur-date-picker-positioner>
  </hamur-date-picker-portal>
</hamur-date-picker>
```

- **The Root has no element of its own** (`display: contents`). It holds the value and the open
  state, and adds an empty `<hamur-…-popover>` that the Trigger, Portal, Positioner, Popup and
  Close bind to, across the portal.
- **The Control is a segment field.** A single picker's Control renders its segments as a
  DateField does (`hamur-date-picker-input`, `-segment`, `-clear`, and the value text after the
  Control); a range's Control holds two Inputs (`type="start"` and `type="end"`), each a segment
  field (`hamur-date-range-picker-field-input`, `-field-segment`), around a Separator. MonthPicker
  and YearPicker type a month or a year.
- **The Calendar is a calendar root.** `<hamur-date-picker-calendar>` reads the picker's value,
  page and limits; the calendar parts written inside it (`hamur-calendar-grid`, `hamur-month-…`)
  bind to it, and an empty grid renders its rows. A WeekPicker has a Trigger with its Value, and
  its Calendar holds the WeekCalendar parts.
- **Form-associated, with no hidden input.** The form gets the value under the Root's `name`: a
  single picker's Control submits it, a range submits `<name>-start` and `<name>-end`, a
  WeekPicker the week's first day. `required` makes it invalid while empty, a form reset puts the
  picker's default back, and a disabled `<fieldset>` disables its segments.
- **Attributes and properties.** `value` is a property (a range's `{ start, end }`), set before
  the upgrade; `open` and `default-open`, `modal`, `close-on-select`, `locale`, `min` and `max`
  are attributes. The Root fires `valuechange`, `openchange`, `visiblemonthchange` (or
  `visibleyearchange`) and `incompletechange`.

## Scheduler

```html
<hamur-scheduler locale="en-US" min-time="08:00" max-time="18:00">
  <hamur-scheduler-heading></hamur-scheduler-heading>
  <hamur-scheduler-prev-button><button>‹</button></hamur-scheduler-prev-button>
  <hamur-scheduler-today-button><button>Today</button></hamur-scheduler-today-button>
  <hamur-scheduler-next-button><button>›</button></hamur-scheduler-next-button>
  <hamur-scheduler-grid></hamur-scheduler-grid>
</hamur-scheduler>
```

- **An empty Grid or Agenda renders its content**, the web spelling of the five's children
  function: the header row of HeaderCells, the all-day row and one row per slot, each Slot with
  its Events (the event's `title` as text) followed by a MoveHandle and, for a timed segment, a
  start and an end ResizeHandle, the Placeholder and the NowIndicator; the month view's weeks of
  Slots with their Events; the Agenda's AgendaDays, each with its AgendaHeading and Events, before
  an Empty the author wrote. Elements are kept by key, so a focused Slot or handle stays while the
  range or the events change. A Grid or an Agenda the author fills (or a server template wrote) is
  the author's: its Slots read `start` or `date`, its Events and handles the `event` and `segment`
  properties.
- **Not a form control.** `events`, `view`, `date` and `value` are properties; `locale`,
  `min-time`, `max-time`, `slot-duration` and the other options are attributes. The Root fires
  `viewchange`, `datechange`, `valuechange` and `eventchange`: a move or a resize is a request,
  which the app answers by setting `events` again. The status region is the Root's last child.

## Data lists

```html
<hamur-transfer-list name="extras">
  <hamur-transfer-list-source>
    <hamur-transfer-list-label>Available</hamur-transfer-list-label>
    <hamur-transfer-list-list>
      <template>
        <hamur-transfer-list-item>
          <hamur-transfer-list-item-text></hamur-transfer-list-item-text>
        </hamur-transfer-list-item>
      </template>
    </hamur-transfer-list-list>
  </hamur-transfer-list-source>
  <hamur-transfer-list-action action="moveToTarget"
    ><button>Add</button></hamur-transfer-list-action
  >
  <hamur-transfer-list-target>...</hamur-transfer-list-target>
</hamur-transfer-list>
```

- **Virtualizer.** `<hamur-virtualizer>` renders a copy of its `<template>` for each item near the
  scroll position, which its `renderItem(element, item, index)` property fills; a
  `<template data-group-header>` is each group's header (`renderGroupHeader`), a
  `<template data-trailing>` the content after the last row. `items` and the callbacks are
  properties. With `layout="table"` the element goes around your `<table>`: its
  `<tbody data-slot="virtualizer">` is the Root, which holds a `<tr>` copy per item between the
  padding rows the element adds.
- **InfiniteScroll.** The Articles are your markup in the Feed; the Root calls its `onLoadMore`
  property when a Sentinel comes into view and waits for the promise it returns. Trigger wraps
  your `<button>`.
- **SortableList.** The List keeps its `<hamur-sortable-list-item>`s in the order of the Root's
  `value` (a property); an Item's `value` is its attribute or property. Handle and MoveButton
  wrap your `<button>`; a MoveButton's `to` is its attribute or property. `valuechange` reports
  the new order. Form-associated: the form gets one entry per item under the root's `name`.
- **GridList.** The rows are your `<hamur-grid-list-item>`s, each with one ItemContent cell that
  holds its own buttons and links; an Item's `value` and `onAction` are properties. The status
  region follows the Root.
- **EmojiPicker.** `data` is a property of the Root (an `EmojiData` object, or a function that
  returns one or a promise). The List renders its groups, rows and emoji from it; each generated
  Group, Row and Item takes its model as the `group`, `row` or `cell` property. Search,
  SearchClear, Category and SkinToneItem wrap your `<input>` or `<button>`. `emojiselect`,
  `valuechange`, `searchchange` and `skinTonechange` report the changes. Form-associated when
  `selectable`: the form gets the chosen emoji under `name`. The status region follows the Root.
- **TimePicker and TimeRangePicker.** As the date pickers, with a TimeField in the Control. A List
  or a Column renders a `<hamur-time-picker-option>` (`<hamur-time-range-picker-option>`) per
  time, each with its model as the `option` property, and Columns renders a Column per segment
  of the field when it has none. The range's value is a property. Form-associated, with no hidden
  input.
- **Sidebar.** `<hamur-sidebar>` and its parts; Trigger, Close, GroupTrigger, GroupAction,
  MenuButton (your `<a>`), MenuAction and SubmenuTrigger wrap your element. `labels`,
  `drawerQuery` and `actionsRef` are properties; `openchange`, `draweropenchange` and
  `widthchange` report the changes. The MenuButton binds to the link inside it, also through
  another part's wrapper: `<hamur-tooltip-trigger>` inside a MenuButton puts the tooltip on the
  same link. A server template that wants local storage applied before the upgrade writes the
  `<script>` of `getSidebarPrehydrationScript` (from `@hamur/ui-web/server`) as the Root's last
  child, as the five render it; without one the stored state is applied when the Root upgrades.
- **Lightbox.** `<hamur-lightbox>` and its parts; Trigger, Close, Previous, Next, ZoomIn,
  ZoomOut, AutoplayControl, FullscreenButton and Thumbnail wrap your `<button>`, Image your
  `<img>`. `items` and `labels` are properties; `openchange`, `valuechange`, `zoomchange` and
  `playingchange` report the changes. The Viewport renders its `<template>` once per index it keeps
  rendered and gives each Slide, Image and Caption in a copy its `index`; an empty Caption shows
  the item's caption and an empty Value "2 of 5".
- **Calendar Heatmap.** `<hamur-calendar-heatmap>` and its parts. A Grid wrapping an empty
  `<table>` renders its own header and body from the layout, in either orientation; `data`,
  `getLevel`, `getAriaValueText` and `labels` are properties; `valuechange` and `highlightchange`
  report the changes. A LegendItem's `level` is its key. A Caption cannot be written inside the
  `<table>` in HTML (the parser moves it out), so `labels.grid` names the grid.
- **Availability Grid.** `<hamur-availability-grid>` and its parts. A Grid wrapping an empty
  `<table>` renders its own header and body from the layout; a `-day-header` takes `day` and a
  `-time-header` `time`, and each puts what you wrote in its `<th>` in a `<button>`. `value`,
  `days`, `responses`, `labels`, `isSlotUnavailable` and `getLevel` are properties; `valuechange`
  reports the changes. Form-associated: the form gets the free times under the Root's `name`. A
  Caption cannot be written inside the `<table>` in HTML (the parser moves it out), so
  `labels.grid` names the grid.

- **Inline Completion.** `<hamur-inline-completion>` wraps `<hamur-inline-completion-input>` (a
  `<textarea>` or `<input>`), or a `<hamur-prompt-input-input>`, then
  `<hamur-inline-completion-ghost>` and `<hamur-inline-completion-accept>` (a `<button>`). The Input
  renders the key description after the field and the Root the status region last. Give the root
  `display: block`.
- **Prompt Input.** `<hamur-prompt-input>` wraps a `<form>`, `<hamur-prompt-input-input>` a
  `<textarea>` and `<hamur-prompt-input-submit>` a `<button>`. `onSubmit`, `submitAction`,
  `onActionError`, `onStop`, `history` and `labels` are properties of the Root. The Input adds the
  key description (`<hamur-prompt-input-key-hint>`) after its textarea and the Root the status region
  (`<hamur-prompt-input-status>`) as the form's last child.
- **Image Compare.** `<hamur-image-compare>` with `<hamur-image-compare-before>`,
  `<hamur-image-compare-after>`, `<hamur-image-compare-divider>` and
  `<hamur-image-compare-handle>`, which holds the `<input type="range">` (the author's, else one it
  adds) and moves its own `aria-label` and `aria-labelledby` onto it. The direction is read from
  `dir` or a `direction` around the Root; a `value` attribute is the starting value.
- **Log.** `<hamur-log>` with `<hamur-log-viewport aria-label>`, `<hamur-log-content>`,
  `<hamur-log-item>`, `<hamur-log-jump-to-end>` (without content it says how many items are new) and an
  empty `<hamur-log-status>`. The elements have no prehydration script.
- **Citation.** `<hamur-citation>` takes `sources`, `references` and `actionsRef` as properties. `<hamur-citation-trigger
  sources="alpha beta">` wraps your `<button type="button">`; `<hamur-citation-note-ref source>`, the
  list link and a back link wrap your `<a>`. The popup's parts are the Popover's, then
  `<hamur-citation-list>` with one `<hamur-citation-list-item source>` per source. A part with no
  content of its own shows its default text. A Trigger none of whose sources is known stays your
  button.

- **Wheel Picker.** `<hamur-wheel-picker>` with `<hamur-wheel-picker-column-label>`,
  `<hamur-wheel-picker-indicator>` and `<hamur-wheel-picker-column>`. A column renders a
  `<hamur-wheel-picker-item>` per entry of its `items` property; in HTML alone, write the items
  yourself (their `value` attributes are the items) and set `default-value` on the column. A column
  with a `name` adds a hidden input after itself. Give the columns and items `display: block`.

- **Reasoning Disclosure.** `<hamur-reasoning-disclosure status="running">` with
  `<hamur-reasoning-disclosure-trigger>`, `-time` (without content it says how long the run has taken),
  `-panel`, `-viewport` and an empty `-status`, outside the trigger and the panel.

- **Message Thread.** `<hamur-message-thread>` with `-viewport`, `-content`, `-date-separator`,
  `-unread-marker`, `-jump-to-end` and `-status`; one `<hamur-message-thread-message>` per message
  with `<hamur-message-thread-author>`, `-time` and `-body`; and
  `<hamur-message-thread-branches>` with `<hamur-message-thread-branch-previous>`,
  `<hamur-message-thread-branch-count>` and `<hamur-message-thread-branch-next>`, where previous and next wrap your `<button>`. `date` and `format` are properties. The
  elements have no prehydration script.

- **List Detail.** `<hamur-list-detail>` with `-list`, `-item`, `-detail`, `-title`, `-back` and `-empty`.
  An Item and a Back wrap your `<button>`, or your `<a href>` with `native-button="false"`; an Item's
  `value` is an attribute. A `value` attribute on the Root is the starting value and the property
  controls it; `valuechange` and `stackedchange` report changes, and `initialFocus` and `finalFocus`
  are properties. Give the Root, the List and the Detail `display: block`: the panes are observed as
  painted. The Title gets `role="heading"` with `aria-level="2"`, and the Detail is named by it only
  with a role of its own (`role="region"`).
- **Link Card.** `<hamur-link-card>` with `<hamur-link-card-link>`, which wraps your `<a>`. The Root
  listens on its own element, so an ancestor hears one click for a press on the surface. The Root is
  a custom element, so it cannot be a table row.
- **Alphabet Index.** `<hamur-alphabet-index>` with `<hamur-alphabet-index-section value>`,
  `<hamur-alphabet-index-list>`, one `<hamur-alphabet-index-item value>` per letter, which wraps your
  `<button>`, and `<hamur-alphabet-index-bubble>`, which shows the letter under the pointer while it has no
  content. `actionsRef` and `labels` are properties.

- **Voice Recorder.** `<hamur-voice-recorder>` around its `-trigger`, `-pause`, `-cancel` (each
  wraps your `<button>`), `-time`, `-waveform` (wraps your `<svg>`), `-audio` (wraps your
  `<audio>`), `-error` and `-status`. It adds its file input itself. The recording is the `value` property; one
  set before the element connects is the default, which a form reset restores. To play a take in a Media
  Player, put `<hamur-media-player-media>` with your `<audio>` inside `-audio`.

- **Payment Card.** `<hamur-payment-card>` around `<hamur-payment-card-number>`, `-expiry` and
  `-cvc`, each wrapping your `<input>` and submitting its digits under its `name`, and
  `<hamur-payment-card-brand>`. `brandchange` reports the brand (`detail: { value, details }`), as does
  the `onBrandChange` property.

- **Truncated Text.** `<hamur-truncated-text>` around `<hamur-truncated-text-text>`, whose string is
  its content or its `text` attribute, and the portal, positioner, popup and arrow of a Tooltip. An
  empty popup shows the whole string.
- **Bottom Navigation.** `<hamur-bottom-navigation>` (`role="navigation"`) with
  `<hamur-bottom-navigation-list>` and one `<hamur-bottom-navigation-item>` per destination, holding
  `<hamur-bottom-navigation-link>`, which wraps your `<a>`, and its `-icon`, `-label` and `-badge`.
  Each Item is an instance of its own; the Root finds them in the page. `scrollContainer` is a
  property; `collapse-on-scroll` and `navigation-keys` are attributes.
- **Drill-down Menu.** `<hamur-drill-down-menu>` (`role="navigation"`) around
  `<hamur-drill-down-menu-viewport>` and its `<hamur-drill-down-menu-level>`s, each an instance of
  its own, with `-back`, `-title` (a level 2 heading), `-list`, `-item`, `-link` and `-trigger`.
  A Link wraps your `<a>`, a Back and a Trigger your `<button>`; `value` is an attribute of a
  Level and a Trigger, `active` of a Link. `path`, `labels` and `onPathChangeComplete` are
  properties of the Root, and `pathchange` reports a change.
- **TransferList.** `items` is a property of the Root. Each side's List renders its `<template>`
  once per item the side shows and gives every `<hamur-transfer-list-item>` in a copy the item as
  its `value`; an ItemText with no children shows the item's label, and a server template's copies
  are kept. Action and Filter wrap your `<button>` and `<input>`. Form-associated: the form gets
  one entry per chosen item under the root's `name`.
- **DataTable.** `<hamur-data-table>` goes around your `<table>`, whose own parts are its native
  elements marked with the part's `data-slot` (`<thead data-slot="data-table-header">`,
  `<tr data-slot="data-table-row" value="ada">`, `<th data-slot="data-table-column-header"
  column="name">`, `<td data-slot="data-table-cell">`), as the HTML parser keeps them in a table
  where it moves a custom element out. Their options are attributes (`disabled`,
  `selectable="false"`, `column-index`) and, for a value or a callback, properties (`value`,
  `onAction`), read again whenever you set one. SortTrigger wraps your `<button>`; it, SortIndicator, RowCheckbox,
  SelectAllCheckbox and CheckboxIndicator are elements inside the cells. The status region follows
  the table. `sortchange` and `valuechange` report the sort and the selection; the page orders its
  rows.
- **Treegrid.** `<hamur-treegrid>` goes around your `<table>`, with the same native parts as
  DataTable marked `data-slot="treegrid-…"` (`treegrid-header`, `treegrid-body`, `treegrid-row`,
  `treegrid-column-header`, `treegrid-row-header`, `treegrid-cell`). `items`, `getItemChildren`
  and `loadChildren` are properties of the Root, as are `expanded` and `value`. The body's rows are
  the tree's visible rows, which the page draws: set `renderRow(row, index)` on the
  `<tbody data-slot="treegrid-body">` to return a `<tr>` for a row (clone a `<template>`), and
  Treegrid keeps one element per visible row, marks it as the row and sets its `row` property.
  A `<tr data-slot="treegrid-row" value="src">` written on the server is matched by its `value`
  (the item's string value). RowToggle and RowCheckbox are elements inside the row header; they
  and SortTrigger, SortIndicator, SelectAllCheckbox and CheckboxIndicator follow DataTable. The
  indentation comes from `--treegrid-row-level` on the row header. `expandedchange`, `sortchange`
  and `valuechange` report the state. Every visible row is a DOM row: there is no windowing.

## Trees

```html
<hamur-tree name="file" aria-label="Files">
  <hamur-tree-item value="docs">
    <hamur-tree-item-content
      ><hamur-tree-item-text>Docs</hamur-tree-item-text></hamur-tree-item-content
    >
    <hamur-tree-group>
      <hamur-tree-item value="intro">
        <hamur-tree-item-content
          ><hamur-tree-item-text>Intro</hamur-tree-item-text></hamur-tree-item-content
        >
      </hamur-tree-item>
    </hamur-tree-group>
  </hamur-tree-item>
</hamur-tree>
```

- **Tree and TreeSelect.** The Items are your markup: an Item's `value` is its property, else its
  attribute, its depth and parent the Items around it, and a `<hamur-tree-group>` inside an Item
  holds its children (a TreeSelect's are `hamur-tree-select-*`, in its Popup). A closed Group
  keeps its element, `hidden`, and its children leave the document until it opens, as the five
  unmount them. An Item that holds a Group is a parent already, open or closed and at any depth, so
  a folder inside a folder needs no `expandable`: set it on a parent whose children `loadChildren`
  brings later and whose markup has no Group yet. `value` and `expanded` are properties with a
  `valuechange` and an `expandedchange` event; the Root fires `highlightchange` too, a TreeSelect
  `openchange`. The Tree's status region is the Root's next sibling, a TreeSelect's the Tree's.
- **Cascader.** The Columns render a copy of their `<template>` (else a Column) per column of
  the open path or the search results, and each Column a copy of its own (else an Item with its
  ItemIndicator, ItemText and ItemIcon) per item; each copy's Column gets its `column` property,
  each Item its `value` and `column`. `items`, `getItemChildren`, `itemToStringLabel` and the
  other functions are properties of the Root, which fires `valuechange`, `openchange`,
  `inputvaluechange` and `highlightchange`. Without a Popup the Columns are the control, inline.
- **Form controls.** The roots of a Tree, a TreeSelect and a Cascader are form-associated with no
  hidden input: the form gets the value under the root's `name`, one entry per value when
  `multiple`, a `required` root with no value is invalid, a disabled `<fieldset>` disables it,
  and a form reset puts back the value the root started with and leaves the expansion.
- **JsonTreeView.** The Root renders a copy of its `<template>` (else the row of a Toggle, a Key,
  the Value and the Count, then a Group) per top-level node, and each Group one per member while
  it is shown; every Item in a copy gets its `node` property. An empty Key, Value or Count shows
  the node's text, a query's matches in a `<mark>`. `value` is a property; the Root fires
  `expandedchange`, `highlightchange` and `matchcountchange` and calls its `onItemCopy`
  property. The status region and the type descriptions follow the Root. Not a form control.
  With `virtualized` the Root renders its rows in a `<hamur-virtualizer>` on the tree's rows
  instead: only the rows near the scroll position of its scrolling ancestor, flat, each a copy of
  the `<template>` without its Group; a Virtualizer a server template wrote is adopted.
- **Server markup.** Copies a server template wrote (one per node, column or item, in order)
  are kept as the first render's when the element upgrades, else replaced; a Key, Value, Count,
  ItemText or Value whose text is the part's own text stays the part's to update. `modal` of a
  TreeSelect and a Cascader defaults to `true`, as in the five.

## Server rendering

The markup is yours, so a server template renders it as it is. What a template cannot know is the
attributes the parts write (`role`, `aria-*`, `data-*`): `@hamur/ui-web/server` returns them.

```ts
import { renderAttributes } from '@hamur/ui-web/server'
import { switchPrimitive } from '@hamur/ui-core/switch'

const attributes = renderAttributes(switchPrimitive, 'root', { defaultChecked: true })
// `<hamur-switch checked ${attributes}>`
```

For markup with several elements, `renderFragment` writes every part's attributes at once: the
elements of the entries the server imported read their options from the markup and bind to their
roots as they do when they upgrade. The markup is kept as written. Of the elements a part adds,
the one it renders inside its own (a slider thumb's `input`) and the copies of a `<template>` (a
list's rows) are written, and the elements adopt them; the browser adds the others (a status
region) when it upgrades. An absent part's element gets only its `hidden`, its children as
written. What the browser would not take as the server's is left to it: an attribute the element
reads as its author's (an option, a part's `aria-label`) where the author did not write it, and an
id the author did not write, with the attributes that name one (`for`, `aria-labelledby`), since
the ids the browser generates are not the server's. A property the page's script sets (a radio's
`value`) is not in the markup, so the server renders without it.

```ts
import '@hamur/ui-web/switch'
import { renderFragment } from '@hamur/ui-web/server'

renderFragment(
  '<label><hamur-switch checked><hamur-switch-thumb></hamur-switch-thumb></hamur-switch> Wi-Fi</label>',
)
// <label><hamur-switch checked data-slot="switch" role="switch" aria-checked="true" tabindex="0"
//   data-checked><hamur-switch-thumb data-slot="switch-thumb" data-checked>…
```

An element that upgrades over those attributes writes none of them again. A composite's items register with their root when they bind: the tab
stop and an item's index (`data-index`) are written then, and an item links its ToggleGroup after
its first write, as the five write them in their effects after hydrating.

## Styling before the upgrade

The package injects no stylesheet, so it works under a strict `style-src` Content Security Policy.
A wrapper part gets `display: contents` through `element.style` when it connects; for the moment
before that, an app adds:

```css
:where(hamur-dialog-trigger, hamur-popover-trigger):not(:defined) {
  display: contents;
}
```

## Known differences

- **`stopPropagation()` skips the part.** The parts handle events from one listener per event type
  on the document (or the shadow root that holds them), after your listeners. A listener that
  stops the event's propagation before it gets there skips the part's handling too, which in the
  framework packages it does not. Use `preventDefault()` for the browser's default action, and
  `preventBaseUIHandler()` to skip the part on purpose. A popup's Escape dismissal, also on the
  document, waits for the parts' handlers: an Escape a part stopped (an Input clearing its query)
  does not close the popup.
- **A press on a Switch's thumb focuses the Switch.** Its `mousedown` is prevented (no text
  selection starts there), so WebKit's next Tab or Shift+Tab starts from the Switch, not from the
  thumb inside it.
- **Events that do not bubble** (`focus`, `blur`, `mouseenter`, `pointerenter`) are handled on the
  element itself, in the order the listeners were added.
- **An attribute a part writes is the part's.** Writing one of them in the markup (`role`,
  `aria-orientation`) does not override it: the part writes its own value. The framework packages
  let the author's prop win.
- **No `render` and no state classes.** The element is yours already; style it from the data
  attributes (`[data-checked]`).
- **Server references.** `renderAttributes` evaluates one part, so a reference to another part's
  generated id (`aria-controls`) is written by the element when it upgrades.
- **No children function.** A value part (`hamur-progress-value`, `hamur-meter-value`) shows the
  formatted value; for other text, write it in a plain element and update it from `valuechange`
  or the root's `value` property.
- **A part is inline until styled.** A part the five render as a `<div>` (`hamur-progress`,
  `hamur-meter-track`) is a custom element, so it is `display: inline` until the page gives it
  `display: block`. A provider (`hamur-direction-provider`, `hamur-csp-provider`) is `display:
  contents`.
- **Parts wait for their root.** A part outside its root does not throw; it binds when a root it
  belongs to connects.
- **An absent part keeps its element.** A part the five do not render (an Indicator while
  unchecked, an Error while valid) is `hidden` with none of its attributes, and its children leave
  the document until it is present again; a `display` you give it needs `:not([hidden])`.
- **A focus or blur cannot be prevented.** They are not cancelable, so a `preventDefault()` on
  one does not skip the part's handling, which React's synthetic event let it do.
- **No controlled mode.** A property you set (`open`, `value`) is the part's starting point, not a
  value it waits for: the part changes it on interaction and fires its change event, and writing
  the property back from the handler gives the controlled behavior. An Input's (and Field.Control's)
  `value` set by property is shown by its `<input>` and reaches the Field as a change: filled,
  dirty and validated, and validated on blur when set in the blur's task.
- **`false` is an absent attribute.** A boolean the five warn about when given `false`
  (`keep-mounted`) is not written; an attribute present is `true`. A Field's `dirty` or `touched`
  set to `false` is unset, so the Field's own state shows, and a Form's `<form>` always gets
  `novalidate`.
- **Light DOM only.** No part has a shadow root, since the parts reference each other by id and an
  id does not cross a shadow boundary (decision 92).

## Testing

The package's own tests run in Chromium (custom elements and their upgrades are the browser's):
`bunx vitest run --project web`. The upstream tests and the layer's suites run on the elements
through the neutral layer, in jsdom (`NEUTRAL_COMPONENTS=<id> bunx vitest run --project neutral-web`;
`web-jsdom-internals.ts` gives jsdom's `ElementInternals` the form side) and in Chromium (`VITEST_ENV=chromium`), with the adapter in `tests/ui/src/neutral/web-adapter.ts`. In jsdom the adapter swaps the 16 ms animation frame for a `setTimeout(0)`, as upstream's setup does, and `render` ends with a macrotask, so a popup's frame-deferred initial focus has landed when it resolves (BN-722). For a component
supported by all five neutral adapters, add its ID to `common` in `scripts/ui/lib/neutral-components.ts`.
The `neutral-web` project runs these components alongside the layer's own tests (`test/neutral/`). `test/ssr-html.test.ts` is the web column of the server HTML
parity (`bun scripts/ui/ssr-html/ssr-html.ts <id>`), and `bun scripts/ui/canary.ts web primitive` and `web
layer --neutral` prove a run reaches the renderer and the adapter.

## Announcement Banner

`import '@hamur/ui-web/announcement-banner'`: `<hamur-announcement-banner>` with `-region`, `-item`, `-close` and `-status` elements.

```html
<hamur-announcement-banner>
  <hamur-announcement-banner-status></hamur-announcement-banner-status>
  <hamur-announcement-banner-region>
    <hamur-announcement-banner-item value="release">
      Version 4 is out.
      <hamur-announcement-banner-close><button>x</button></hamur-announcement-banner-close>
    </hamur-announcement-banner-item>
  </hamur-announcement-banner-region>
</hamur-announcement-banner>
```

`items` is the queue (`AnnouncementBannerMessage`), `{ value, priority?, announcement?, dismissible? }`; the Root shows the one with the highest priority that is not dismissed. It is a `region`, not the `banner` landmark. `dismissed`, `defaultDismissed`, `storageKey`, `storage`, `finalFocus`, `labels` and `actionsRef` are the Root's too. `readAnnouncementBannerStorage(cookieHeader, key)` reads the dismissed values of `storage="cookie"` on a server. Set `items` as a property of the Root; until then the server's `hidden` stays as it is. `dismissedchange` is its event. A server writes the string of `getAnnouncementBannerPrehydrationScript({ items })` from `@hamur/ui-web/server` in a `<script>` as the Root's last child.

## Sticky

`import '@hamur/ui-web/sticky'` defines `<hamur-sticky>`. The element itself is the layer: give it
`display: block` with its `position`, and write a `<header>` or `<nav>` inside it. `side`, `stack` and
`scroll-padding` are attributes; `revealTarget`, `onStuckChange` and `onRevealedChange` are properties,
and `stuckchange` and `revealedchange` report the changes. No attribute holds `revealTarget`: a server
template's reveal bar shows until your script sets it.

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

`import { TableOfContents } from '@hamur/ui-web/table-of-contents'`: a Link wraps your `<a>`; `value` (the starting value) and `focus-target` are attributes, `labels` a property, and a change dispatches `valuechange`.

```html
<hamur-table-of-contents>
  <hamur-table-of-contents-list>
    <hamur-table-of-contents-item>
      <hamur-table-of-contents-link><a href="#install">Install</a></hamur-table-of-contents-link>
    </hamur-table-of-contents-item>
  </hamur-table-of-contents-list>
</hamur-table-of-contents>
```

The Root is a `<nav>` named "On this page" (`labels`, `aria-label` or `aria-labelledby` replace it);
the current Link has `aria-current="location"`, and it and its Item have `data-active`. The browser
follows a Link, so the page scrolls as its CSS says (`scroll-behavior`, `scroll-padding-top`,
`scroll-margin-top`); a Root that scrolls itself needs `overflow-y: auto` or `scroll`.

## Header

`import '@hamur/ui-web/header'` defines `<hamur-header>` (`role="banner"`) and `<hamur-header-row>`.
The elements are the parts themselves: give them `display: block` and write no `header` around them.
`scroll-padding` is an attribute of the header and `scroll-policy` of a row; `stuckchange`,
`hiddenchange` and `compactchange` report the changes.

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

`import '@hamur/ui-web/repeater'` defines `<hamur-repeater>` and its `-list`, `-item`, `-add`,
`-remove`, `-handle`, `-move-button` and `-undo`.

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

A `<template>` in the List is rendered once per row. A `data-field="price"` element in it is named
after the row, each row element has the item as its `value`, and the bubbling `rowrender` event
(`{ row, element }`) is where the app writes the item into the row. Without a template the rows are
the ones you write.

```html
<hamur-repeater name="lines">
  <hamur-repeater-list>
    <template>
      <hamur-repeater-item>
        <input data-field="title" />
        <hamur-repeater-remove><button>Remove</button></hamur-repeater-remove>
      </hamur-repeater-item>
    </template>
  </hamur-repeater-list>
  <hamur-repeater-add><button>Add line</button></hamur-repeater-add>
  <hamur-repeater-undo><button>Undo remove</button></hamur-repeater-undo>
</hamur-repeater>
```

## Search Highlight

`import '@hamur/ui-web/search-highlight'` defines `<hamur-search-highlight>`,
`<hamur-search-highlight-search>` (a Search Field whose value is the query: put
`<hamur-search-field-input>`, `-icon` and `-clear` inside), `<hamur-search-highlight-content>`,
`<hamur-search-highlight-count>`, `<hamur-search-highlight-previous>` and
`<hamur-search-highlight-next>` (each around your `<button>`). `querychange`, `indexchange` and
`countchange` report the changes.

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

`import '@hamur/ui-web/section-nav'` defines `<hamur-section-nav>` (`role="navigation"`),
`<hamur-section-nav-list>`, one `<hamur-section-nav-item>` per section around a
`<hamur-section-nav-link>`, which wraps your `<a>`, and `<hamur-section-nav-indicator>`. Name the Root
with `aria-label` or `aria-labelledby`.

```html
<hamur-section-nav aria-label="Repository">
  <hamur-section-nav-list>
    <hamur-section-nav-item>
      <hamur-section-nav-link active><a href="/code">Code</a></hamur-section-nav-link>
    </hamur-section-nav-item>
    <hamur-section-nav-item>
      <hamur-section-nav-link><a href="/issues">Issues</a></hamur-section-nav-link>
    </hamur-section-nav-item>
    <hamur-section-nav-indicator></hamur-section-nav-indicator>
  </hamur-section-nav-list>
</hamur-section-nav>
```

`navigation-keys` and `scroll-active-into-view` are attributes of the Root and `active` of a Link. An
`aria-current` other than `page` written on the `<a>` wins. In server HTML, to place the Indicator
before the elements upgrade, write the script of `getSectionNavPrehydrationScript`
(`@hamur/ui-dom`) in a `<script>` directly after the Indicator.

The Root takes `navigationKeys` (Left, Right, Home and End between the Links, on by default; every Link
stays a tab stop) and `scrollActiveIntoView` (on by default, for a List with `overflow-x: auto`). The
List gets `data-overflow-x-start` and `data-overflow-x-end` while it scrolls. Put the Indicator last in
the List, give the List a `position`, and place the Indicator with `--active-link-left` and
`--active-link-width`; `data-resizing` says to drop its transition for that frame.

## Loading Overlay

`import '@hamur/ui-web/loading-overlay'` defines `<hamur-loading-overlay>`,
`<hamur-loading-overlay-content>` and `<hamur-loading-overlay-overlay>`. `loading`, `delay` and
`min-duration` are attributes, `labels` and `finalFocus` properties, and `blockedchange` reports the
change.

Once `loading` has lasted `delay` (200 ms) the Overlay is rendered and the Content is `inert`, for at
least `minDuration` (500 ms). Focus inside the Content moves to the Root and returns afterwards
(`finalFocus`). The Root's last child is a status region that announces `labels.loading` and
`labels.loaded`; nothing rendered inside the Content while it is blocked is announced.

The children of an Overlay that is not shown leave the document. With `keep-mounted` they stay in it,
so a script can find a Cancel button or a progress bar there before the first load.

The component writes no layout style, so the app positions the two:

```css
[data-slot='loading-overlay'] {
  display: block;
  position: relative;
}
[data-slot='loading-overlay-content'] {
  display: block;
}
[data-slot='loading-overlay-overlay'] {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 70%);
}
[data-slot='loading-overlay-overlay'][hidden] {
  display: none;
}
```

## Save Bar

`SaveBar` from `@hamur/ui-web/save-bar`: `<hamur-save-bar>` around a `<hamur-save-bar-bar>` and,
beside it, an empty `<hamur-save-bar-status>`; `<hamur-save-bar-save>` and
`<hamur-save-bar-discard>` wrap your `<button>`. Set `forms`, `saveAction`, `onDiscard`,
`onActionError`, `labels`, `hotkey` and `actionsRef` (before the element connects) as properties.
`dirtychange` is dispatched with `{ value, details }`. Position the Bar in your CSS and hide it with
`[data-hidden]`.

## Rolling Number

`import '@hamur/ui-web/rolling-number'` defines `<hamur-rolling-number value="1234">`, which renders
its parts as native elements. `value`, `locale`, `trend`, `animated`, `announce` and
`announce-delay` are attributes; `format` is a property.

The digits that differ roll when `value` changes, up when it grows and down when it shrinks
(`trend`); `animated="false"` or reduced motion swaps them at once. A visually hidden copy holds the
newest value as text for screen readers and copying; the drawn digits are `aria-hidden`. `announce`
says a new value once it has been still for `announce-delay` (1000 ms). `format` takes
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

## Camera Capture

`import '@hamur/ui-web/camera-capture'` defines `<hamur-camera-capture>` and its parts. `constraints`,
`detector`, `labels`, `actionsRef` and the callbacks are properties; `statuschange` and `capture` are also
events.

```html
<hamur-camera-capture>
  <hamur-camera-capture-video><video></video></hamur-camera-capture-video>
  <hamur-camera-capture-preview><img /></hamur-camera-capture-preview>
  <hamur-camera-capture-error-message></hamur-camera-capture-error-message>
  <hamur-camera-capture-start-trigger
    ><button>Start camera</button></hamur-camera-capture-start-trigger
  >
  <hamur-camera-capture-capture-trigger
    ><button>Take photo</button></hamur-camera-capture-capture-trigger
  >
  <hamur-camera-capture-retake-trigger><button>Retake</button></hamur-camera-capture-retake-trigger>
  <hamur-camera-capture-confirm-trigger
    ><button>Use photo</button></hamur-camera-capture-confirm-trigger
  >
  <hamur-camera-capture-stop-trigger><button>Stop</button></hamur-camera-capture-stop-trigger>
  <hamur-camera-capture-device-select><select></select></hamur-camera-capture-device-select>
</hamur-camera-capture>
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

`import '@hamur/ui-web/stories'` defines `<hamur-stories>` and its parts:
`-progress`, `-progress-segment`, `-autoplay-control`, `-mute-button`, `-viewport`, `-item`,
`-previous` and `-next`. The four controls wrap your `<button>`. `labels` and `actionsRef` are
properties; `count`, `duration`, `index` and the `default-*` values are attributes.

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

`<hamur-swipe-actions>` and `-content`, `-actions`, `-action`, `-trigger`; an Action and a Trigger wrap
your `<button>`. The Root dispatches `opensidechange`. Give the elements `display: block`; select
them by `data-slot` as below.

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

- **Animated Image.** `<hamur-animated-image-image>` wraps your `<img>` and takes `src`, `still-src`,
  `src-set` and `sizes`; leave `src` off the `<img>`, so nothing loads before the element upgrades.
  With `still-src` it wraps the `<img>` in a native `<picture>` with its `<source>`: a custom element
  between them would take the `<img>` out of the picture's source selection.
  `<hamur-animated-image-still>` adds its own `<canvas>`, which your CSS places over the image.
  `loadingstatuschange` reports the loading of the shown image.

## Zoomable View

`import '@hamur/ui-web/zoomable-view'` defines `<hamur-zoomable-view>` and its parts
(`-viewport`, `-content`, `-zoom-in`, `-zoom-out`, `-reset`, `-pan`, `-value`). The buttons wrap your
`<button>`; `zoomchange` and `panchange` report the changes, and `labels` and `actionsRef` are
properties. An `<img>` that is all `<hamur-zoomable-view-content>` holds is the Content itself: it
takes the variables, and its own pixels set the double tap's zoom.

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
