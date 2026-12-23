# @hamur/ui-angular

Angular 22.2.4 adapter of the framework-agnostic `@hamur/ui-core` and `@hamur/ui-dom`. Standalone directives, signals, zoneless: no `NgModule`, no Zone.js. Ported: Switch, Field, Fieldset, Form, Dialog, Toolbar, Tabs, Accordion, ScrollArea, PreviewCard, Drawer, Toast, NavigationMenu, Select, Combobox, Autocomplete, Listbox, Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar, YearRangeCalendar, DateField, TimeField, DateTimeField, DurationField, MonthField, YearField, DatePicker, DateRangePicker, MonthPicker, MonthRangePicker, YearPicker, YearRangePicker, Pagination, Rating, RatingDisplay, FileUpload, ColorPicker, ColorSwatch, ColorSwatchPicker, Tree, TreeSelect, Carousel, GridList, EmojiPicker, DataTable, Treegrid, Stepper, Splitter, Breadcrumb, PasswordInput, TagsInput, TagGroup, Tour, Editable, SearchField, Cascader, ImageCropper, SignaturePad, Composite, FocusTrap, MeterGroup, ProgressGroup, AngleSlider, Clipboard, Virtualizer, QrCode, Timer, FloatingPanel (Menu has its own section below), Marquee, SegmentGroup, MediaPlayer, Scheduler, TransferList, MaskedInput, MentionInput, CurrencyInput, PhoneInput, TextareaAutosize, WeekCalendar, WeekPicker (Menu has its own section below).

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).

```ts
import { Component } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'app-example',
  imports: [Switch],
  template: `
    <span hamurSwitchRoot class="switch" (checkedChange)="onChange($event.checked, $event.details)">
      <span hamurSwitchThumb class="thumb"></span>
    </span>
  `,
})
export class Example {}
```

Each part folder exports its directives and an `imports` array named after the component (`Switch`, `Field`, `Fieldset`, `Form`), so `imports: [Field]` brings in every part. `import { SwitchRoot } from '.../switch'` imports one directive. Every directive of an array is exported from the same entry point, including the parts an array takes from another component (`Autocomplete`'s combobox parts, `ContextMenu`'s menu parts, `OTPField`'s `Separator`): an ahead-of-time compiler imports each directive a template uses from the module the array came from, and leaves the component uncompiled, without a diagnostic in the Analog plugin, when that module does not export it (BN-269; `test/aot.test.ts` checks every array and compiles `Autocomplete` and `ContextMenu` with ngtsc).

## Install

```sh
npm install @hamur/ui-angular @angular/core rxjs
```

`@hamur/ui-core` and `@hamur/ui-dom` install with it.

## Decisions

These were made before the parts were written, then checked against the upstream tests. Where a decision turned out to be wrong, the change is noted in "Known differences".

### Selectors: attribute directives, no host elements

Upstream renders exactly one element per part (`Switch.Root` renders a `span` and a sibling `input`; `Field.Root` a `div`). An Angular component with an element selector (`<base-switch-root>`) would add a tag that upstream does not have, and break CSS selectors such as `fieldset > legend`. So every part is an attribute directive that is applied to the element the consumer writes:

| Upstream                                                         | Selector                                                                                                                           | exportAs                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `Switch.Root`, `Switch.Thumb`                                    | `[hamurSwitchRoot]`, `[hamurSwitchThumb]`                                                                                          | `hamurSwitchRoot`, `hamurSwitchThumb` |
| `Field.Root`, `Item`, `Label`, `Description`, `Error`, `Control` | `[hamurFieldRoot]`, `[hamurFieldItem]`, `[hamurFieldLabel]`, `[hamurFieldDescription]`, `[hamurFieldError]`, `[hamurFieldControl]` | `hamurFieldRoot` and so on            |
| `Field.Validity`                                                 | `ng-template[hamurFieldValidity]`                                                                                                  | `hamurFieldValidity`                  |
| `Fieldset.Root`, `Fieldset.Legend`                               | `[hamurFieldsetRoot]`, `[hamurFieldsetLegend]`                                                                                     | `hamurFieldsetRoot` and so on         |
| `Form`                                                           | `[hamurForm]`                                                                                                                      | `hamurForm`                           |

Field, Fieldset and Form (BN-475) are generated over `fieldPrimitive`, `fieldsetPrimitive` and `formPrimitive` (`src/<id>/parts`, hooks in `fieldParts.ts`, `fieldsetParts.ts`, `formParts.ts`); the controls inside still read `injectFieldContext()`, `injectFormContext()` and `injectLabelable()`, which are signals over the primitives' contexts. `Field.Control` is still `FieldControl`, the base of Password Input's, Search Field's and Textarea Autosize's inputs. Its Enter (touch, then commit after the Form's implicit submission) is dom's `FieldEnter` (BN-623). `ANGULAR_NAMES` also takes `providers` (names added to a slot's `providers`) and `payloads` (the first member of a callback output, `values` for `formSubmit`).

ToggleGroup and RadioGroup (BN-483) are generated over `toggleGroupPrimitive` and `radioGroupPrimitive` (`src/toggle-group/parts`, `src/radio-group/parts`, hooks in `toggleGroupParts.ts` and `radioGroupParts.ts`) and their roving focus is the dom engine's: a Toggle or Radio links its group's instance (`setGroup`), and `PartHooks.late` binds a group's element after the items inside it. `ToggleGroup.context` and `RadioGroup.context` stay as views over the instance; the hand-written composite root (`composite`) is gone. Toolbar (BN-484) is generated over `toolbarPrimitive` (`src/toolbar/parts`, hooks in `toolbarParts.ts`): its buttons, inputs and links are repeated slots of the Toolbar's instance, a toggle group in it hands its toggles to the Toolbar's engine (`setToolbar`), and components that read `COMPOSITE_ROOT` inside a Toolbar get the engine as that context.

Tabs (BN-485) and Accordion (BN-486) are generated too (`src/tabs/parts`; `src/accordion/parts` for the Root and `src/accordion/item` for Item, Header, Trigger and Panel, hooks in `tabsParts.ts` and `accordionParts.ts`): the contexts `injectTabsRootContext`, `injectTabsListContext`, `injectAccordionRootContext` and `injectAccordionItemContext` are holders the Root's and Item's hooks fill from the instances. `ANGULAR_NAMES` also takes `generics` and `specPart`. ScrollArea (BN-487) is generated over `scrollAreaPrimitive` (`src/scroll-area/parts`, hooks in `scrollAreaParts.ts`); the Root context keeps its signals and handlers, not the element holders and setters.

ContextMenu's hooks (`injectContextMenuRoot`, `injectContextMenuTrigger`) live in `src/context-menu/contextMenuParts.ts` and pass `contextMenuPrimitive` through the menu entry's `rootHooks`; the Menu and Menubar entries never import it, so a page without a ContextMenu does not carry the context-menu runtime (BN-584, `docs/design/log/as-built/584-angular-context-menu.md`).

A component that shipped before the generator keeps its public class, selector and `exportAs` through `ANGULAR_NAMES` in `scripts/ui/gen-parts.ts` (`Separator`: `[hamurSeparator]`, `exportAs: hamurSeparator`; `Button`: `[hamurButton]`, `exportAs: hamurButton`, generated since BN-466, with `disabled`, `focusableWhenDisabled` and `nativeButton`; `Input`: `[hamurInput]`, `exportAs: hamurInput`, generated since BN-467; `Toggle`: `[hamurToggle]`, `exportAs: hamurToggle`, generated since BN-468 with `hooks: { from: '../toggleParent', name: 'injectToggleParent' }`, the generator's field for a function the part calls with its owner and passes to `injectPart`; `Avatar`: `[hamurAvatarRoot]`, `[hamurAvatarImage]` and `[hamurAvatarFallback]`, generated since BN-469, with `hooks` for the Image and Fallback (`src/avatar/avatarParts.ts`), `members` (`imageLoadingStatus`), `injected` (`setImageLoadingStatus`, a function the field initializer calls and keeps as the member), `types` (`crossOrigin` stays `string | null`) and `host` (the Image's default `alt=""`, a static host attribute the template's own `alt` replaces)).

The default tag of an upstream part (`span`, `div`, `label`, `p`, `input`, `fieldset`, `form`) is the consumer's choice here. A directive on the wrong element is reported by the same development warnings upstream has (`nativeButton`, `nativeLabel`).
A part with a `type` attribute (a pressable part) on a `<button>` host whose `nativeButton` is false still gets `type="button"` (BN-627), as the other four frameworks give a button-tag part: a typeless `<button>` in a form would submit it. An author's static `type` wins.

### `render`

There is no `render` input. Choosing the element is what `render={<button />}` is for, and an attribute directive gives that natively: write `<button hamurSwitchRoot nativeButton>`. The element form of `render` is therefore covered by the template itself.

The function form `render={(props, state) => ...}` cannot be reached: a directive cannot replace its host element. State is exposed through `exportAs` instead (`<span hamurSwitchRoot #root="hamurSwitchRoot">{{ root.state().checked }}</span>`), through the `data-*` attributes, and through `className` as a function of state (below). `Field.Validity`, whose children are a function of state upstream, is an `ng-template` directive with the state as the template context (`<ng-template hamurFieldValidity let-state>`).

### `className` and `style`

Angular's own `class`, `[class.x]`, `[style.x]` and `[ngClass]` keep working and are never overwritten: the directive adds and removes only the classes and style properties it owns, with `classList` and `style.setProperty`. For the function-of-state form there is one input per name, `className: string | ((state) => string)` and `styleFn: (state) => Record<string, string | number>` (`style` is not usable as an input name: the template compiler reads `[style]` as the native binding). Both merge with the part's own values like upstream.

### Refs

An element ref is a template reference variable (`#el`); the directive instance is `#root="hamurSwitchRoot"`. The instance carries the same imperative handles upstream has as refs: `inputElement()` (Switch `inputRef`), `validate()` (Field.Root), `validate(name?)` (Form). `inputRef` is also accepted as an input holding `{ current }` or a function, so `ref` objects translate one to one.

### Events and `cancel()`

Every upstream callback `onXChange(value, details)` is an `output()` named `xChange` (`checkedChange`, `valueChange`, `formSubmit`) that emits one object `{ <name>: value, details }`: `{ checked, details }`, `{ value, details }`, `{ values, details }`. Angular outputs take one argument. `details` is the same object as upstream (`reason`, `event`, `cancel()`, `isCanceled`, `allowPropagation()`). `output.emit` is synchronous, so `details.cancel()` called in the listener is seen by the directive right after `emit` returns, as in React. `[(checked)]` is not supported for the reason Svelte's `bind:checked` is not: the two-way form has no `details`, so it cannot be canceled, and a bound input cannot be told apart from a controlled one.

Native DOM events are the consumer's own `(click)`, `(keydown)` and so on. `event.preventBaseUIHandler()` works: the directive installs its internal listeners after the template's listeners (in `ngOnInit`), so the consumer's listener runs first and the internal one checks the flag. A part adds one capturing listener per event type on its element (`captureOn`, `internals/renderBegin.ts`), shared by the part's marker that adds `preventBaseUIHandler` before any consumer listener sees the event, its render-pass start and the disabled guard; a part that handles nothing inside another part of the same root adds none (BN-582).

### Inputs and controlled state

Inputs use the upstream prop names as `input()` signals: `checked`, `defaultChecked`, `disabled`, `readOnly`, `required`, `nativeButton`, `id`, `name`, `form`, `value`, `uncheckedValue`, `invalid`, `dirty`, `touched`, `validate`, `validationMode`, `validationDebounceTime`, `match`, `errors`, `noValidate`, `actionsRef`. Boolean inputs use `booleanAttribute` so `<span hamurSwitchRoot disabled>` works. A prop is controlled when it is defined on the first read, the same rule as the other adapters. The Combobox root takes its two controlled pairs from core's `createControllableState` over `injectReactiveHost()` (`src/internals/reactiveHost.ts`: signals, `afterNextRender`, `DestroyRef`), with upstream's development warnings; `optimisticState` there keeps the value a change handler set as the value until the next render, for the pairs that were optimistic before. The popups' value pairs take theirs the same way, and so does every other controlled pair (BN-294): Checkbox `checked`, CheckboxGroup, RadioGroup, ToggleGroup, Tabs, Accordion, NumberField, OTPField, Listbox and Slider `value`, Switch `checked`, Toggle `pressed` and Collapsible `open`, each through `injectControllableState` with upstream's component and state names for the warnings (the adapter's own `useControlled` helper is gone). `syncControlledPopupProps` (`src/internals/popups.ts`) feeds a popup store's `openProp` and `triggerIdProp` through dom's `syncControlledProp`, upstream's `useControlledProp` (a defined prop is written, `undefined` writes nothing and the store keeps the uncontrolled value; the first values are taken in `ngOnInit`), in the roots of Dialog, AlertDialog, Drawer, Popover, Tooltip, PreviewCard, Menu (ContextMenu, Menubar menus and submenus through `MenuRootBase`), Select and Combobox/Autocomplete; `injectControllableState` (`src/internals/reactiveHost.ts`, a signal and a setter) holds Select's value, MenuCheckboxItem's `checked`, MenuRadioGroup's value and the menu filter's value; Drawer's `snapPoint` and NavigationMenu's value use `createControllableState` directly (NavigationMenu keeps its own pending value, cleared after a task or when the binding changes).

### Default inputs for a wrapping directive

A directive that hosts a part through `hostDirectives` (a styled layer's `[uiSelectContent]`)
cannot give the part's inputs other defaults by itself, and subclassing a part does not inherit its
`providers`. `provideDefaultInputs(Part, defaults)` does it: put it in the wrapper's `providers`.

```ts
@Directive({
  selector: '[uiSelectContent]',
  hostDirectives: [{ directive: SelectPositioner, inputs: ['side', 'sideOffset', 'align'] }],
  providers: [provideDefaultInputs(SelectPositioner, { sideOffset: 4 })],
})
export class SelectContent {}
```

- An input the app binds wins; a bound `undefined` reads as unbound and takes the default, as a
  React wrapper's `sideOffset = 4` parameter does.
- It applies to the part on the same element only (`inject(…, { self: true })`): a nested part of
  the same kind keeps Base UI's defaults.
- The parts that take it and their inputs, typed by the part (`T['ɵdefaultInputs']`): every
  positioner except Toast's (Select, Combobox and Autocomplete, Popover, Menu and Context Menu,
  Tooltip, Preview Card, Navigation Menu), for `side`, `sideOffset`, `align`, `alignOffset`,
  `collisionBoundary`, `collisionPadding`, `arrowPadding`, `collisionAvoidance` and
  `positionMethod`; `Tooltip.Provider`, for `delay` and `closeDelay`; `Slider.Root`, for
  `thumbAlignment`; `Autocomplete.Root`, for `open`, `inline` and `autoHighlight`;
  `Toast.Provider`, for `toastManager`, `timeout` and `limit`; `Collapsible.Root`, for
  `defaultOpen`. Other boolean inputs (`sticky`,
  `disableAnchorTracking`) are not covered: `false` is their default and cannot be told from unset.
  `Autocomplete.Root`'s `inline` and `autoHighlight` inputs and `Collapsible.Root`'s `defaultOpen`
  default to `undefined` for this (read as `false`), so a bound `false` wins over a provided
  `true`.
- Exported from the entry points of those parts (`@hamur/ui-angular/select`, `…/slider`, …).

### Context

Contexts are looked up through the element injector. A part that needs its root injects the root directive class (`inject(SwitchRoot)`, `inject(FieldsetRoot)`, `inject(FieldItem)`); shared state lives in plain classes behind tokens that the roots provide in their `providers`: `FIELD_CONTEXT` (`FieldContext`, created by `Field.Root`), `FORM_CONTEXT` (`Form`), `LABELABLE` (`Field.Root` and `Field.Item`, nested through `skipSelf`). Outside a Field or Form the tokens are absent and parts get an idle stand-in, as the other adapters do. Angular resolves injection through the template and not the DOM, so parts keep working when a later popup part moves its DOM elsewhere.

### Host bindings for `data-*`

`data-*`, `aria-*` and the other props the core functions return are not written with `host: { '[attr.x]': ... }`, because the set of keys is dynamic (the state attribute mapping comes from `@hamur/ui-core`). One `effect()` per part merges the core props (`mergeProps`, the same function the other adapters use), and `applyProps` (`src/internals/applyProps.ts`) diffs them onto the element: attributes, properties (`checked`, `value`, `disabled`), a stable dispatcher per event, `classList` and `style`. `useTransitionStatus` (`internals/transition.ts`) calls `ApplicationRef.tick()` after the exit animations finish, where upstream's `useAnimationsFinished` calls `flushSync`, so the unmount renders in that frame's animation callbacks. The combobox renders a highlight from a pointer or key event and a selection change in a microtask, before the next event, as React does. `applyProps` writes every attribute again on each pass, where React writes only changed props; diffing them made the upstream Collapsible test "restores the transition duration before the first close after a beforematch open" fail in Chromium (it passes when only `aria-*`, `data-*` and `id` are diffed; the other writes skipped were the trigger's `type` and `tabindex`, cause not found), so it is left as is.

### DOM parity: where it holds and where it does not

Checked in the parity compare page (fifth column): the Switch, Field, Form and Fieldset scenarios give the same DOM as upstream, before and after the scripted interaction.

- Holds: one element per part, the same attributes (`aria-*`, `data-*`, `role`, `id`, `tabindex`), the same hidden `input`, no wrapper tags.
- The attribute that matched the directive (`hamurSwitchRoot`) and attributes written in the template under an input's name (`disabled`, `readOnly`, `match`) are removed from the element by the directive, because upstream does not render them. The part writes the ones upstream renders (a `disabled` fieldset) from the input.
- `Switch.Root` renders a sibling hidden `input` (and, when `uncheckedValue` is set, a second hidden input). A directive cannot render siblings, so the renderer's form-control capability (`src/internals/primitiveForm.ts`, BN-440) creates them with `Renderer2` and inserts them after the host; it removes them on destroy. Only the generated parts that hold a form control (the hidden input's part and the `fieldControl` slot) pass `injectFormControl` to `injectPart`, so a component without one, such as Dialog, does not bundle the form layer. Switch's parts are generated (`bun scripts/ui/gen-parts.ts switch --framework angular`, `src/switch/parts/`) over `switchPrimitive`: the same selectors, inputs, outputs, `exportAs` and `state`; a static attribute or an `[attr.x]` binding you write on an attribute the part owns wins over the part's own and `aria-describedby` joins both; `isChecked()` and `isDisabled()` are gone (`state().checked`, `state().disabled`). If the consumer wraps the root in an element that Angular later moves (`@for` reordering), the siblings do not move with it.
- `Field.Error` renders nothing when there is no error. The directive takes its host element out of the DOM and puts it back at the same place, next to a comment it leaves behind (`<!--base-ui-field-error-->`, upstream has none). The element is created even when it is never shown, so its template content is created too.
- Without content, `Field.Error` writes the validation message as text (or a `ul` for several messages), as upstream does. "Without content" means the host has no child nodes when the directive first updates.
- `Field.Validity` is an `ng-template`; it renders no element.
- Attributes written statically in the template are read once, when the directive is created, and override the built-in ones like upstream's remaining props (`role="checkbox"`), and merge for `aria-describedby`. Changing them later is not seen. An attribute binding (`[attr.aria-label]` on a Rating item, `[attr.role]` on a Switch root) is the consumer's too: Angular writes it after the constructors and before the view's effects, so the part's first effect takes the attributes that appeared since (and no part wrote) as the consumer's, and reads their current values on each pass, so a changed binding is kept. While hydrating, both sets of names come from the server's record.

### Popups: Dialog and the shared infrastructure

```html
<ng-container
  hamurDialogRoot
  #dialog="hamurDialogRoot"
  (openChange)="onOpenChange($event.open, $event.details)"
>
  <button hamurDialogTrigger payload="x">Open</button>
  <ng-template hamurDialogPortal [container]="container" className="portal">
    <div hamurDialogBackdrop></div>
    <div hamurDialogViewport>
      <div hamurDialogPopup>
        <h2 hamurDialogTitle>Title</h2>
        <p hamurDialogDescription>{{ dialog.payload() }}</p>
        <button hamurDialogClose>Close</button>
      </div>
    </div>
  </ng-template>
</ng-container>
```

Parts: Root, Trigger, Portal, Backdrop, Viewport, Popup, Title, Description, Close, and `createDialogHandle()` / `DialogHandle` for detached triggers (`<button hamurDialogTrigger [handle]="handle">` next to `<ng-container hamurDialogRoot [handle]="handle">`). `imports: [Dialog]` brings in every part. Root inputs: `open` (controlled when defined at first), `defaultOpen`, `modal`, `disablePointerDismissal`, `actionsRef`, `handle`, `triggerId`, `defaultTriggerId`; outputs `openChange` (`{ open, details }`) and `openChangeComplete` (boolean); `dialog.payload()` is the payload of the trigger that opened it. `Dialog.Trigger`: `disabled`, `nativeButton`, `id`, `payload`, `handle`. `Dialog.Backdrop`: `forceRender`. `Dialog.Popup`: `initialFocus`, `finalFocus`.

Conditional mounting. Upstream parts that render nothing in some states have three Angular forms:

- `Dialog.Root` (and, later, other roots) sits on an `ng-container`: it has no element. Parts find it through the element injector (`inject(DIALOG_ROOT)`), and nested roots through `skipSelf`. `DialogRoot` adds `modal` and `disablePointerDismissal` to `DialogRootBase`; `AlertDialogRoot` extends the base, so it has neither input, as upstream's `AlertDialog.Root.Props` omits both (the alert dialog is always modal and ignores outside presses).
- `Dialog.Portal` is an `ng-template` directive (`<ng-template hamurDialogPortal>` or `<div *hamurDialogPortal>`). While the dialog is mounted (or `keepMounted`) it creates the embedded view, moves the view's root nodes into a `div` that the directive creates, and appends that `div` to `container` (an element, a `{ current }` object, a function, `null` for none; `document.body` by default). The content keeps the injection context of the template, so the parts find their root after the move, and a replaced `container` ref moves the `div`. Because an attribute directive cannot be created lazily, this is the only way for a Popup not to exist while closed (upstream does not create it either).
- `Dialog.Backdrop` (nested, without `forceRender`) and `Dialog.Viewport` (unmounted) use the presence helper (`internals/presence.ts`, the code `Field.Error` used): the host is taken out of the DOM and put back at the same place next to a comment (`<!--base-ui-dialog-backdrop-->`). The element and its template content exist even when it is not shown.

DOM parity: what differs from upstream, in this order of importance.

- The portal `div` is created by the directive: its attributes are inputs (`className`, `styleFn`, `attrs`), not attributes on an element in the template. The portal element is `portal.portal.element` on the exported directive (`#portal="hamurDialogPortal"`).
- The focus guards, the aria-owns owner span of a non-modal dialog and the internal backdrop of a modal one are DOM nodes the code creates (`internals/focusGuard.ts`, `internals/portal.ts`) and inserts next to their host; they are removed on destroy. As upstream, only the portal's guards carry `data-type="outside"` and the focus manager's `data-type="inside"`; the guards of the triggers and of the Navigation Menu viewport and the Toast viewport have none. The inside guards sit around the popup as siblings. The outside guards and the owner sit where the `ng-template` is (as React renders them in place) but, with a `container` that is the same element the trigger is in, React puts them after the portal `div` and marks them `data-base-ui-inert`; ours come before the `div` and are not marked (measured in the parity compare page, open state, non-modal). Vue and Svelte have the same difference. After the scenario closed the dialog, the five columns match.
- The popup element is attached to the store after the host props are written (`id`), once, and cleared on destroy; `hidden` is written from the state like upstream.
- Function children (`Root` with `({ payload }) => ...`) become `dialog.payload()` on the exported instance.
- Not reachable: `render` (same reasons as above), and the doubled event bubbling through the component tree that React gives a portal (Svelte has `usePopupBubbling` for a closed shadow root; Angular listeners are native, and the shadow-root tests that run pass without it).

Infrastructure (`src/internals`, ported from the Svelte internals onto signals; framework-free logic is in `@hamur/ui-dom/popups/*`):

- `effects.ts`: `useEffectOn(deps, run)` (a React-style effect: compares the values, cleanup before the next run and on destroy), `watchPre(source, onChange, { immediate })`, `onCleanup`, `scopedEffect`, `createScope(injector)` (a lifetime inside a directive, for what Svelte renders as a conditional component: the Dialog interactions exist only while it is open or mounted). Effects run in creation order, so a part creates `useHostProps` first (the DOM that the next effects read) and attaches its element last.
- `insidePressScope.ts`: `INSIDE_PRESS_SCOPE` (a root's link to the root above it) and `usePortalBubbling`, which hands the presses inside a portal to the popups of the roots above it. `positionerProps.ts`: the positioner prop types (`AnchorPositioningProps`, `AnchorProp`).
- `tree.ts` (`FLOATING_TREE`, `FLOATING_NODE`, `useFloatingNodeId`: ids and the tree are read when they change), `composite.ts` (`CompositeList` directive, `createCompositeList`, `useCompositeListItem`), `interactions.ts` (list navigation, typeahead, focus, hover) (the hover parts take the store's `HoverIntent` with its own `flushSync`: the first part to ask creates it for the store's lifetime, and a function of a popup's would keep that popup, BN-271), `portal.ts` (`useFloatingPortal`, `PORTAL_CONTEXT`), `focusManager.ts` + `focusGuard.ts`, `animations.ts`, `direction.ts`, `presence.ts`.
- Inputs are not bound while a directive is constructed (all directives of a static template are constructed first), so the root keeps defaults in its store from the constructor and applies its inputs in `ngOnInit`, before its children's `ngOnInit`; everything else reads inputs lazily inside effects and computeds.

### Menu

Parts (`import { Menu } from '@hamur/ui-angular/menu'`, `imports: [Menu]`): `hamurMenuRoot` and `hamurMenuSubmenuRoot` (on `ng-container`, no element), `hamurMenuTrigger`, `hamurMenuSubmenuTrigger`, `ng-template[hamurMenuPortal]`, `hamurMenuPositioner`, `hamurMenuPopup`, `hamurMenuArrow`, `hamurMenuBackdrop`, `hamurMenuViewport`, `hamurMenuList`, `hamurMenuGroup`, `hamurMenuGroupLabel`, `hamurMenuItem`, `hamurMenuLinkItem`, `hamurMenuCheckboxItem`, `hamurMenuCheckboxItemIndicator`, `hamurMenuRadioGroup`, `hamurMenuRadioItem`, `hamurMenuRadioItemIndicator`; `createMenuHandle()` for detached triggers. As upstream, only `hamurMenuRoot` takes `handle`, `triggerId` and `defaultTriggerId`, and `hamurMenuPopup` takes `finalFocus` but no `initialFocus` (upstream's internal `MenuPopupPlain` takes it from a filter root only). `hamurMenuSubmenuRoot` keeps a `modal` input that only warns that a nested menu ignores it: upstream's `SubmenuRoot.Props` omits it, but its runtime passes it on and warns, which its tests check (allowlisted in `scripts/ui/docs/allowlist.json`). `hamurContextMenuRoot` takes neither `modal` nor the trigger inputs.

```html
<ng-container hamurMenuRoot (openChange)="onOpenChange($event.open, $event.details)">
  <button hamurMenuTrigger>Open</button>
  <ng-template hamurMenuPortal>
    <div hamurMenuPositioner>
      <div hamurMenuPopup>
        <div hamurMenuItem (click)="save()">Save</div>
        <ng-container hamurMenuSubmenuRoot>
          <div hamurMenuSubmenuTrigger>More</div>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner>
              <div hamurMenuPopup><div hamurMenuItem>Export</div></div>
            </div>
          </ng-template>
        </ng-container>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- Menu and ContextMenu are generated over `menuPrimitive` and `contextMenuPrimitive` (`bun scripts/ui/gen-parts.ts menu --framework angular`, and `context-menu`, which generates only the root and the trigger; the other parts are the Menu ones): `src/menu/parts/`, the hooks in `src/menu/menuParts.ts` (BN-491, `docs/design/log/as-built/491-angular.md`). Hand-written: `hamurMenuSubmenuRoot` (its renderer's `parent` is the enclosing root's runtime), `hamurMenuFilterProvider` (its `options` are the root's `filter` option), `hamurMenuSeparator`. The filter parts (`hamurMenuInput`, `hamurMenuClear`, `hamurMenuEmpty`, `hamurMenuList`) are generated; a Menubar's menus and triggers reach the Menubar through the root's `renderer.parent`. `MenuStore` is a type (`MenuRoot.store`'s type, Decision 101).
- Menubar is `[hamurMenubar]` on a `div`, generated over `menubarPrimitive` (`bun scripts/ui/gen-parts.ts menubar --framework angular`: `src/menubar/parts/`, the hooks and providers in `src/menubar/menubarParts.ts`; BN-492, `docs/design/log/as-built/492-angular.md`). Inputs `modal`, `disabled`, `orientation`, `loopFocus`, `id`, `className`, `styleFn`; `exportAs` `hamurMenubar`; members `state`, `context` and `tree`. It provides `MENUBAR` (the context the menus read, backed by the primitive's), the floating tree and node, and the roving group as the composite list and root its menus' triggers register with. `injectMenubarContext()` reads the context (optional form kept). `node`, `composite` and `compositeContext` are gone (Decision 102).
- Root outputs: `openChange` (`{ open, details }`), `openChangeComplete` (boolean), `itemHighlighted` (`{ item, details }`). `checkedChange` (`{ checked, details }`) on `hamurMenuCheckboxItem`, `valueChange` (`{ value, details }`) on `hamurMenuRadioGroup`. Inputs keep the upstream names (`open`, `defaultOpen`, `disabled`, `modal`, `loopFocus`, `highlightItemOnHover`, `orientation`, `closeParentOnEsc`, `handle`, `triggerId`, `actionsRef`; positioner: `side`, `sideOffset`, `align`, ...). `#menu="hamurMenuRoot"` exposes `store` and `payload()`.
- `Menu.Portal` is an `ng-template` directive for the reasons in the Popups section: the content must not be created while the menu is unmounted. The directive creates the portal `div` itself, so `className`, `styleFn` and an `attrs` record stand in for the attributes upstream puts on it.
- Parts that render nothing in some states use a comment anchor, as `Field.Error` does: the indicators (`<!--base-ui-checkbox-indicator-->` / `<!--base-ui-radio-indicator-->`) when unchecked and not `keepMounted`.
- The positioner inserts the internal backdrop (`role="presentation" data-base-ui-inert`) as its previous sibling, the popup inserts the focus guards around itself, the trigger inserts its own two guards while its menu is open. They are DOM nodes the directives create (no template element for them), as upstream's order puts them.
- `hamurMenuViewport` (and the Popover, Tooltip and PreviewCard viewports) wraps the content the template wrote in `div[data-current=""]` before the popup is first measured, so the measured size is the one upstream gets, and moves later direct children into it (a `MutationObserver`). When the trigger changes, upstream renders the content again in a new container; here the same nodes move to a new `div[data-current]` (the template instances stay alive), and the previous content is a clone in `div[data-previous]` as upstream.
- Not ported: the popup-level forwarding of capture handlers that lets a press inside a portaled popup inside a closed shadow root count as inside (Svelte needs it for its delegated events; native listeners do not), `Menu.Root` children as a function (use `#menu="hamurMenuRoot"`).
- On macOS, VoiceOver detection removes `aria-expanded` from a keyboard-opened submenu trigger (upstream behavior, also in Chromium).
- Per-element records of the parts (`muxes`, `claimed`, `addedNodes`, `placeholders`, `hostAnchors`) are weak tables, and a weak table keeps an entry for each element until a full collection and is never shrunk: a part that writes one for each item must delete the entry when it is destroyed, or every open of a 200-item menu grows the heap (BN-673, `test/menu-weak-tables.test.ts`).

### Server rendering and hydration

The parts render on the server with `@angular/platform-server` (`renderApplication`, or `@angular/ssr`) and hydrate with `provideClientHydration()`; nothing else is needed in the application. `test/ssr.test.ts` renders the basic composition of every part (popups closed and open), hydrates it and checks there is no error or warning (no NG0500-family mismatch), that hydration claimed the nodes, and that the render that hydrates leaves the server's markup; `test/ssr.server.test.ts` renders them in Node without a DOM; `test/ssr.showcase.test.ts` does the first for every example in `apps/ui-examples/app/islands/angular`.

- Markup: the server writes upstream's markup, including what parts add outside their templates (hidden inputs, the comment a part leaves where it takes its host out, the pre-hydration scripts). Angular hydration finds template nodes by walking the DOM, so the server records the path of every added node and taken-out host in the transfer state (`base-ui-hydration`), and the restore runs before Angular walks (`internals/ssr.ts`): when the library's module loads in a page that holds the transfer state (a part that takes out its own host and comes first in a template, like `Presence`, is looked for by Angular before the part exists), else when the first part is created while hydrating. It also records each part's template attributes and the props the part wrote (`base-ui-parts`): a hydrated part reads its consumer attributes from the template, not from what the server wrote, and removes a server prop it does not write. An attribute a part reads from an input of that name (`aria-label` on `OTPField.Input`) is named in `useHostProps`' `ownAttributes`: it is removed from the template, but one the server's part wrote stays where it is while hydrating, so it keeps its place before the `jsaction` Angular serializes after it. The render that hydrates is byte for byte the server's markup but for the serialization of a `style` the client writes again (`border: 0` on the server, `0px` in a browser).
- Effects: what upstream runs in an effect does not run on the server and runs after the render that hydrates (`useEffectOn`, label and control id registration, the parent checkbox's `aria-controls`, the Tabs indicator and Slider inset measurements). Portals and the trigger focus guards mount after hydration, as upstream's portals mount in an effect, so an open popup is in the server HTML as upstream has it: not at all.
- Formatting: Progress, Meter and Slider values format with `en-US` until hydrated unless `locale` is set (`injectFormatLocale`, upstream's `useFormatLocale`).
- Pre-hydration scripts: `Tabs.Indicator` with `renderBeforeHydration` and the last `Slider.Thumb` with `thumbAlignment="edge"` render upstream's inline script on the server (with the `CSPProvider` nonce). The client takes it out before Angular walks the DOM; the last `Slider.Thumb` puts the same (already run) node back after its input, so the render that hydrates keeps it as upstream's does, and it is removed once that render is done (`takeServerScript`). The Tabs indicator's script sits between template nodes of the list, so it is not put back: the render that hydrates has none.
- Ids: a counter per application, `base-ui-angular-N` (`base-ui-angular-<APP_ID>-N` with an `APP_ID` other than `ng`), so the server and the client give the same ids. Outside an injection context the id is `base-ui-angular-xN`.
- Detached triggers: a root with a `handle` attaches to it once mounted (`useHandleAttachment`): not on the server, and after the render that hydrates on the client. The trigger reads the handle's closed `serverStore` until then (`useHandleStore`), so it renders closed on the server and opens after hydration, as upstream's does.
- Differences: React 17's `useId` fallback has no counterpart.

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

`@hamur/ui-angular/primitive` renders it: a root directive carries
`providers: [providePrimitive(primitive)]` and `injectPart(primitive, null, this)`; the parts below
it, the base component's directives among them, read its instance. A directive written by hand
calls `injectPart(primitive, slot, this)` and writes the slot's attributes in its `host` bindings,
and a directive that extends a built-in one adds the behavior's attributes there.

```ts
import { Directive } from '@angular/core'
import { PopoverTrigger } from '@hamur/ui-angular'
import { injectPart, providePrimitive } from '@hamur/ui-angular/primitive'

@Directive({ selector: '[trackedPopoverRoot]', providers: [providePrimitive(trackedPopover)] })
export class TrackedPopoverRoot {
  protected readonly part = injectPart(trackedPopover, null, this)
}

@Directive({
  selector: '[trackedPopoverTrigger]',
  host: { '[attr.data-tracked]': "part.attr('data-tracked')" },
})
export class TrackedPopoverTrigger extends PopoverTrigger {}

@Directive({
  selector: '[trackedPopoverCount]',
  host: {
    '[attr.data-slot]': "part.attr('data-slot')",
    '[attr.data-count]': "part.attr('data-count')",
  },
})
export class TrackedPopoverCount {
  protected readonly part = injectPart(trackedPopover, 'count', this)
}
```

```html
<ng-container trackedPopoverRoot>
  <button trackedPopoverTrigger>Open</button>
  <span trackedPopoverCount></span>
  <ng-template hamurPopoverPortal>
    <div hamurPopoverPositioner><div hamurPopoverPopup>Content</div></div>
  </ng-template>
</ng-container>
```

The packaged build ships the subpath as its own entry point, `@hamur/ui-angular/primitive`.

## Beyond upstream

`unstable-carousel-controls` is not an upstream module: it re-exports `carouselControls` from
`@hamur/ui-dom/carousel-controls`, the Embla plugin the styled layer's Carousel item uses
(`packages/ui`, BN-326), as `@hamur/ui-react/unstable-carousel-controls` does.

`unstable_useHasFieldRoot()` (`field`, in an injection context) is not upstream either: it says
whether a `Field.Root` is above, as in the other adapters. A host directive cannot be left out
when there is none, so `field` also exports `unstable_provideOptionalFieldRoot`: providers for a
directive that hosts a Field part, which give the part an idle field and a labelable scope of its
own outside a Field (it throws there otherwise, and describes no control). The styled layer's
`FieldDescription` lists them.

`unstable-ref` is React's `ref` prop for an element of a template, which a template variable
(`#el`) does not give a library that needs the element once it is rendered: `Ref`
(`[hamurRef]`, `exportAs: 'hamurRef'`) takes a callback ref or a `{ current }` object.

```html
<div [hamurRef]="carouselRef"></div>
```

- The ref is attached after the first render that has the element (`afterRenderEffect`), in the
  document with its content, and only in the browser: a server render never calls it.
- A callback may return a cleanup (React 19's rule); detaching runs it, or calls the callback with
  `null` when it returned none, or sets `current` back to `null`. The element's destruction
  detaches the ref, and so does binding another ref, before the new one is attached.
- The callback runs untracked, so a signal it reads does not attach it again.
- The styled Carousel (`packages/ui`, BN-326) gives Embla its viewport with it: its markup holds no
  lifecycle hook of its own.

### Calendar and RangeCalendar

Not in upstream: `docs/design/log/calendar.md` and `tests/ui/src/calendar` are the
spec. The parts are generated (`bun scripts/ui/gen-parts.ts calendar --framework angular`,
`src/calendar/parts/`) over `calendarPrimitive`, which `rangeCalendarPrimitive`,
`monthCalendarPrimitive`, `monthRangeCalendarPrimitive`, `yearCalendarPrimitive` and
`yearRangeCalendarPrimitive` share through dom's `defineCalendar`: one set of directives for the six
calendars, each also selected by its namespace's attribute (`hamurRangeCalendarCell`, ...). `Calendar`
and `RangeCalendar` are arrays of those parts after their root (`hamurCalendarRoot` with `multiple`,
`hamurRangeCalendarRoot`). The hooks are `src/calendar/calendarParts.ts`: the Root is its Field's
control (`CalendarFieldLink`, written in an effect and synced after each render, as the segment
fields'), it hands the parts its instance through the `CALENDAR_ROOT` token and its `model`
(`calendarModel`), and it renders the hidden inputs, the range's end input, one hidden input per
date for `multiple` and the `role="status"` region as its next siblings, in React's order, each as
the primitive's slot (`hiddenInput`, `endInput`, `entry`, `status`) bound with its evaluation. A
controlled `value`, `view`, `visibleMonth` and `visibleYear` show the change a handler made until
the next pass (`injectOptimistic`). The outputs are `valueChange`, `visibleMonthChange` and
`viewChange` (`{ value, details }`, `details.cancel()`) and `highlightChange` (the date or `null`).
A Cell binds in the render's early phase, so its `focus` listener hears the focus the Root moves
into a page that has just rendered (a keyboard move across a page edge).

The grid's content is a function of the month, which a template reads in either of two ways:

```html
<table hamurCalendarGrid #grid="hamurCalendarGrid">
  <tbody hamurCalendarGridBody>
    @for (week of grid.weeks(); track $index) {
    <tr hamurCalendarGridRow>
      @for (day of week; track day.date) {
      <td hamurCalendarCell [date]="day.date"><span hamurCalendarDay></span></td>
      }
    </tr>
    }
  </tbody>
</table>
```

or `<ng-template hamurCalendarGridContent let-grid let-weeks="weeks">` inside the grid (context:
`$implicit` the grid, `month`, `label`, `weeks`, `weekdays`). The `children` input takes the
function form for code that renders without a template (the neutral test layer). Heading,
HeaderCell and Day write their default text (month name, short weekday, day number) only when the
template gives them no content. A Day whose date another visible month shows is taken out of the
document with `useHostPresence`, which leaves a comment in its place, as React renders nothing
there. A Heading's `id` is `<root id>-heading-<offset>`, which names the grid of that offset.

### DurationField

Not in upstream. `DurationField` is the array of Root, Input, Segment and Clear over dom's
`durationFieldPrimitive`: the Root is generated (`bun scripts/ui/gen-parts.ts duration-field
--framework angular`) and the other parts are DateField's, selected by `hamurDurationFieldInput`,
`hamurDurationFieldSegment` and `hamurDurationFieldClear`. The value is an ISO 8601 duration string,
the hidden input is `type="text"` and there is no `incompleteChange`.

### DateField, TimeField, DateTimeField, MonthField and YearField

Not in upstream: `docs/design/log/date-field-research.md` (section 7) and
`tests/ui/src/{date-field,time-field,date-time-field,month-field,year-field}` are the
spec. The five Roots are generated (`bun scripts/ui/gen-parts.ts <id> --framework angular`,
`src/<id>/parts/`) over the shared segment primitive of `packages/ui-dom/src/segment-field.ts`
(`dateFieldPrimitive`, `timeFieldPrimitive`, `dateTimeFieldPrimitive`, `monthFieldPrimitive` and
`yearFieldPrimitive`); the Input, Segment and Clear are one set, generated with DateField's
(`src/date-field/parts/`) and selected by each field's own attributes (`hamurTimeFieldInput`,
`hamurMonthFieldSegment`, ...). `DateField`, `TimeField`, `DateTimeField`, `MonthField` and
`YearField` are arrays of the same parts after their root (`hamurDateFieldRoot`,
`hamurTimeFieldRoot`, `hamurDateTimeFieldRoot`, `hamurMonthFieldRoot`, `hamurYearFieldRoot`). The
Root's hook (`src/date-field/segmentFieldParts.ts`) is the Root's side of its Field
(`SegmentFieldLink`) and renders the value text and the hidden native input (`type="date"`,
`time`, `datetime-local`, `month` or `number`) as the Root's next siblings, in React's order; the
segment inputs carry no `name`. The outputs are `valueChange` (`{ value, details }`,
`details.cancel()`) and `incompleteChange` (`{ value: parts, details }`). The controller listens to
each segment input's native events itself.

The five Roots extend `SegmentFieldRootBase`, the abstract class generated with DateField's parts
that declares their shared inputs, `incompleteChange` and the host bindings once. The pickers'
Control and range inputs extend `DateFieldRootBase` (`src/date-field/DateFieldRoot.ts`), a Root of
the kind's primitive whose options are the picker's. dom writes the hidden input's value before the
Field validates on blur (`DateFieldController.syncHidden()`), so the Roots add no listener for it.
`[aria-labelledby]` is an input (as AngleSlider's) so that the Root's name is read from the
template once; the Field's label or the Fieldset's legend names the segments, the author's
`aria-labelledby` the group as it is.

An empty `hamurDateFieldInput` renders every segment (an `input` per editable segment, a `span`
per literal). Its content is otherwise a function of the segments, which a template reads from
the directive or from `<ng-template hamurDateFieldInputContent let-segments>`:

```html
<div hamurDateFieldInput #input="hamurDateFieldInput">
  @for (segment of input.segments(); track segment.index) { @if (segment.editable) {
  <input hamurDateFieldSegment [segment]="segment" />
  } @else {
  <span hamurDateFieldSegment [segment]="segment"></span>
  } }
</div>
```

Upstream's Segment picks its element from the segment; a directive cannot, so the template writes
an `input` for an editable segment and a `span` for a literal. A Segment reads the current segment
of the model by `segment.index`. The `children` input of the Input takes the function form for
code that renders without a template (the neutral test layer).

### Popover

Popover's parts are generated (`bun scripts/ui/gen-parts.ts popover --framework angular`,
`src/popover/parts/`) over `popoverPrimitive`, with the popup capability of the renderer
(`src/internals/primitive-popup.ts`); selectors, inputs, outputs, `exportAs` and the DOM are as
before. DatePicker, the month and year pickers, WeekPicker, Cascader, ColorPicker and TreeSelect
extend the generated Popover parts (`src/popover/parts/`), and their Roots extend
`PickerPopoverRoot` (`src/internals/pickerPopover.ts`), the popup layer's Root part without an
element; `src/internals/popoverBase*.ts` is gone. A directive that extends a popup part gives it
hooks (slot props, `defaults`, `added` attributes and handlers) from a `partHooks()` method that
`injectPopupPart` calls while the part is constructed. `style` is merged
entry by entry, so `style="..."` on a part stays. `PopoverStore` is now a type (the runtime's
store), and `Popup` has no `id` input (write the attribute).

### Tooltip, PreviewCard, Dialog and AlertDialog

Their parts are generated (`bun scripts/ui/gen-parts.ts tooltip|preview-card|dialog|alert-dialog
--framework angular`, `src/<id>/parts/`) over `tooltipPrimitive`, `previewCardPrimitive`,
`dialogPrimitive` and `alertDialogPrimitive`, with the popup capability of the renderer; selectors,
inputs, outputs, `exportAs` and the DOM are as before. `TooltipStore`, `PreviewCardStore` and
`DialogStore` are types now (the runtime's store); `TooltipProvider` is generated too
(`src/tooltip/provider/`, over `tooltipProviderPrimitive`, with its delays and defaults from
`src/tooltip/tooltipParts.ts`). AlertDialog's Root is generated; its
Trigger, Portal, Backdrop, Viewport, Popup, Title, Description and Close are Dialog's directives,
selected by `hamurAlertDialog*` as well (`AlertDialogPopup` is `DialogPopup`). A popup viewport's
`data-current` container is `@hamur/ui-dom/popups/viewportHost`.

### Drawer and FloatingPanel on the Dialog family

Drawer is generated (`bun scripts/ui/gen-parts.ts drawer|drawer-provider --framework angular`:
`src/drawer/parts/`, `src/drawer/provider/`) over `drawerPrimitive` and `drawerProviderPrimitive`.
Selectors, inputs, outputs (`snapPointChange` is still `{ snapPoint, details }`), `exportAs` and
the DOM are as before; `DrawerProvider`, `DrawerIndent` and `DrawerIndentBackground` keep their
names. `src/drawer/drawerParts.ts` gives the Root the nearest provider's instance and an Indent
outside a provider a detached one (always inactive); `DrawerVirtualKeyboardProvider` calls
`drawerVirtualKeyboard(instance).connect()` once the root is initialized. Drawer, Dialog and
FloatingPanel share the `dialog` family, so each counts toward the other's
`data-nested-dialog-open`. FloatingPanel is generated over `floatingPanelPrimitive` (see its
section). `src/internals/dialogBase*.ts` and the old `src/drawer` directives are deleted.

### DatePicker and DateRangePicker

Not in upstream: `docs/design/log/date-picker-research.md` (sections 6 and 10) and
`tests/ui/src/{date-picker,date-range-picker}` are the spec. The six pickers share
one set of parts. Their Roots (`ng-container`), the Preset, and a range's Control, Separator and
Clear are generated (`bun scripts/ui/gen-parts.ts date-picker|date-range-picker|month-picker|month-range-picker|year-picker|year-range-picker
--framework angular`, `src/<id>/parts/`) over the picker primitives of dom
(`datePickerPrimitive` and the five others, BN-500 to BN-503,
`docs/design/log/as-built/501-angular.md`); the hooks are `src/date-picker/pickerParts.ts`. A Root
extends `PickerRootBase` (`PopoverRootBase`, the Popover root without `handle`, `triggerId` and
`defaultTriggerId`, with the primitive's `openChange` run first: a disabled or read-only picker
opens nothing and calls no handler) and passes the Popover's open state and store to the instance;
the value, the page and view, `today` (read from the clock after the inputs are bound) and the
two inputs of a range are the primitive's. `hamurDatePickerControl` and
`hamurDateRangePickerInput` are DateField roots (`DateFieldRootBase`) that take the options of dom's
`getPickerFieldProps` and `hamurDatePickerCalendar` is a Calendar root (the primitive of the
picker's unit and kind, through `injectCalendarRoot`) that takes `getPickerCalendarProps`; the
Input, Segment and Clear inside them are the shared parts. Trigger, Positioner, Popup, Portal and
Close extend the Popover parts through small hooks (`isDisabled`, `extraProps`, `anchorSetting`,
`initialFocusSetting`, `finalFocusSetting`) over `getPickerTriggerProps` and
`getPickerPopupProps`. The calendar and the range inputs get a muted Field context: the Control
(single) or `hamurDateRangePickerControl` (range, the primitive's `control` slot, which also
inserts the input the Field validates next to itself) is the only Field control. The outputs are
`valueChange` and `visibleMonthChange` (`{ value, details }`), `incompleteChange`, `openChange`
(`{ open, details }`) and `openChangeComplete`.

```html
<ng-container hamurDatePickerRoot name="birthday">
  <div hamurDatePickerControl aria-label="Birthday">
    <div hamurDatePickerInput></div>
    <button hamurDatePickerClear></button>
    <button hamurDatePickerTrigger></button>
  </div>
  <ng-template hamurDatePickerPortal>
    <div hamurDatePickerPositioner>
      <div hamurDatePickerPopup>
        <div hamurDatePickerCalendar><!-- the Calendar parts --></div>
      </div>
    </div>
  </ng-template>
</ng-container>
```

Upstream's `DateRangePicker.Input` renders the field's root and a `DateField.Input` inside it. A
directive cannot create that inner element, so the template writes it:
`<div hamurDateRangePickerInput type="start"><div hamurDateFieldInput></div></div>`. The parts
that extend another component's part inherit its inputs, also the ones upstream's wrapper omits
or overrides: the Control's DateField inputs are ignored (the picker's win, as React passes them
after the spread; the Calendar extends only the options the six calendar Roots share), and the
Trigger keeps `handle`, `payload`
and `openOnHover`, which a picker does not use. A picker hydrates as the first Base UI part of a page: the restore of the server DOM runs when the
library loads (`test/ssr.test.ts`, `hydrates $name as the first part of the page`).

### Month and year calendars, fields and pickers

Not in upstream: `docs/design/log/month-year-picker.md` and the `tests/ui/src`
suites `month-calendar`, `month-range-calendar`, `year-calendar`, `year-range-calendar`,
`calendar-views`, `month-field`, `year-field`, `month-picker`, `month-range-picker`, `year-picker`,
`year-range-picker` and `date-picker-views` are the spec. The calendar roots
(`hamurMonthCalendarRoot` with `multiple`, `hamurMonthRangeCalendarRoot`, `hamurYearCalendarRoot`
with `multiple`, `hamurYearRangeCalendarRoot`) are generated over their primitives and extend the
same `CalendarRootBase` (the options the six share) as Calendar's;
every Calendar part that is not day-only also takes the four namespaces' selectors
(`hamurMonthCalendarCell`, `hamurYearRangeCalendarHeading`, …). The outputs add
`visibleYearChange` and `viewChange` (`{ value, details }`). Calendar and RangeCalendar gain the
`view`, `defaultView`, `views`, `columns` and `yearsPerPage` inputs, the `viewChange` output and
the ViewTrigger, MonthGrid, YearGrid, Month and Year parts. A grid outside its view is taken out
of the document with `useHostPresence`, which leaves a comment in its place (the day grid only
once it is first hidden, so a day calendar's markup is unchanged). Each grid's content is a
function of its data, read from the directive or from an `ng-template`:

```html
<table hamurMonthCalendarMonthGrid #grid="hamurCalendarMonthGrid">
  <tbody hamurMonthCalendarGridBody>
    @for (row of grid.rows(); track $index) {
    <tr hamurMonthCalendarGridRow>
      @for (entry of row; track entry.month) {
      <td hamurMonthCalendarCell [month]="entry.month">
        <button hamurMonthCalendarMonth></button>
      </td>
      }
    </tr>
    }
  </tbody>
</table>
```

or `<ng-template hamurCalendarMonthGridContent let-grid>` (context: `$implicit`, `year`, `label`,
`rows`) and `<ng-template hamurCalendarYearGridContent let-grid>` (`$implicit`, `first`, `last`,
`label`, `rows`). `getCalendarMonthOptions` and `getCalendarYearOptions` are exported from the
entry; Angular has no namespace object to hang them on.

`hamurMonthFieldRoot` and `hamurYearFieldRoot` are generated over `monthFieldPrimitive` and
`yearFieldPrimitive`; the parts are DateField's, each also selected by `hamurMonthField*` and
`hamurYearField*`. `hamurMonthPickerRoot`,
`hamurMonthRangePickerRoot`, `hamurYearPickerRoot` and `hamurYearRangePickerRoot` are generated over
their picker primitives, each declaring its unit's inputs and outputs; the parts are DatePicker's and DateRangePicker's, each also selected by
`hamurMonthPicker*` and `hamurYearPicker*` (and `hamurMonthRangePicker*` and `hamurYearRangePicker*`
for the Control, Input, Separator and Clear of a range). DatePicker and DateRangePicker gain the
`view`, `defaultView`, `views`, `columns` and `yearsPerPage` inputs and the `viewChange` output.

- A month or year root that is given `value` without a `(valueChange)` listener and is not
  `readOnly` warns, as upstream does without `onValueChange`.
- The fields' hidden input, the Field's value and the range picker's validated input follow a
  typed change before change detection runs, so a blur in the same task as the keystroke
  validates the new value. This holds for every DateField root, DateField, TimeField and
  DateTimeField included.

### Pagination

Not in upstream: `docs/design/log/pagination.md` and `tests/ui/src/pagination` are
the spec. `Pagination` is the array of the eleven parts, generated over dom's `paginationPrimitive`
(`bun scripts/ui/gen-parts.ts pagination --framework angular`: `src/pagination/parts/`; the hooks are
`paginationParts.ts`, the Collection `collection.ts`; BN-529,
`docs/design/log/as-built/529-angular.md`). The root (`hamurPaginationRoot`, on a `nav`) emits
`valueChange` (`{ value, details }`) and `pageSizeChange` (`{ pageSize, details }`); its `model`
signal is the page range every part reads. The range is a template:

```html
<nav hamurPaginationRoot [totalPages]="10" [value]="page" (valueChange)="page = $event.value">
  <button hamurPaginationPrevious></button>
  <ng-template hamurPaginationCollection let-entry>
    @if (entry.type === 'page') {
    <button hamurPaginationItem [value]="entry.value">{{ entry.value }}</button>
    } @else {
    <span hamurPaginationEllipsis></span>
    }
  </ng-template>
  <button hamurPaginationNext></button>
</nav>
```

The React mirror renders an `a` or a `button` itself; a directive cannot pick its element, so
with `getPageHref` the template
applies Item, First, Previous, Next and Last to an `a`, otherwise to a `button`. `Last` leaves the
document while the number of pages is unknown. `Value`, `Ellipsis` (`…`) and `PageSize` (one
`option` per size) write their default content only when the template gives the host none;
`Value` has `values()` and a `children` function input. The controls take the roving focus of the
primitive only with `focusMode="roving"`. The Root's `composite` and `context` and the controls'
`control` members are gone (decision 117).

### Rating and RatingDisplay

Not in upstream: `docs/design/log/rating.md` and `tests/ui/src/rating` (and
`src/rating-display`) are the spec. `Rating` is the array of the four parts, `RatingDisplay` of
the two, generated from dom's `ratingPrimitive` and `ratingDisplayPrimitive`
(`scripts/ui/gen-parts.ts`). The root (`hamurRatingRoot`, on a `div`) emits `valueChange` and
`previewValueChange` (`{ value, details }`). The hidden `input` that submits the value is inserted
after the root, as Select's. Field and Form
integration is RadioGroup's: label, description, the Field name, validation, dirty, filled,
touched and focused.

```html
<div
  hamurRatingRoot
  aria-label="Rating"
  name="rating"
  [step]="0.5"
  (valueChange)="value = $event.value"
>
  @for (star of [1, 2, 3, 4, 5]; track star) {
  <span hamurRatingItem [value]="star">★</span>
  }
  <button hamurRatingClear></button>
  <span hamurRatingValue></span>
</div>
<div hamurRatingDisplayRoot [value]="4.3">
  @for (star of [1, 2, 3, 4, 5]; track star) {
  <span hamurRatingDisplayItem [index]="star">★</span>
  }
</div>
```

`Value` writes "3 out of 5" only when the template gives the host no content, and takes a
`children` function input of the value and the preview. `Clear` keeps `labels.clear` as its
name unless it has `aria-label`, `aria-labelledby` or content that is text alone (an icon element
keeps the label).

### FileUpload

Not in upstream: `docs/design/log/file-upload.md` and `tests/ui/src/file-upload`
are the spec. `FileUpload` is the array of the eleven parts, generated over `fileUploadPrimitive`
(`bun scripts/ui/gen-parts.ts file-upload --framework angular`; the hooks are
`src/file-upload/fileUploadParts.ts`, the event types `src/file-upload/types.ts`). The root
(`hamurFileUploadRoot`, on a `div`) takes the primitive's options as inputs and emits `valueChange`
(`{ value, details }`, with `details.added` and `details.removed`) and `fileReject`
(`{ rejections, details }`). The visually hidden `input type="file"` and the `role="status"` region
are the primitive's `input` and `status` slots, appended inside the root after its content.
Field and Form integration (`FileUploadFieldLink`, written in an effect and synced after each
render): label (on the input, so a label click opens the picker), description, the Field name,
validation, dirty, filled, touched and focused.

```html
<div
  hamurFileUploadRoot
  name="attachments"
  multiple
  accept="image/*,.pdf"
  (valueChange)="files = $event.value"
>
  <div hamurFileUploadDropzone>Drag files here</div>
  <ul hamurFileUploadList #list="hamurFileUploadList">
    @for (file of list.files(); track file) {
    <li hamurFileUploadItem [file]="file">
      <img hamurFileUploadItemPreview />
      <span hamurFileUploadItemName></span>
      <span hamurFileUploadItemSize></span>
      <button hamurFileUploadItemRemove></button>
    </li>
    }
  </ul>
  <ul hamurFileUploadList rejected #rejected="hamurFileUploadList">
    @for (file of rejected.files(); track file) {
    <li hamurFileUploadItem [file]="file">
      <span hamurFileUploadItemName></span>
      <span hamurFileUploadItemError></span>
      <button hamurFileUploadItemRemove></button>
    </li>
    }
  </ul>
  <button hamurFileUploadClear></button>
</div>
```

The List's function children are an `@for` over `files()` of the exported directive (the list of
`getFileUploadListFiles`: the value, or with `rejected` the rejections' files). `ItemName`,
`ItemSize` and `ItemError` write their text only when the template gives the host no content;
`ItemSize` and `ItemError` take a `children` function input (of the formatted size and the bytes,
and of the errors). `ItemPreview` and `ItemError` leave the document, with a comment
(`<!--FileUploadItemPreview-->`, `<!--FileUploadItemError-->`), while upstream's would render
nothing. `ItemRemove` and `Clear` keep their built-in names unless they have `aria-label`,
`aria-labelledby` or text content (a `MutationObserver` follows it).

- **Keys.** The Dropzone, Trigger, List's Items and the parts inside an Item each have a key of
  their own (the id counter without its `base-ui-` prefix, so ids are `base-ui-angular-<n>` as
  before). A Dropzone provides its key to the Triggers inside it (`zone`), an Item provides its
  `FileUploadPartItem` (`key`, `file`, `rejected`, from the List's `rejected`) to the parts inside it
  as a computed that is equal while the three are.
- **ItemPreview.** The primitive gives it no element until it has a URL, so the part asks for it:
  `api.attachPreview(item)` runs in an `afterRenderEffect` `read` phase (after the Item bound) and
  its cleanup revokes the URL.
- **Controlled files.** `injectOptimistic` for `value`, as Editable's. `validate` is an input (a
  function) and is put in the options by the Root's hook, as `maxFiles`, `maxSize` and `minSize` are
  numbers read from attributes.
- **Locks.** The Dropzone (while it is a button), Trigger, ItemRemove and Clear keep a
  `useDisabledGuard` of their own that stops a consumer's `(click)` and key listeners while the
  files cannot change (disabled, or read-only), as before.
- **Names.** ItemRemove and Clear take `aria-label` and `aria-labelledby` as inputs or as
  attributes, and their text (a `MutationObserver`); the primitive names them "Remove {name}" and
  "Remove all files" only while none of the three is there.

### ColorPicker, ColorSwatch and ColorSwatchPicker

Not in upstream: `docs/design/log/color-picker.md` and `tests/ui/src/color-picker`
(and `src/color-swatch`, `src/color-swatch-picker`) are the spec. `ColorPicker` is the array of
its seventeen parts, `ColorSwatch` and `ColorSwatchPicker` of theirs. The root
(`hamurColorPickerRoot`, on a `div`) is a Popover root (`PopoverRootBase`) whose color is dom's
`colorPickerPrimitive`: it emits `valueChange` and `valueCommitted` (`{ value, details }`) besides
Popover's `openChange` and `openChangeComplete`, and cancels an open while it is disabled. Inline,
the parts go straight inside the root; with a `hamurColorPickerTrigger`, inside the Popover-shaped
`Portal`, `Positioner` and `Popup`. The hidden `input` that submits the color in the root's
`format` is inserted after the root. The root is its Field's control (`ColorPickerFieldLink`, as
ColorSwatchPicker's).

```html
<div hamurColorPickerRoot aria-label="Background" name="color" [defaultValue]="'#6699cc'">
  <button hamurColorPickerTrigger><div hamurColorPickerSwatch></div></button>
  <ng-template hamurColorPickerPortal>
    <div hamurColorPickerPositioner>
      <div hamurColorPickerPopup>
        <div hamurColorPickerArea><div hamurColorPickerAreaThumb></div></div>
        <div hamurColorPickerChannelSlider channel="hue">
          <div hamurColorPickerChannelSliderThumb></div>
        </div>
        <input hamurColorPickerInput />
        <input hamurColorPickerChannelInput channel="red" />
        <div hamurColorSwatchPickerRoot aria-label="Presets">
          <span hamurColorSwatchPickerItem value="#ff0000"></span>
        </div>
        <button hamurColorPickerEyeDropper>Pick from screen</button>
        <button hamurColorPickerClose>Done</button>
      </div>
    </div>
  </ng-template>
</div>
<div hamurColorSwatchRoot color="#ff000080"></div>
```

- The Root, `Value` and `EyeDropper` are generated over `colorPickerPrimitive`, and `Area`,
  `ChannelSlider`, `Wheel` and `Input` over `colorPickerAreaPrimitive`,
  `colorPickerChannelSliderPrimitive`, `colorPickerWheelPrimitive` and `colorPickerInputPrimitive`,
  each linked to the root's instance by its `root` option (`bun scripts/ui/gen-parts.ts color-picker
  [-area|-channel-slider|-wheel|-input] --framework angular`: `src/color-picker/parts/`, `area/`,
  `channel-slider/`, `wheel/` and `input/`; the hooks are `colorPickerParts.ts`; BN-511,
  `docs/design/log/as-built/511-angular.md`). The Trigger, the Portal, the Positioner, the Popup
  and the Close extend Popover's parts (`ColorPickerPopupParts.ts`), `ChannelInput` is a NumberField
  (`ColorPickerChannelInput.ts`), and `ColorPickerSwatch` extends the generated `ColorSwatchRoot`.
- The thumbs (`AreaThumb`, `ChannelSliderThumb`, `WheelThumb`) append their visually hidden
  range inputs after the template's content; the primitive evaluates each as a slot of its own
  and its handlers run on the input as declared.
- `ChannelInput` is a NumberField on the same `input`: a host directive extends
  `NumberFieldRoot`, with the channel's value, range, step and format from the picker, and no
  Field of its own. Its typed text applies on blur, Enter or a step. The element's `data-slot` is
  the Control's (`number-field-input`), as in the other packages, where the root has no element.
- The Trigger, the Popup and `ChannelInput` keep a name given in the template (`aria-label`,
  `aria-labelledby`, or the Trigger's text) and write their generated one otherwise. Like any
  static attribute, a name added after mount is not seen.
- Focus inside the portaled Popup reaches the root's `focusin` and `focusout`, as React's portal
  events bubble, so Field's focused and touched follow it.
- `Value` writes the formatted color only when the template gives the host no content, and takes
  a `children` function input. `Swatch` inside the root shows the picker's color unless given
  `color`; `ColorSwatchPicker` inside the root sets the picker's color and has no hidden input.
- `ColorSwatchPickerItem` is a `span` by default; on a `button` set `nativeButton`.
- `ColorSwatch` and `ColorSwatchPicker` are generated over dom's `colorSwatchPrimitive` and
  `colorSwatchPickerPrimitive` (`bun scripts/ui/gen-parts.ts color-swatch|color-swatch-picker
  --framework angular`: `src/color-swatch/parts/`, `src/color-swatch-picker/parts/`; the hooks are
  `colorSwatchParts.ts` and `colorSwatchPickerParts.ts`; BN-510,
  `docs/design/log/as-built/510-angular.md`). `ColorPickerSwatch` extends the generated
  `ColorSwatchRoot` with its own selector and provider. Inside `ColorPicker.Root` the swatch and
  the picker get the picker's model and actions as options; outside it the picker is its Field's
  control (`ColorSwatchPickerFieldLink`) and its hidden input follows the Root, as Rating's. An
  `aria-label` or `aria-labelledby` written in the template names the swatch or the item in place
  of the generated name.

### Tree and TreeSelect

Not in upstream: `docs/design/log/tree.md` and `tests/ui/src/tree` and
`src/tree-select` are the spec. `Tree` and `TreeSelect` are the arrays of their parts. The Tree
is generated over dom's `treePrimitive` (`bun scripts/ui/gen-parts.ts tree --framework angular`:
`src/tree/parts/`; its Group is `bun scripts/ui/gen-parts.ts tree-group --framework angular`:
`src/tree/group/`, a Collapsible of its own; the hooks are `src/tree/treeParts.ts`; BN-519,
`docs/design/log/as-built/519-angular.md`). `Tree.Root` (`hamurTreeRoot`, on a `div`) emits
`valueChange`, `expandedChange` (`{ value, details }`), `itemMove` (`{ move, details }`),
`loadChildrenError` (`{ item, error }`), `itemHighlighted` and `highlightChange`. Its status region,
the shared input the Field validates and the hidden inputs are inserted after it. `controller` is
the tree's engine, `state()` the Root's state. `TreeSelect` is generated over dom's
`treeSelectPrimitive` (`bun scripts/ui/gen-parts.ts tree-select --framework angular`:
`src/tree-select/parts/`: the Root, Value, Icon, Clear, Input, Tree, Empty and Status; the hooks
are `src/tree-select/treeSelectParts.ts`; BN-520, `docs/design/log/as-built/520-angular.md`).
`TreeSelect.Root` (`hamurTreeSelectRoot`) renders no element: apply it to an `ng-container`. It is
a Popover root (`TreeSelectRootBase` over the pickers' `PickerRootBase`, with `modal` redeclared
for its default `true`) and one `treeSelectPrimitive` instance is the tree too (`embedded`: not a
Field control), so the value is known while the popup is closed. The Trigger, Portal, Positioner
(aligned to the start), Popup, Backdrop and Arrow are Popover's parts under TreeSelect selectors
(`src/tree-select/TreeSelectPopoverParts.ts`), completed by dom's `getTreeSelectTriggerAttrs` and
`getTreeSelectPopupAttrs` and the api's `triggerKeyDown`, `popupKeyDown` and `setTrigger`.
`TreeSelect.Tree` binds the tree's `tree` slot on that instance, so the item parts are one set of
directives under both selectors (`hamurTreeItem` and `hamurTreeSelectItem`, and so on): the Root
provides its instance under the tree's token too.

```html
<div hamurTreeRoot aria-label="Files" name="file" (valueChange)="file = $event.value">
  <div hamurTreeItem value="src">
    <div hamurTreeItemContent>
      <span hamurTreeItemToggle></span>
      <span hamurTreeItemText>src</span>
    </div>
    <div hamurTreeGroup>
      <div hamurTreeItem value="index">
        <div hamurTreeItemContent><span hamurTreeItemText>index.ts</span></div>
      </div>
    </div>
  </div>
</div>
```

An item registers with the controller while it is mounted and every enclosing `Group` is in the
document. Angular takes a destroyed view's nodes out before its destroy hooks run, and a Group's
items are static template content that stays alive while the Group is out of the document, so the
Group tells the items inside it whether it is shown (`TREE_GROUP`): an item of a hidden Group is
not bound, and a Group that leaves hands the focus inside it to its item before its presence
effect takes it out, so the tree's focus moves to that ancestor. A Group re-reads the tree's state
after each change of it (the primitive's link to the tree is not one the Angular tracker follows)
and asks the controller to read its items again once it is in the document. `Group`,
`ItemToggle` (on a leaf without `keepMounted`), `ItemIndicator`, `Empty` and `TreeSelect.Empty`
leave the document with a comment while upstream's render nothing. `TreeSelect.Value`, `Icon` and
`Clear` write their text or name only when the template gives the host no content; `Value` takes a
`children` function input of the value. `TreeSelect.Input` is a text control of the instance
(`injectTextControl`): its text is the primitive's `inputValue` and it binds `input` where upstream
binds `onChange`. `loadChildren`, `getItemChildren`, `itemToStringLabel`, `itemToStringValue`,
`isItemEqualToValue` and `isItemDisabled` are function inputs; `loadChildrenError` emits
`{ item, error }`, `inputValueChange` and `expandedChange` `{ value, details }`.

The members that were not inputs, outputs, `state()`, `controller` or a documented handle are gone
(decisions 161 and 169, `BREAKING.md`): `TreeRoot.tree`, `TreeRoot.virtualizerChannel`,
`TreeRoot.empty`, `TreeItem.node` and the item contexts, `booleanOr` (no longer exported), and the
members of `TreeSelectRoot` that were not inputs or outputs (`tree`, `openState`, `labelId`,
`inputElement`, `treeId`, `triggerElement`, `isDisabled`, `currentInputValue`, `filtering`,
`setOpen`, `setInputValue` and `getValidationProps`) with `injectTreeSelectRootContext`.

### Treegrid

Not in upstream: `docs/design/log/treegrid-research.md` and `tests/ui/src/treegrid` are the spec.
`Treegrid` is the array of its sixteen parts, each applied to the native table element upstream
renders (`table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `span` for the toggle, the
checkboxes and the indicators, `button` for SortTrigger), generated over dom's `treegridPrimitive`
(`bun scripts/ui/gen-parts.ts treegrid --framework angular`: `src/treegrid/parts/`; the hooks are
`src/treegrid/treegridParts.ts`). The root (`hamurTreegridRoot`) emits `valueChange`,
`expandedChange`, `sortChange` (`{ value, details }`), `rowHighlighted` and `loadChildrenError`
(`{ item, error }`); `getItemChildren`, `itemToStringLabel`, `itemToStringValue`,
`isItemEqualToValue`, `isItemDisabled`, `isItemSelectable` and `loadChildren` are function inputs, as
`Row`'s `onAction`. The status region is inserted after the table as its next sibling.

There is no function child: the Root and the Body hold `rows()`, the visible rows in order, which a
template loops over (`@for`) and gives each `Row` as `[row]`.

```html
<table
  hamurTreegridRoot
  #grid="hamurTreegridRoot"
  aria-label="Files"
  [items]="files"
  [getItemChildren]="childrenOf"
>
  <thead hamurTreegridHeader>
    <tr hamurTreegridRow>
      <th hamurTreegridColumnHeader column="name">Name</th>
      <th hamurTreegridColumnHeader>Size</th>
    </tr>
  </thead>
  <tbody hamurTreegridBody>
    @for (row of grid.rows(); track row.value) {
    <tr hamurTreegridRow [row]="row">
      <th hamurTreegridRowHeader><span hamurTreegridRowToggle></span>{{ row.value }}</th>
      <td hamurTreegridCell>1 KB</td>
    </tr>
    }
  </tbody>
</table>
```

- A row registers with the controller when it is bound, so the server markup and the render that
  hydrates have no cell `tabindex`; the tab stop appears once hydrated.
- `RowToggle` (a leaf without `keepMounted`), `CheckboxIndicator` (unchecked, without `keepMounted`)
  and `Empty` (while there are rows) leave the document with a comment where upstream renders
  nothing.

### Carousel

Not in upstream: `docs/design/log/carousel.md` and `tests/ui/src/carousel` are the
spec. `Carousel` is the array of its nine parts, generated over dom's `carouselPrimitive`
(`bun scripts/ui/gen-parts.ts carousel --framework angular`: `src/carousel/parts/`; the hooks are
`carouselParts.ts`; BN-534, `docs/design/log/as-built/534-angular.md`). The root
(`hamurCarouselRoot`, on a `div`) emits `valueChange` and `playingChange`
(`{ value | playing, details }`) and `valueChangeComplete` (the value). `actionsRef` is an input
that receives `{ scrollTo, next, previous, play, stop }`.

```html
<div hamurCarouselRoot aria-label="Featured" [autoplay]="true">
  <button hamurCarouselAutoplayControl></button>
  <button hamurCarouselPrevious></button>
  <button hamurCarouselNext></button>
  <div hamurCarouselViewport>
    <div hamurCarouselSlide>One</div>
    <div hamurCarouselSlide>Two</div>
  </div>
  <div hamurCarouselTabList #tabList="hamurCarouselTabList">
    @for (page of tabList.pages(); track page.index) {
    <button hamurCarouselTab [page]="page.index"></button>
    }
  </div>
  <span hamurCarouselValue></span>
</div>
```

- A Slide's key is a unique string (the id's counter); it registers with the Root once its element
  is bound, so the server and the render that hydrates have no index, name or snap target, as
  React's. The Viewport and the Slides bind after the render that wrote their styles, and the Root
  syncs the controller (alignment, rotation, checks) after every render once it is bound
  (`afterEveryRender`).
- `TabList` exposes `pages()` for the template's loop, and takes upstream's function `children`
  as an input. `Value` writes "N of M" only when the template gives the host no content, and takes
  a `children` function input; `values()` has `{ value, page, pageCount }`.
- `AutoplayControl` leaves the document without `autoplay`, with a comment
  (`<!--CarouselAutoplayControl-->`) where upstream renders nothing. Previous, Next, Tab and
  AutoplayControl keep their built-in names when they have `aria-label`, `aria-labelledby` or
  content in the template.
- With `renderBeforeHydration`, the Viewport's script follows it on the server, and the render
  that hydrates keeps the server's script.
- `mouseDrag` is `undefined` until a `provideDefaultInputs(CarouselRoot, { mouseDrag })` or the
  binding gives it a value.
- The Root's `model`, `controller`, `slideList` and `context` and the TabList's `context` are gone
  (decision 125).

### EmojiPicker

Not in upstream. `EmojiPicker` is the array of its 17 parts, generated over dom's `emojiPickerPrimitive`
(`bun scripts/ui/gen-parts.ts emoji-picker --framework angular`: `src/emoji-picker/parts/`; the hooks
are `src/emoji-picker/emojiPickerParts.ts`). The root (`hamurEmojiPickerRoot`) takes `data`, emits
`emojiSelect` (`{ emoji, details }`), `valueChange`, `searchChange` and `skinToneChange` (`{ value,
details }`), and renders the status region and the hidden input after itself. Angular parts are
attributes of the author's elements, so the grid's content is the template
`<ng-template hamurEmojiPickerListContent let-list>` inside `hamurEmojiPickerList`, with `list.groups`
and `list.count`; the group, label, row and item take the model object they render as `[group]`,
`[row]` and `[cell]`. There is no default rendering of the groups.

### TimePicker and TimeRangePicker

Not in upstream. `hamurTimePickerRoot` and `hamurTimeRangePickerRoot` are generated over dom's
`timePickerPrimitive` and `timeRangePickerPrimitive` (`bun scripts/ui/gen-parts.ts time-picker|time-range-picker
--framework angular`), as the month and year pickers are over the date pickers' parts: the Control,
Input, Segment, Clear, Separator, Trigger, Portal, Positioner, Popup, Preset and Close selectors
take the `hamurTimePicker*` and `hamurTimeRangePicker*` names. `List`, `Columns`, `Column`,
`ColumnLabel` and `Option` are the time picker's own parts (`src/time-picker/timePickerParts.ts`);
the options of a List or a Column are the template `<ng-template hamurTimePickerOptions let-options>`
inside it, with `options` and `empty`, and an Option takes its model as `[option]`. Columns has no
default rendering: write a Column per `type` inside it.

### Sidebar

Not in upstream. `Sidebar` is the array of its 23 parts, generated over dom's `sidebarPrimitive`,
`sidebarGroupPrimitive` and `sidebarMenuItemPrimitive` (`bun scripts/ui/gen-parts.ts
sidebar|sidebar-group|sidebar-menu-item --framework angular`; the hooks are
`src/sidebar/sidebarParts.ts`). `hamurSidebarRoot` emits `openChange` (`{ open, details }`),
`drawerOpenChange`, `widthChange` and `widthCommitted`; `defaultOpen` on the Root, a Group and a
MenuItem stays `undefined` unless bound (`toOptionalBoolean`), so the default of `true` holds. With
`storage="local"` the Root appends the prehydration script on the server and keeps it while it
hydrates.

### Lightbox

Not in upstream. `Lightbox` is the array of its 20 parts, generated over dom's `lightboxPrimitive`
(`bun scripts/ui/gen-parts.ts lightbox --framework angular`; the hooks are
`src/lightbox/lightboxParts.ts`). `hamurLightboxRoot` emits `openChange`, `valueChange`,
`valueChangeComplete`, `zoomChange` and `playingChange`. The Viewport exports `window`
(`#viewport="hamurLightboxViewport"`), the indexes it keeps rendered, for an `@for` of Slides; an
empty Value shows "2 of 5".

### Calendar Heatmap

Not in upstream. `CalendarHeatmap` is the array of its 14 parts, generated over dom's
`calendarHeatmapPrimitive` (`bun scripts/ui/gen-parts.ts calendar-heatmap --framework angular`; the
hooks are `src/calendar-heatmap/calendarHeatmapParts.ts`). `hamurCalendarHeatmapRoot` emits
`valueChange` and `highlightChange`. The Grid exports `layout` (`#grid="hamurCalendarHeatmapGrid"`)
for the `@for` of its rows, and ActiveDay `day`; a MonthHeader, WeekdayHeader, LegendItem and
ActiveDay without content show their default text.

### Availability Grid

Not in upstream. `AvailabilityGrid` is the array of its 12 parts, generated over dom's
`availabilityGridPrimitive` (`bun scripts/ui/gen-parts.ts availability-grid --framework angular`; the
hooks are `src/availability-grid/availabilityGridParts.ts`). `hamurAvailabilityGridRoot` emits
`valueChange` and appends the hidden input and the status region. The Grid exports `layout`
(`#grid="hamurAvailabilityGridGrid"`) for the `@for` of its rows, and ActiveCell `cell`. A DayHeader
and a TimeHeader put their content in a `<button>`; without content they, a LegendItem and
ActiveCell show their default text.

### Prompt Input

Not in upstream. `InlineCompletion` is the array of Root, Input, Ghost and Accept
(`src/inline-completion/`): `textarea[hamurInlineCompletionInput]` or
`input[hamurInlineCompletionInput]`, and `onAccept` and `onDismiss` are function inputs, as
`details.cancel()` must run before anything happens. A `textarea[hamurPromptInputInput]` inside
`hamurInlineCompletionRoot` takes its suggestions.

Not in upstream. `PromptInput` is the array of Root, Input and Submit, generated over dom's
`promptInputPrimitive` and `promptInputInputPrimitive` (`bun scripts/ui/gen-parts.ts prompt-input
--framework angular`, and `prompt-input-input`; the hooks are `src/prompt-input/promptInputParts.ts`).
`form[hamurPromptInputRoot]` takes `onSubmit`, `onStop` and `onActionError` as function inputs, not
outputs: a form's own `submit` event has the first one's name, and whether the app gave `onStop` or
`onActionError` changes what the Root does, which an always-subscribed output cannot say. `textarea[hamurPromptInputInput]` is a Textarea Autosize with
`updateHeight()`; it places the key description after itself and points `aria-describedby` at it.

### Image Compare

Not in upstream. `ImageCompare` is the array of Root, Before, After, Divider and Handle, generated
over dom's `imageComparePrimitive` (`bun scripts/ui/gen-parts.ts image-compare --framework
angular`; the hooks are `src/image-compare/imageCompareParts.ts`). The Root passes the text
direction; the Handle appends its `<input type="range">` after its content and moves its
`aria-label`, `aria-labelledby`, `aria-describedby`, `aria-valuetext` and `tabIndex` onto it.

### Alphabet Index

Not in upstream. `AlphabetIndex` is the array of Root, Section, List, Item and Bubble, generated over
dom's `alphabetIndexPrimitive` (`bun scripts/ui/gen-parts.ts alphabet-index --framework angular`):
`<div hamurAlphabetIndexRoot>`, `<div hamurAlphabetIndexSection value>`, `<div hamurAlphabetIndexList>`,
`<button hamurAlphabetIndexItem value>` and `<div hamurAlphabetIndexBubble>`, which shows the letter under
the pointer while the template gives it no content. `actionsRef` is an input.

### Voice Recorder

Not in upstream. `VoiceRecorder` is the array of Root, Trigger, Pause, Cancel, Time, Waveform,
Audio, Error and Status, generated over dom's `voiceRecorderPrimitive` (`bun scripts/ui/gen-parts.ts
voice-recorder --framework angular`), with the hooks in `src/voice-recorder/voiceRecorderParts.ts`.
The Root has `valueChange`, `statusChange` and `error` outputs. Play a take with `<audio
hamurVoiceRecorderAudio hamurMediaPlayerMedia>` and give the Media
Player the take's duration with `[fallbackDuration]`.

### Payment Card

Not in upstream. `PaymentCard` is the array of Root, Number, Expiry, Cvc and Brand, generated over
dom's `paymentCardPrimitive` and one primitive for each input (`bun scripts/ui/gen-parts.ts
payment-card --framework angular`, and `payment-card-number`, `payment-card-expiry`,
`payment-card-cvc`). The anatomy: `<div hamurPaymentCardRoot>`, `<input hamurPaymentCardNumber>`,
`<input hamurPaymentCardExpiry>`, `<input hamurPaymentCardCvc>` and `<span hamurPaymentCardBrand>`.
Outputs: `brandChange`, and `valueChange`, `valueComplete` and `valueInvalid` on each input.

### Bottom Navigation

Not in upstream. `BottomNavigation` is the array of Root, List, Item, Link, Icon, Label and Badge,
generated over dom's `bottomNavigationPrimitive` and `bottomNavigationItemPrimitive` (`bun
scripts/ui/gen-parts.ts bottom-navigation --framework angular`, and `bottom-navigation-item` for
the Item's parts); there are no hooks of its own. Put the attributes on the elements of the
anatomy: `<nav hamurBottomNavigationRoot aria-label>`, `<ul hamurBottomNavigationList>`, `<li
hamurBottomNavigationItem>` and `<a hamurBottomNavigationLink href [active]>`. `collapseOnScroll`,
`scrollContainer` and `navigationKeys` are inputs of the Root, `active` an input of the Link; the
parts have no outputs.

### Citation

Not in upstream. `Citation` is the array of its parts, generated over dom's `citationPrimitive` (`bun
scripts/ui/gen-parts.ts citation --framework angular`; the hooks are `src/citation/citationParts.ts`).
Put the attributes on the elements of the anatomy: `<ng-container hamurCitationRoot [sources]>`,
`<button hamurCitationTrigger sources="alpha"></button>`, `<a hamurCitationNoteRef source="beta"></a>`,
the popup inside `<ng-template hamurCitationPortal>`, and `<ol hamurCitationList>` with one
`<li hamurCitationListItem source>` per source. A marker or a link with no content of its own shows
its default text. The Trigger stays the element you write, also while none of its sources is known. `actionsRef` is an
input that receives `{ close, unmount }`.

### Message Thread

Not in upstream. `MessageThread` is the array of every part, generated over dom's
`messageThreadPrimitive`, `messageThreadMessagePrimitive` and `messageThreadBranchesPrimitive`
(the hooks are `src/message-thread/messageThreadParts.ts`). Put `hamurMessageThread<Part>` on the
elements of the anatomy: `<article hamurMessageThreadMessage messageId>`,
`<h3 hamurMessageThreadDateSeparator [date]>`, `<time hamurMessageThreadTime [date]>` and the rest.
The Root's `actions` give `scrollToEnd()`, `scrollToMessage()` and `scrollToUnread()`.
`getMessageThreadRows` is exported beside the parts.

### Drill-down Menu

Not in upstream. `DrillDownMenu` is the array of Root, Viewport, Level, Back, Title, List, Item, Link
and Trigger, generated over dom's `drillDownMenuPrimitive` and `drillDownMenuLevelPrimitive` (`bun
scripts/ui/gen-parts.ts drill-down-menu --framework angular`, and `drill-down-menu-level` for the
Level's parts); a Level is given the Root's instance (`src/drill-down-menu/drillDownMenuParts.ts`).
Put the attributes on the elements of the anatomy: `<nav hamurDrillDownMenuRoot aria-label>`,
`<div hamurDrillDownMenuViewport>`, `<div hamurDrillDownMenuLevel value>`, and inside it a
`<button hamurDrillDownMenuBack>`, an `<h2 hamurDrillDownMenuTitle>`, a `<ul hamurDrillDownMenuList>`
of `<li hamurDrillDownMenuItem>`, each with an `<a hamurDrillDownMenuLink [active]>` or a
`<button hamurDrillDownMenuTrigger value>`. The Root emits `pathChange` (`{ path, details }`) and
`pathChangeComplete` (the path).

### Log

Not in upstream. `Log` is the array of Root, Viewport, Content, Item, JumpToEnd and Status, generated
over dom's `logPrimitive` (`bun scripts/ui/gen-parts.ts log --framework angular`; the hooks are
`src/log/logParts.ts`). Put the attributes on the elements of the anatomy: `<div hamurLogRoot>`,
`<div hamurLogViewport aria-label>`, `<div hamurLogContent>`, `<div hamurLogItem>`,
`<button hamurLogJumpToEnd>` and an empty `<div hamurLogStatus>`. The Root's `actions.scrollToEnd()` is
also reachable through `#log="hamurLogRoot"`.

### Wheel Picker

Not in upstream. `WheelPicker` is the array of Root, ColumnLabel, Column, Item and Indicator,
generated over dom's `wheelPickerPrimitive` and `wheelPickerColumnPrimitive` (`bun
scripts/ui/gen-parts.ts wheel-picker --framework angular`, and `wheel-picker-column`; the hooks are
`src/wheel-picker/wheelPickerParts.ts`). There is no function child: the template loops over the
Column's `items` (`@for`) and gives each `hamurWheelPickerItem` its `[value]`.

```html
<div hamurWheelPickerRoot aria-label="Time">
  <div hamurWheelPickerColumnLabel>Hour</div>
  <div hamurWheelPickerColumn [items]="hours" [value]="hour" (valueChange)="hour = $event.value">
    @for (item of hours; track item) {
    <div hamurWheelPickerItem [value]="item">{{ item }}</div>
    }
  </div>
</div>
```

### List Detail

Not in upstream. `ListDetail` is the array of Root, List, Item, Detail, Title, Back and Empty, generated over
dom's `listDetailPrimitive` (`bun scripts/ui/gen-parts.ts list-detail --framework angular`). Put the
attributes on the elements of the anatomy: `<div hamurListDetailRoot>`, a `nav` or `div` with
`hamurListDetailList`, `<button hamurListDetailItem value="a">` (or an `a` with `[nativeButton]="false"`), a
`section` with `hamurListDetailDetail`, `<h2 hamurListDetailTitle>` and `<button hamurListDetailBack>`. The
Root has `value` and `defaultValue` inputs and `valueChange` and `stackedChange` outputs. Keep the Empty
element inside the Detail.

### Link Card

Not in upstream. `LinkCardRoot` and `LinkCardLink` are generated over dom's `linkCardPrimitive` (`bun
scripts/ui/gen-parts.ts link-card --framework angular`). Put the attributes on the elements of the
anatomy: `<div hamurLinkCardRoot>` (or an `li`, `article` or `tr`) and `<a hamurLinkCardLink href>`. The
parts have no inputs of their own and no outputs.

### GridList

Not in upstream: `docs/design/log/grid-list.md` and `tests/ui/src/grid-list` are the
spec. `GridList` is the array of its ten parts, generated over dom's `gridListPrimitive`
(`bun scripts/ui/gen-parts.ts grid-list --framework angular`: `src/grid-list/parts/`; the hooks are
`src/grid-list/gridListParts.ts`; BN-518, `docs/design/log/as-built/518-angular.md`). The root
(`hamurGridListRoot`, on a `div`) emits `valueChange` (`{ value, details }`), `highlightChange` (the
value or `null`), `itemHighlighted` (`{ value, details }`) and `itemMove` (`{ move, details }`).
`actionsRef` is an input that receives `{ startMove, completeMove, cancelMove }`. The status region
is inserted after the root as its next sibling; the root shares its Virtualizer registry with a
`hamurVirtualizer` among its children. `controller` is the list's engine, `empty` and `state()` the
Root's state.

```html
<div hamurGridListRoot aria-label="Files" selectable (valueChange)="file = $event.value">
  <div hamurGridListItem value="report" [onAction]="open">
    <div hamurGridListItemContent>
      <span hamurGridListItemIndicator></span>
      <span hamurGridListItemText>Report.pdf</span>
      <span hamurGridListItemDescription>2 MB, edited today</span>
      <button type="button">Share</button>
    </div>
  </div>
</div>
```

- `Item`'s `onAction` is a function input, not an output, as GridList's: whether a row has one
  decides whether Enter runs it or selects the row, and an output cannot tell whether anything
  listens.
- A row registers with the controller when its element is bound, so the server markup and the
  render that hydrates take the tab stop from the value, as upstream's first render does.
- `ItemText`, `ItemDescription` and `GroupLabel` register their elements with the primitive, which
  gives their ids to the row or group, so the server markup already has `aria-labelledby` and
  `aria-describedby`; an `id` written on them wins.
- `ItemIndicator` (not selected, without `keepMounted`) and `Empty` (while there are rows) leave the
  document with a comment where upstream renders nothing, and the indicator stays until its exit
  animation ends.
- A row cannot be rendered as another part (`render={<ContextMenu.Trigger />}`): put both
  directives on the row's element (`<div hamurGridListItem hamurContextMenuTrigger>`).
- Gone (decision 161, `BREAKING.md`): `GridListRoot.revision`, `.context`, `.virtualizerChannel`
  and the `id` input (the element's own `id`), and the rows' `context`.

### DataTable

Not in upstream: `docs/design/log/data-table.md` and `tests/ui/src/data-table` are
the spec. `DataTable` is the array of its fifteen parts, each applied to the native table element
upstream renders (`table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `button` for
SortTrigger, `span` for the checkboxes and indicators), generated over dom's `dataTablePrimitive`
(`bun scripts/ui/gen-parts.ts data-table --framework angular`: `src/data-table/parts/`; the hooks are
`src/data-table/dataTableParts.ts`; BN-522, `docs/design/log/as-built/522-angular.md`). The root
(`hamurDataTableRoot`) emits `valueChange` and `sortChange` (`{ value, details }`) and
`rowHighlighted` (`{ value, details }`). The status region is inserted after the table as its next
sibling.

```html
<table hamurDataTableRoot grid selectable multiple (valueChange)="selected = $event.value">
  <caption hamurDataTableCaption>
    Members
  </caption>
  <thead hamurDataTableHeader>
    <tr hamurDataTableRow>
      <th hamurDataTableColumnHeader><span hamurDataTableSelectAllCheckbox></span></th>
      <th hamurDataTableColumnHeader column="name">
        <button hamurDataTableSortTrigger>Name<span hamurDataTableSortIndicator></span></button>
      </th>
    </tr>
  </thead>
  <tbody hamurDataTableBody>
    @for (member of members; track member.id) {
    <tr hamurDataTableRow [value]="member.id">
      <td hamurDataTableCell><span hamurDataTableRowCheckbox></span></td>
      <th hamurDataTableRowHeader>{{ member.name }}</th>
    </tr>
    }
    <tr hamurDataTableEmpty>
      <td hamurDataTableCell colspan="2">No members</td>
    </tr>
  </tbody>
</table>
```

- `Row`'s `onAction` is a function input, not an output, as GridList's: whether a row has one
  decides what Enter and a press do.
- A row registers with the controller when it is bound, so the server markup and the render that
  hydrates have no cell `tabindex`; the tab stop appears once hydrated, as upstream's does.
- A cell is measured (whether it is its own focus target) when it is bound, when its row changes
  and, through the primitive's `MutationObserver`, whenever its content or a control's `tabindex`,
  `disabled`, `hidden`, `inert`, `contenteditable`, `type` or `href` changes: a directive does not
  render again when its content does.
- `aria-label` or `aria-labelledby` on the root (static or bound) keeps the Caption from naming
  the table.
- `CheckboxIndicator` (unchecked, without `keepMounted`) and `Empty` (while the body has rows)
  leave the document with a comment where upstream renders nothing.
- A row cannot be rendered as another part (`render={<ContextMenu.Trigger render={<tr />} />}`):
  put both directives on the row's `tr` (`<tr hamurDataTableRow hamurContextMenuTrigger>`).
- Gone (decision 173, `BREAKING.md`): `DataTableRoot.controller`, `.revision`, `.empty`,
  `.context` and `.virtualizerChannel`; `DataTableRow.context`; the Header, Body and Footer's
  `context`. `isRowEqualToValue` and `isRowDisabled` read `undefined` until given (the comparer
  still defaults to `Object.is`).

### Stepper

Not in upstream: `docs/design/log/stepper.md` and `tests/ui/src/stepper` are the
spec. `Stepper` is the array of its twelve parts, each applied to the element the mirror renders
(`div` for Root, Panel and Separator, `ol` for List, `li` for Item, `button` for Trigger, Previous
and Next, `span` for Indicator, Title, Description and Value). Since BN-532 the parts are generated
over dom's `stepperPrimitive` (`src/stepper/parts`, `bun scripts/ui/gen-parts.ts stepper --framework
angular`); `stepperParts.ts` holds what the renderer adds. The root (`hamurStepperRoot`) takes `value`
and `defaultValue`, emits `valueChange` (`{ value, details }`), and `actionsRef` is an input that
receives `{ next, previous, validate }`. The status region is inserted after the root as its next
sibling.

```html
<div hamurStepperRoot defaultValue="address" (valueChange)="step = $event.value">
  <ol hamurStepperList aria-label="Checkout">
    @for (step of steps; track step.value) {
    <li hamurStepperItem [value]="step.value">
      <button hamurStepperTrigger>
        <span hamurStepperIndicator></span>
        <span hamurStepperTitle>{{ step.title }}</span>
      </button>
      <div hamurStepperPanel [value]="step.value">…</div>
    </li>
    }
  </ol>
  <button hamurStepperPrevious>Back</button>
  <button hamurStepperNext>Continue</button>
  <span hamurStepperValue></span>
</div>
```

- With `getStepHref` in `pattern="list"`, apply `hamurStepperTrigger` to an `a`: a directive cannot
  change its host's tag. A Trigger on an `a` is the primitive's `link` part, on any other element
  its `trigger` part (`PartHooks.slot`).
- Items register with the controller after the first render, all in the same pass and before any
  other part binds (`PartHooks.early`: they are not evaluated while they bind either), so the first
  read of the steps sees every one of them (the `linear` seed of the completed steps). The server
  markup has no step registered, as upstream's: the current `li` carries `aria-current="step"`,
  Indicators are empty and the Trigger takes `aria-current` once hydrated.
- The Root checks the parts, runs the automatic fallback of a missing or disabled value and moves
  focus after a move in one `sync()` of the primitive, after every render (`afterRenderEffect`
  `read`) once the List is bound, so the warning for a value that matches no Item is still given
  before the fallback replaces the value.
- The Title's state text ("completed", "error", "optional") is a `span` the directive appends
  after the template's content; it is the primitive's `titleState` slot.
- `Value`'s `children` is a function input; template content replaces the text, and the
  directive's `values()` (`#value="hamurStepperValue"`) has `{ index, count, value, title }`.
- A Panel with `[keepMounted]="false"` leaves the document with a comment while its step is not
  current.
- `hamurForm` stops a refused submit at the form, before the controller's own `submit` listener;
  the Root adds a capture listener on its form that hands the controller the event first, so the
  submit reveal still runs.
- The Items do not hide the List's composite from their content, as the mirror's do: a part in an
  Item that joins the nearest composite list (an item of a group that is not inside its group)
  joins the tab list of `pattern="tabs"`. A Menu Trigger does not.
- Decision 121: the members that were not inputs, outputs or a documented handle are gone
  (`StepperRoot.controller`, `revision` and `context`, `StepperList.composite`, `StepperItem.context`);
  see `BREAKING.md`.

### TagsInput and TagGroup

Not in upstream: `docs/design/log/tags-input.md`, `tests/ui/src/tags-input` and
`tests/ui/src/tag-group` are the spec. `TagsInput` and `TagGroup` are the arrays of
their parts, each applied to the element the mirror renders (`div` for Root, List, Tag,
TagContent and Empty, `span` for TagText, `button` for TagRemove and Clear, `input` for Input and
TagEditInput). The directives are generated over dom's `tagGroupPrimitive` and `tagsInputPrimitive`
(`src/tag-group/parts/index.ts`, `src/tags-input/parts/index.ts`, `bun scripts/ui/gen-parts.ts
tag-group --framework angular`, and `tags-input`); `tagGroupParts.ts`, `tagsInputParts.ts` and
`internals/tagParts.ts` hold what only Angular knows. Each Tag is a part of its own key and gives
the parts inside it (TagContent, TagText, TagRemove, TagEditInput) its `TagPartTag` through an
injection token. The status region is inserted after the root as its next sibling.

```html
<div hamurFieldRoot name="topics">
  <label hamurFieldLabel>Topics</label>
  <div hamurTagsInputRoot [value]="tags" (valueChange)="tags = $event.value">
    <div hamurTagsInputList>
      @for (tag of tags; track $index) {
      <div hamurTagsInputTag [value]="tag">
        <div hamurTagsInputTagContent>
          <span hamurTagsInputTagText></span>
          <button hamurTagsInputTagRemove>×</button>
        </div>
      </div>
      }
    </div>
    <input hamurTagsInputInput />
    <button hamurTagsInputClear aria-label="Clear all">Clear</button>
  </div>
</div>
```

- `TagsInput.Root` emits `valueChange` (`{ value, details }`, `details.added` and
  `details.removed`), `inputValueChange` (`{ value, details }`) and `tagReject`
  (`{ rejections, details }`); `actionsRef` is an input that receives `{ add }`. The validation
  input and, with a name, one hidden input per tag are appended inside the root after its
  content; the Input's count text is inserted after the Input.
- The Input's text is written into the element as soon as the Root sets it (a delimiter clears
  it), not in the next render, so keys typed with no pause between them land in the new text (dom
  does it after the part's handlers, when the Input asks for it with its internal `restoreText`).
- `TagGroup.Root` emits `valueChange` and `itemMove` (`{ move, details }`). `onRemove` is an
  input, not an output: whether the group has one decides whether Delete, Backspace and TagRemove
  remove (as `onAction` on `TagGroup.Tag` and on Grid List's rows).
- `TagText` shows the tag's value when the template gives it no content. While a tag is edited,
  its `TagText` leaves the document and its `TagEditInput` enters it, each next to a comment;
  `Clear` and `TagGroup.Empty` leave the document the same way.
- Composed with Autocomplete (`render={<TagsInput.Input />}` upstream): put both directives on
  one `input` (`<input hamurAutocompleteInput hamurTagsInputInput />`), the Autocomplete's `value`
  and the Tags Input's `inputValue` bound to the same text. The Input binds first (`early`), so
  the Autocomplete's handlers do not skip its own.
- Decision 133: the members that were not inputs, outputs or a documented handle are gone
  (`TagGroupRoot.controller`, `revision` and `context`, `TagGroupTag.context`,
  `TagsInputRoot.controller`, `revision` and `context`, `TagsInputTag.context`); see `BREAKING.md`.

### Editable

Not in upstream: `docs/design/log/editable.md` and `tests/ui/src/editable` are the
spec. `Editable` is the array of its parts, each applied to the element the mirror renders (`div`
for Root, `span` for Preview, `input` or `textarea` for Input, `button` for the triggers). The
directives are generated over `editablePrimitive` (`src/editable/parts/index.ts`, `bun
scripts/ui/gen-parts.ts editable --framework angular`); `editableParts.ts` holds what only Angular
knows. The Root is its Field's control (`EditableFieldLink`, as RadioGroup is): the part that holds
the tab stop is the control. The validation input and, with a name, the hidden input are appended
inside the root after its content; the status region is inserted after the root as its next
sibling.

```html
<div hamurFieldRoot name="displayName">
  <label hamurFieldLabel>Display name</label>
  <div hamurEditableRoot [value]="name" (valueChange)="name = $event.value">
    <span hamurEditablePreview></span>
    <input hamurEditableInput />
    <button hamurEditableSubmitTrigger>✓</button>
    <button hamurEditableCancelTrigger>×</button>
  </div>
</div>
```

- `Editable.Root` emits `valueChange` and `inputValueChange` (`{ value, details }`) and
  `editingChange` (`{ editing, details }`); `actionsRef` is an input that receives
  `{ edit, submit, cancel }`; `finalFocus` takes `true`, `false`, a `{ current }` ref or a
  function. `value`, `inputValue` and `editing` are optimistic as the other controlled inputs are:
  a change handler's value counts until the next change detection pass.
- The Preview leaves the document while editing and the Input enters it, each next to a comment;
  the EditTrigger leaves with the Preview, the SubmitTrigger and CancelTrigger enter with the
  Input. Starting an edit ticks the application before focusing, so the Input is in the document
  and focused within the event that started it.
- The Input's text is the draft: when a change is refused (`inputValueChange`'s `cancel()`) the
  element's text is put back before the next key. A controlled `inputValue` the consumer rewrites
  (an upper-cased draft) replaces the selected text the edit started with, and stays selected.
- The Preview shows the value, or `placeholder` while it is empty, when the template gives it no
  content. A `name` or `value` written on the Input is removed and warned about: the Root holds
  both.
- A trigger outside a Root renders on an instance of its own: disabled, named by the template
  alone, with a development warning.
- Not carried over (decision 114): the Root's `controller`, `revision` and `context` members, and
  the abstract `EditablePart` and `EditableTriggerBase` classes.

### Splitter

Not in upstream: `docs/design/log/splitter.md` and `tests/ui/src/splitter` are the
spec. `Splitter` is the array of its three parts, generated over dom's `splitterPrimitive`
(`bun scripts/ui/gen-parts.ts splitter --framework angular`: `src/splitter/parts/`; the hooks are
`splitterParts.ts`; BN-531, `docs/design/log/as-built/531-angular.md`). The root
(`hamurSplitterRoot`, on a `div`) takes `value` and `defaultValue` (each Panel's size in percent by
its `value`) and emits `valueChange` and `valueCommitted` (`{ value, details }`). `actionsRef` is an
input that receives `{ resize, collapse, expand, reset }`.

```html
<div hamurSplitterRoot [defaultValue]="{ nav: 30, main: 70 }">
  <div hamurSplitterPanel value="nav" aria-label="Navigation" minSize="200px"></div>
  <div hamurSplitterSeparator></div>
  <div hamurSplitterPanel value="main" aria-label="Main"></div>
</div>
```

- A Panel adds itself to the Root's list in its constructor, so the first read of the Root's
  options (the share of the space the Panels without a size get before it is measured,
  `fallbackShare`) has every Panel of a static template, and a Panel added later (`@if`) raises
  the list from its first effect. The primitive's parts register with it when they bind, and it
  sorts them into document order.
- Separators are widgets on the server and in the render that hydrates, with the values of the
  Panel before them; the controller's values take over once it has the elements.
- A Separator takes its name from its primary Panel's `aria-label` or `aria-labelledby` as the
  template writes them (a Panel follows a bound `[attr.aria-label]` too); its own is the
  attribute written statically.
- A Panel's `id` is its input or a generated one, and the Separators' `aria-controls` refers to it.
- Decision 129: `SplitterRoot.controller` and `context` are gone; see `BREAKING.md`.

### Breadcrumb

Not in upstream: `docs/design/log/breadcrumb.md` and `tests/ui/src/breadcrumb` are
the spec. `Breadcrumb` is the array of its eight parts, generated over dom's `breadcrumbPrimitive`
(`bun scripts/ui/gen-parts.ts breadcrumb --framework angular`: `src/breadcrumb/parts/`; the hooks are
`breadcrumbParts.ts`, the Collection `collection.ts`; BN-529,
`docs/design/log/as-built/529-angular.md`). Every part is a function of its inputs: no events, and
the server renders the final markup. Only the Collection needs a Root; the other parts render without one. The Root's `context` member is gone (decision 117).

```html
<nav hamurBreadcrumbRoot>
  <ol hamurBreadcrumbList>
    <ng-template hamurBreadcrumbCollection [items]="levels" [maxItems]="4" let-entry>
      @if (entry.type === 'ellipsis' ? entry.start !== 0 : !entry.first) {
      <li hamurBreadcrumbSeparator></li>
      } @if (entry.type === 'item') {
      <li hamurBreadcrumbItem>
        @if (entry.last) {
        <span hamurBreadcrumbPage>{{ entry.item.label }}</span>
        } @else {
        <a hamurBreadcrumbLink [routerLink]="entry.item.href">{{ entry.item.label }}</a>
        }
      </li>
      } @else {
      <li hamurBreadcrumbItem>
        <button type="button" [attr.aria-label]="entry.label">
          <span hamurBreadcrumbEllipsis></span>
        </button>
      </li>
      }
    </ng-template>
  </ol>
</nav>
```

- `Collection` is a directive on an `ng-template` (`let-entry`, `let-index="index"`), rendered
  once per entry and keyed by `entry.key`, as `hamurPaginationCollection`; it adds no element, so
  the List holds the Items and Separators directly.
- A router link is the app's own `a`: put `hamurBreadcrumbLink` on it (`render` cannot replace the
  host). `active` adds `aria-current="page"` and `data-active`; an `aria-current` in the template
  wins.
- Separator and Ellipsis write `/` and `…` only when the template gives them no content. A
  Separator inside an Item is written on a `span`; on an `li` it logs a development warning.
- The development warnings (a Separator `li` inside an Item, `maxItems` the kept levels reach) are
  logged once, after a render, so the server never logs them.

### Password Input

Not in upstream: `docs/design/log/password-input.md` and `tests/ui/src/password-input`
are the spec. `PasswordInput` is the array of its four parts, generated from dom's
`passwordInputPrimitive` and `passwordInputInputPrimitive` (`scripts/ui/gen-parts.ts`).

```html
<div hamurFieldRoot name="password">
  <label hamurFieldLabel>Password</label>
  <div hamurPasswordInputRoot (visibleChange)="onVisibleChange($event.visible, $event.details)">
    <input hamurPasswordInputInput autocomplete="new-password" />
    <button hamurPasswordInputToggle><span hamurPasswordInputIndicator></span></button>
  </div>
</div>
```

- The Input is the Field control under another selector (as `hamurInput` is), with `visible` in its
  `className` and `styleFn` state. `autocomplete`, `autocapitalize` and `spellcheck` written on the
  element replace the defaults; a `type` written on it is ignored. The type is written on the first
  render (the server's markup is final); every later one is the controller's, after each render,
  which keeps the selection across the switch.
- The Root opens a labelable scope only outside a `hamurFieldRoot` or `hamurFieldItem`, so the Field's
  label names the Input. An explicit Input `id` is rendered from the first render, server markup
  included, and the Toggle's `aria-controls` is the id the Input renders.
- The Toggle's `type` is always `button`, and its `type`, `disabled` and `form` attributes are
  dropped: the Root and the Field disable it. It writes no `tabindex` on a native button.
- `visibleChange` emits `{ visible, details }` with `trigger-press`, `form-submit`, `form-reset` or
  `page-restore`; `details.cancel()` keeps the visibility.

### Tour

Not in upstream: `docs/design/log/tour.md` and `tests/ui/src/tour` are the spec.
`Tour` is the array of its fifteen parts, generated over dom's `tourPrimitive` (BN-536):
`bun scripts/ui/gen-parts.ts tour --framework angular` (the hooks are `src/tour/tourParts.ts`, the
types `types.ts`). The primitive is Popover's popup layer (store, dismiss, focus manager, anchored
positioner) with `TourController` as the step model.

```html
<button id="search">Search</button>
<ng-container
  hamurTourRoot
  #tour="hamurTourRoot"
  [steps]="steps"
  (openChange)="onOpenChange($event.open, $event.details)"
  (stepChange)="onStepChange($event.step, $event.details)"
>
  <button hamurTourTrigger>Start tour</button>
  <ng-template hamurTourPortal>
    <div hamurTourBackdrop></div>
    <div hamurTourSpotlight></div>
    <div hamurTourPositioner>
      <div hamurTourPopup>
        <div hamurTourArrow></div>
        <h2 hamurTourTitle>{{ tour.step()?.data?.title }}</h2>
        <p hamurTourDescription>{{ tour.step()?.data?.body }}</p>
        <span hamurTourProgress></span>
        <button hamurTourPrevious></button>
        <button hamurTourNext></button>
        <button hamurTourSkip></button>
        <button hamurTourClose></button>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- The function child is the Root's exported signals, as Popover's `payload()`: `tour.step()`,
  `tour.index()`, `tour.count()`, `tour.first()`, `tour.last()` and `tour.open()`. The controlled
  `open` and `step` inputs are bound as `[open]` and `[step]`; on the class they are `openInput` and
  `stepInput`, since `open` and `step` are the signals. The signals are computed from the instance
  (the renderer reads no member for an option the Root's hook gives, so a member named like an
  option may read the instance), and `tour.step()` holds the step as given. The Root's
  `store` is dom's runtime store and `controller` is `TourController`.
- A step's `target` (and `spotlight`) is a selector, an element, a virtual element, a `{ current }`
  object, an `ElementRef` or a getter; an `ElementRef` is read again on each lookup.
- `actionsRef` receives `{ start, next, previous, goTo, close, unmount }`; `createTourHandle()` and
  a Trigger's `step` start the tour at that step. `stepChange` emits `{ step, details }` with
  `details.index` and `details.count`; `details.cancel()` keeps the shown step.
- Previous, Next, Skip, Close and Progress write their label as text unless the element has content
  of its own. The Backdrop, the Spotlight and the Arrow are taken out of the document while the step
  has no backdrop, no hole or no target (a comment stays in their place).
- The Portal renders nothing on the server; a `defaultOpen` tour opens after hydration. Its
  `container` is an element, a shadow root, a `{ current }` object, an `ElementRef`, a getter or
  `null`, as every popup Portal's (`injectPopupPortal` reads an `ElementRef` as its element, and dom
  calls a getter on each lookup), so the step selectors resolve in the container's root node.
- The Positioner's `side`, `align`, `sideOffset`, `alignOffset` and the other placement inputs read
  `undefined` until given: a step's own value wins, then the input, then the spec's default.
  Previous, Next, Skip and Close warn in development when `nativeButton` and their element
  disagree, as the Trigger does.

### Search Field

Not in upstream: `docs/design/log/search-field.md` and `tests/ui/src/search-field`
are the spec. `SearchField` is the array of its four parts, generated from dom's
`searchFieldPrimitive` and `searchFieldInputPrimitive` (`scripts/ui/gen-parts.ts`).

```html
<div hamurFieldRoot name="q">
  <label hamurFieldLabel>Search</label>
  <div
    hamurSearchFieldRoot
    [onSearch]="search"
    (valueChange)="filter($event.value, $event.details)"
  >
    <span hamurSearchFieldIcon></span>
    <input hamurSearchFieldInput placeholder="Search" />
    <button hamurSearchFieldClear></button>
  </div>
</div>
```

- The value is the Root's: `value`, `defaultValue` and `valueChange` (`{ value, details }` with
  `none`, `clear-press`, `escape-key` or `form-reset`; `details.cancel()` keeps the value). The
  Input is the Field control under another selector (as `hamurInput` is) and has no `value`,
  `defaultValue` or `valueChange` of its own; `disabled`, `readOnly` and `value` written on it are
  dropped, they come from the Root and the Field.
- `onSearch` is a function input `(value, details) => void`, not an output: whether the Root has
  one decides whether Enter searches (and is prevented) or is left to the form. An output named
  `search` would also catch the native `search` event a `type="search"` input bubbles.
- The Input's `type` input is `text` (with `role="searchbox"`) or `search` (no role).
  `inputmode`, `enterkeyhint`, `autocomplete`, `autocapitalize`, `autocorrect` and `spellcheck`
  written on the element replace the defaults. An explicit `id` is in server markup and is the
  Clear's `aria-controls`.
- The Clear is in the document while there is something to clear and the field is not read-only,
  or always with `keepMounted` (a comment stays in its place). Its `type` is `button`; `type`,
  `disabled` and `form` in the template are dropped; `tabindex="-1"` unless the template writes
  one. It is `visibility: hidden` in server markup until hydrated.
- While an IME composes, the Input shows the composing text and the Clear follows it; the Root's
  value, `data-filled` and Field validation wait for `compositionend`.

### Cascader

Not in upstream: `docs/design/log/cascader.md` and `tests/ui/src/cascader` are the
spec. `Cascader` is the array of its parts, generated over dom's `cascaderPrimitive`
(`bun scripts/ui/gen-parts.ts cascader --framework angular`: `src/cascader/parts/`; the hooks are
`src/cascader/cascaderParts.ts`; BN-520, `docs/design/log/as-built/520-angular.md`), whose
`CascaderController` is the runtime. The Root is a Popover root on an `ng-container`
(`CascaderRootBase` over the pickers' `PickerRootBase`); the columns can also stand alone, inline,
without Trigger and Popup. The Trigger, Portal, Positioner, Popup, Backdrop and Arrow are Popover's
parts under Cascader selectors (`src/cascader/CascaderPopoverParts.ts`), completed by dom's
`getCascaderTriggerAttrs` and `getCascaderPopupAttrs` and the api's `triggerKeyDown`,
`triggerFocus`, `triggerBlur`, `popupKeyDown` and `setTrigger`.

Outside a Root every Cascader part, the Popup included, warns once and renders nothing (BN-593); the Popup's hook returns `root: null`, which `injectPopupPart` takes as "no Popover root to read".

```html
<ng-container hamurCascaderRoot [items]="items" [getItemChildren]="childrenOf" name="city">
  <div hamurCascaderLabel>Location</div>
  <button hamurCascaderTrigger>
    <span hamurCascaderValue placeholder="Choose a city"></span>
    <span hamurCascaderIcon></span>
  </button>
  <ng-template hamurCascaderPortal>
    <div hamurCascaderPositioner>
      <div hamurCascaderPopup>
        <div hamurCascaderColumns #columns="hamurCascaderColumns">
          @for (column of columns.columns(); track column.level) {
          <div hamurCascaderColumn [column]="column">
            @for (item of column.items; track item) {
            <div hamurCascaderItem [value]="item">
              <span hamurCascaderItemIndicator></span>
              <span hamurCascaderItemText></span>
              <span hamurCascaderItemIcon></span>
            </div>
            }
          </div>
          }
        </div>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- React's `(column) => node` and `(item, index) => node` children are `@for` blocks: `columns()`
  of `hamurCascaderColumns` is the open path's columns (the results alone while searching), and a
  column's `items` are its items. `index` on an item is for a column that renders only some rows.
  `treeId` and `virtualFocus` of the Columns stay as signals. A Column is a Virtualizer host of its
  own, registered by level in the api's `columns` group.
- Outputs `valueChange`, `inputValueChange` (`{ value, details }`), `openChange`,
  `openChangeComplete`, `highlightChange` (the value) and `loadChildrenError` (`{ item, error }`).
  `loadChildren` and `onItemHighlighted` are function inputs: whether `onItemHighlighted` is given
  decides whether a move to a row that is not mounted is reported, and the `virtualized` warning.
- `hamurCascaderValue` shows the path text, its `placeholder`, the template's own content, or its
  `children` input `(value, paths) => content`. Icon, ItemIcon and ItemText write their default
  text (`▼`, `›`, the label or the result's path) unless the template gives them content.
  `hamurCascaderInput` is a text control of the instance (`injectTextControl`).
- Clear, ItemIndicator (unless `keepMounted`), ItemIcon (parents only) and Empty leave the
  document while they render nothing (a comment stays in their place). The status region is
  inserted after `hamurCascaderColumns`; the hidden inputs after the Root. The controller syncs
  after every render (the loads, the focus and the scroll follow what the render put in place).
- A part outside a Root warns and renders nothing; the Popover-based parts (Trigger, Popup) throw
  as Popover's do.
- The members that were not inputs, outputs, `state()`, `columns`, `treeId`, `virtualFocus` or a
  documented handle are gone (decision 169, `BREAKING.md`): the members of `CascaderRoot` that were
  not inputs or outputs (`controller`, `revision`, `currentValue`, `currentInputValue`, `filtering`,
  `isDisabled`, `isCascade`, `openState`, `labelId`, `labelledBy`, `valueId`, `inputElement`,
  `treeId`, `triggerElement`, `fieldState`, `virtualizerColumns`, `setInputElement`,
  `prepareOpen`, `setOpen`, `setValueWithDetails`, `setInputValue` and `getValidationProps`),
  `injectCascaderRootContext`, and `CascaderColumn.virtualizerChannel`.

### Image Cropper

Not in upstream: `docs/design/log/image-cropper.md` and `tests/ui/src/image-cropper`
are the spec. `ImageCropper` is the array of its seven parts, generated over dom's
`imageCropperPrimitive` (`image-cropper/parts/`, `bun scripts/ui/gen-parts.ts image-cropper --framework
angular`), with `image-cropper/imageCropperParts.ts` for what the renderer adds and
`image-cropper/types.ts` for the event types. The members that were not inputs, outputs or `state()`
are gone (decision 153, `BREAKING.md`): `ImageCropperRoot.model`, `controller` and `context`.

```html
<div hamurFieldRoot name="avatar">
  <label hamurFieldLabel>Avatar</label>
  <div
    hamurImageCropperRoot
    [aspectRatio]="1"
    [actionsRef]="actions"
    [zoom]="zoom()"
    (zoomChange)="zoom.set($event.zoom)"
    (valueCommitted)="save($event.value)"
  >
    <div hamurImageCropperViewport>
      <img hamurImageCropperImage [src]="file" alt="Your photo" />
      <div hamurImageCropperArea>
        <div hamurImageCropperGrid></div>
        <div hamurImageCropperHandle position="top"></div>
        <div hamurImageCropperHandle position="bottom-right"></div>
      </div>
    </div>
    <div hamurImageCropperStatus></div>
  </div>
</div>
```

- The Root's outputs: `valueChange` and `valueCommitted` (`{ value, details }`), `zoomChange`
  (`{ zoom, details }`), `rotationChange` (`{ rotation, details }`) and `flipChange`
  (`{ flip, details }`). `value`, `zoom`, `rotation` and `flip` are controlled when given; the
  controller waits for the input to change, so a parent that stores each change keeps them in step.
- `actionsRef` (`{ current }`) receives `setValue`, `reset`, `toBlob`, `toCanvas` and `getDetails`,
  as Tour's Root fills its own.
- The Root is the Field's control (the Area once mounted); `Field.Label` names the Root and the
  Area. A hidden `input` after the Root submits the JSON of `{ x, y, width, height, rotation, flip,
  zoom }` under `name` (or the Field's), `''` while there is no value.
- The Image's `src` takes a string or a `Blob` (its object URL is set once mounted);
  `crossOrigin` is written before `src`; `loadingStatusChange` emits `idle`, `loading`, `loaded` or
  `error`. The Image writes `crossorigin`, `referrerpolicy` and `src` itself (an effect of the
  part), not through host bindings: Angular turns an `[attr.src]` of `undefined` on an `img` into
  `src=""`, which the server would write for a `Blob`.
- The Area is in the document once the image and the Viewport are measured, the Handles unless
  `fixedArea` (a comment stays in their place). The Area appends its visually hidden instructions
  `span` as its last child. An edge Handle's `tabindex`, as an attribute or the `tabIndex` input,
  puts it in the Tab order; a corner takes none. Two Handles at one position are warned about once
  both are in the document (dom counts them only then).
- The server renders the Root, the hidden input, the Viewport, the Image (a string `src` only) and
  the empty Status; the controller connects after hydration.

### Signature Pad

Not in upstream: decision 53 in `docs/design/log/signature-pad.md` and
`tests/ui/src/signature-pad` are the spec. `SignaturePad` is the array of its seven
parts, generated over dom's `signaturePadPrimitive` (`bun scripts/ui/gen-parts.ts signature-pad
--framework angular`: `src/signature-pad/parts/`; the hooks are `signaturePadParts.ts`; BN-514,
`docs/design/log/as-built/514-angular.md`). The entry also exports `signatureToSVG`,
`signatureToDataURL`, `signatureToBlob`, `getSignatureBounds`, `getSignatureStrokePath` and
`isSignatureEmpty`.

```html
<div hamurFieldRoot name="signature">
  <label hamurFieldLabel>Signature</label>
  <div
    hamurSignaturePadRoot
    required
    [actionsRef]="actions"
    [value]="strokes()"
    (valueChange)="strokes.set($event.value)"
  >
    <div hamurSignaturePadControl>
      <div hamurSignaturePadGuide>Sign above the line</div>
      <svg hamurSignaturePadStrokes></svg>
    </div>
    <button hamurSignaturePadClear>Clear</button>
    <button hamurSignaturePadUndo>Undo</button>
    <button hamurSignaturePadRedo>Redo</button>
  </div>
</div>
```

- The Root's `valueChange` emits `{ value, details }` once per stroke, Clear, Undo, Redo, shortcut,
  imperative action and form reset; `details.cancel()` refuses the change. `actionsRef`
  (`{ current }`) receives `clear`, `undo`, `redo`, `toSVG`, `toDataURL` and `toBlob`.
- The Root is its Field's control (`SignaturePadFieldLink`); `strokes` is a signal of its strokes
  and `state()` the primitive's. It appends the visually hidden input (the form value in `format`)
  as its last child and inserts the status region after itself. The Control appends its state text
  ("Empty" or "Signed") as its last child. A part outside a Root renders on a detached instance
  that does nothing, and warns once.
- `Strokes` must be an `svg` in the template, so its paths are in the SVG namespace; it appends one
  `path` per stroke, the stroke in progress last with `data-drawing`.
- The server renders the Strokes' paths and, for `svg` and `json`, the form value; a raster value
  (`png`, `jpeg`, `webp`) is written after hydration.

### Composite

Not in upstream as a public module (upstream has the engine only as an internal):
`docs/design/log/composite.md` and `tests/ui/src/composite` are the spec.
`Composite` is the array of its two parts, `CompositeRoot` (`[hamurCompositeRoot]`) and
`CompositeItem` (`[hamurCompositeItem]`), generated over dom's `compositePrimitive`
(`bun scripts/ui/gen-parts.ts composite --framework angular`: `src/composite/parts/`; the hooks and
providers are `compositeParts.ts`; BN-526, `docs/design/log/as-built/526-angular.md`): a roving
focus group with the keyed `item` slot. Like Menubar's, the Root provides the group as the
composite list and root that the parts below it (a Toggle, a Menu trigger) join.

```html
<div
  hamurCompositeRoot
  role="toolbar"
  aria-label="Formatting"
  orientation="horizontal"
  enableHomeAndEndKeys
  [highlightedIndex]="index()"
  (highlightedIndexChange)="index.set($event.index)"
>
  <button hamurCompositeItem type="button">Bold</button>
  <button hamurCompositeItem type="button" disabled>Italic</button>
  <input hamurCompositeItem type="text" aria-label="Font size" />
</div>
```

- The Root's outputs: `highlightedIndexChange` (`{ index, details }`, as Tabs' `valueChange`,
  with the reasons `keyboard`, `focus-in` and `none`; `details.cancel()` keeps the tab stop) and
  `mapChange` (the registered items, in DOM order, before the Root handles them). `onLoop` is an
  input, as it returns the index a wrap lands on; it receives the native `KeyboardEvent`.
- `highlightedIndex` is controlled when given; `defaultHighlightedIndex` (`0`) is the server's tab
  stop: every Item takes its index from the creation order on the first render. A controlled
  index the Root reported counts until the next render (`injectOptimistic`), so keys pressed
  before the app's value comes back move on from it, as upstream; a value the app does not take
  gives way to the input after that render.
- An Item's `disabled` is its input (`aria-disabled`, `data-disabled`), never the native
  attribute; a natively disabled element needs `[attr.disabled]`. `focusableWhenDisabled` is
  `true` by default; `false` skips the Item and prevents its `mousedown`.
- The grid inputs are `cols`, `itemSizes` and `dense`; typeahead is `typeahead` on the Root and
  `label` on an Item (the text content otherwise, see "Known differences").
- Rendered on the server: the Root's `data-orientation`, and `tabindex="0"` on the Item at
  `highlightedIndex ?? defaultHighlightedIndex` (an Item guesses its index from the order it is
  first evaluated in until the first map applies). The list flushes in the server render too, so
  an out-of-range index is already corrected in the server markup.
- An Item replaces the template's static `tabindex` with the roving one.
- Decision 129: `CompositeRoot.composite` is gone; see `BREAKING.md`.

### Focus Trap

Not in upstream: decision 54 in `docs/design/log/focus-trap.md` and
`tests/ui/src/focus-trap` are the spec. `hamurFocusTrap` is one directive, generated
over dom's `focusTrapPrimitive` (`bun scripts/ui/gen-parts.ts focus-trap --framework angular`:
`src/focus-trap/parts/`; the hook is `focusTrapParts.ts`; BN-526,
`docs/design/log/as-built/526-angular.md`); `isActive` and `controller` are kept.

```html
<button (click)="editing.set(true)">Edit</button>
<div
  hamurFocusTrap
  [active]="editing()"
  [inside]="[toolbarButton]"
  (activeChange)="editing.set($event.active)"
>
  <input aria-label="Name" />
  <button (click)="editing.set(false)">Done</button>
</div>
```

- `activeChange` emits `{ active, details }` on Escape (reason `escape-key`); `details.cancel()`
  keeps the trap active. Without `active`, the trap is uncontrolled from `defaultActive`.
- `inside` takes elements, `{ current }` refs or a function returning them; `initialFocus` and
  `finalFocus` take a boolean, a `{ current }` ref or a function of the interaction type.
- While active, the directive inserts the primitive's `beforeGuard` span as its element's first
  child and appends the `afterGuard` as its last (`injectSlotElement`, from an effect, so a
  hydrating client has claimed the template's nodes first); content a template adds later goes
  between them.
- The server renders the guards, `tabindex="-1"` and `data-active` for an active trap; focus and
  the `inert` marks come after hydration.

### Meter Group and Progress Group

Not in upstream: decision 55 in `docs/design/log/meter-group.md` and
`tests/ui/src/meter-group` and `src/progress-group` are the spec. Several amounts
on one track, each also a `meter` (`progressbar`) of its own.

```html
<div hamurMeterGroupRoot [value]="[20, 40, 10]" [max]="256">
  <span hamurMeterGroupLabel>Storage</span>
  <span hamurMeterGroupValue></span>
  <div hamurMeterGroupTrack>
    @for (amount of [20, 40, 10]; track $index) {
    <div hamurMeterGroupIndicator [index]="$index"></div>
    }
  </div>
  @for (name of ['Apps', 'Photos', 'System']; track $index) {
  <div hamurMeterGroupItem [index]="$index">
    <span hamurMeterGroupItemLabel>{{ name }}</span>
    <span hamurMeterGroupItemValue></span>
  </div>
  }
</div>
```

- Both are generated over `meterGroupPrimitive` and `progressGroupPrimitive` (`bun scripts/ui/gen-parts.ts
  meter-group|progress-group --framework angular`: `src/<id>/parts/` for the group's parts,
  `src/<id>/item/` for the Item, ItemLabel and ItemValue; the hooks are `meterGroupParts.ts` and
  `progressGroupParts.ts`; BN-528, `docs/design/log/as-built/528-angular.md`). The Item is an
  instance of its own linked to the group's (`injectMeterGroupItem` gives it the group's instance as its
  internal `root` option). `hamurMeterLabel`, `hamurMeterValue`, `hamurProgressLabel` and
  `hamurProgressValue` also work inside an Item: it still provides a Meter (Progress) root of its
  own for them. The directives' `layout` and `labelId` (a settable signal) members are gone; `labelId`
  is a read-only view of `aria-labelledby`.
- `MeterGroupValue` and `ProgressGroupValue` take the function children as `[children]`, as
  `Meter.Value` does, and write the formatted total as the element's text.
- `index` and `max` accept template strings; `ProgressGroupRoot`'s `[value]="null"` is
  indeterminate. The React mirror's development warnings (row 30) are not ported.

### Angle Slider

Not in upstream: decision 56 in `docs/design/log/angle-slider.md` and
`tests/ui/src/angle-slider` are the spec. One value in degrees, 0 at the top and
clockwise, wrapping at a full turn. The parts are generated over dom's `angleSliderPrimitive`
(`bun scripts/ui/gen-parts.ts angle-slider --framework angular`: `src/angle-slider/parts/`; the hooks
are `angleSliderParts.ts`; BN-509, `docs/design/log/as-built/509-angular.md`).

```html
<div hamurAngleSliderRoot [defaultValue]="90" [step]="15" (valueChange)="onChange($event)">
  <div hamurAngleSliderLabel>Rotation</div>
  <div hamurAngleSliderControl>
    <div hamurAngleSliderIndicator></div>
    @for (angle of [0, 90, 180, 270]; track angle) {
    <div hamurAngleSliderMarker [value]="angle"></div>
    }
    <div hamurAngleSliderThumb></div>
  </div>
  <output hamurAngleSliderValue></output>
</div>
```

- `valueChange` and `valueCommitted` emit `{ value, details }`; `value`, `defaultValue`, `step`
  and `largeStep` accept template strings.
- The Thumb adds the visually hidden `input type="range"` after its content; its `aria-*`
  attributes, `tabIndex` and the `focusin`, `focusout` and `keydown` listeners go to that input,
  as Slider's Thumb: the Thumb's element hears the input's events (they bubble) before the
  primitive's handlers do, so a `(keydown)` that calls `preventDefault()` keeps the key from
  changing the value. A native `input` event on the range is the primitive's `change`.
- The Root is its Field's control (`injectFormControl`): `isDisabled`, `snappedValue` and
  `dragging` are signals of its state, `state()` is the primitive's. `[aria-labelledby]` on the
  Root and `[aria-live]` on the Value are inputs; a Label's `id` is derived from the Root's.
- `AngleSliderValue` takes the function children as `[children]` and writes the text as the
  element's text. The React mirror's development warning (row 41) is not ported.

### Virtualizer

Not in upstream: `docs/design/log/virtualizer.md` and `tests/ui/src/virtualizer`
are the spec. `hamurVirtualizer` goes on the scroller (or, with `scrollElement`, inside it) and
renders the rows of `items` in the range from an `ng-template`. The directive is generated over dom's
`virtualizerPrimitive` (`virtualizer/parts/`); `virtualizer/virtualizerParts.ts` draws the rows into
it: the spacer, the window, the row and group wrappers, the trailing wrapper and the table layout's
padding bodies are the primitive's parts on elements it creates, and the app's templates render
inside them. `Virtualizer.controller` is gone (decision 153, `BREAKING.md`).

```html
<div hamurListboxRoot aria-label="Fruits" [items]="fruits">
  <div hamurVirtualizer #list="hamurVirtualizer" [items]="fruits" [estimatedItemHeight]="32">
    <ng-template hamurVirtualizerItem let-fruit let-index="index">
      <div hamurListboxItem [value]="fruit">{{ fruit }}</div>
    </ng-template>
  </div>
</div>
<button (click)="list.scrollToIndex(500)">Go to 500</button>
```

- The row template's context is `{ $implicit: item, index, props }`; a grouped list's header is an
  `ng-template hamurVirtualizerGroupHeader` with `{ $implicit: group, groupIndex, props }`. Spread
  `props` onto a bare element with `[hamurVirtualizerRow]="props"` (its `ref` measures the row).
- The actions are the directive's methods (`exportAs: 'hamurVirtualizer'`): `scrollToIndex`,
  `getItemMetrics`, `getIndexAtOffset`, `remeasure`, `getSnapshot`. `trailing` takes a
  `TemplateRef`; `endReached`, `startReached` and `rangeChange` are outputs.
- The hosts (Listbox, Combobox, Autocomplete, Select, Tree, TreeSelect, Cascader's columns,
  GridList, DataTable) provide the `VIRTUALIZER_HOST` token; a Virtualizer inside one registers with
  it and takes its collection, so `items` can be left out there. An Item rendered by the
  Virtualizer reads its index from the `VIRTUALIZER_ITEM` token the row's view provides.
- In DataTable, `layout="table"` makes the directive's element the window `<tbody>`; the spacer
  `<tbody>` elements are its siblings. Cells outside a windowed column range leave the document
  (a comment stays in their place), as upstream does not render them.
- Combobox, Autocomplete and Select take `isItemDisabled` for items that are not mounted.
- A Combobox or Autocomplete Item takes `aria-posinset` and `aria-setsize` from its row (the
  `elementProps` of the `VIRTUALIZER_ITEM` channel), as React spreads them.
- Every popup root resets `POPUP_POSITIONER` for what is below it: a Combobox input inside a Popover's
  positioner is not taken for an input inside its own popup.

### Clipboard

Not in upstream: decision 57 in `docs/design/log/clipboard.md` and
`tests/ui/src/clipboard` are the spec. A button that copies a text, with an optional
label, read-only field and display of the text.

```html
<div hamurClipboardRoot value="https://example.com/r/42" (statusChange)="onStatus($event)">
  <label hamurClipboardLabel>Share link</label>
  <input hamurClipboardInput />
  <span hamurClipboardValue></span>
  <button hamurClipboardTrigger>
    <span hamurClipboardIndicator
      ><svg><!-- icon --></svg></span
    >
  </button>
</div>
```

- `statusChange` emits `{ value, details }` on every status change, `copying` and `idle`
  included; `timeout` accepts a template string, `[timeout]="Infinity"` keeps the result.
- Clipboard and LiveAnnouncer are generated over `clipboardPrimitive` and `liveAnnouncerPrimitive`
  (`src/<id>/parts/`, hooks in `clipboardParts.ts` and `liveAnnouncerParts.ts`; BN-525,
  `docs/design/log/as-built/525-angular.md`). The Root's `controller`, `resolvedLabels`, `text`,
  `inputId` and `labelId` members are gone (`state()` stays).
- The status region is appended inside the Root after its content, as its last child.
- `ClipboardValue` shows the value unless the template gives it content of its own.
- `ClipboardIndicator` has no `render`: pick its content with CSS on the data attributes,
  `className`, or `@if` on the Root's `state()` (`#clip="hamurClipboardRoot"`).
- Two suite tests write the Indicator's text through a `render` callback and are skipped
  (`renderCallbacks` in `test/neutral/divergences.ts`); the plain-text variant runs.

### QR Code

Not in upstream: decision 58 in `docs/design/log/qr-code.md` and
`tests/ui/src/qr-code` are the spec. The symbol of a text drawn as an SVG, with an
optional overlay and a button that downloads it as a PNG or SVG file.

```html
<div hamurQrCodeRoot value="https://example.com/r/42" errorCorrection="Q">
  <svg hamurQrCodeFrame><path hamurQrCodePattern /></svg>
  <div hamurQrCodeOverlay><img alt="" src="logo.svg" /></div>
  <button hamurQrCodeDownloadTrigger type="image/svg+xml">Save</button>
</div>
```

- QrCode is generated over `qrCodePrimitive` (`src/qr-code/parts/`, hooks in `qrCodeParts.ts`; BN-527,
  `docs/design/log/as-built/527-angular.md`); the Root's `matrix`, `layout`, `resolvedQuietZone`,
  `resolvedLabels`, `element`, `frameElement` and `patternElement` members are gone (`state()` stays).
- `QrCodeFrame` goes on an `svg` and `QrCodePattern` on a `path` inside it; the Root's
  `--qr-code-module-count` and `--qr-code-quiet-zone` are set on its host.
- `quietZone`, `minVersion` and `scale` accept template strings.
- `QrCodeDownloadTrigger`'s `type` is the file format, not the button's: the host always gets
  `type="button"`. `aria-label` and `aria-labelledby` on the Frame and the DownloadTrigger are
  inputs.
- `encodeQrCode`, `qrCodeToSVG`, `qrCodeToDataURL` and `qrCodeToBlob` are exported for use
  without the component.
- One suite test holds the server's Frame across `hydrate`, which the neutral layer renders anew
  (`hydrationKeepsNodes` in `test/neutral/divergences.ts`); `test/ssr.test.ts` hydrates a template
  with the parts.

### Timer

Not in upstream: decision 59 in `docs/design/log/timer.md` and `tests/ui/src/timer`
are the spec. A countdown or a stopwatch with its controls, on dom's `TimerController`.

```html
<div hamurTimerRoot #timer="hamurTimerRoot" [duration]="300000" (complete)="onComplete($event)">
  <span hamurTimerLabel>Time left to answer</span>
  <time hamurTimerValue></time>
  <button hamurTimerTrigger action="toggle">
    <svg><!-- icon --></svg>
  </button>
  <button hamurTimerTrigger action="reset">
    <svg><!-- icon --></svg>
  </button>
</div>
```

- `value` and `defaultValue` are inputs and `valueChange` emits `{ value, details }` on actions and
  the completion, never per tick; `tick` emits the time and `complete` the completion's details.
- `actionsRef` is an input (`{ current: null }`) that receives `start()`, `pause()`, `resume()`,
  `toggle()`, `reset()`, `restart()`, `add(ms)`, `getTime()` and `getValue()`.
- `TimerValue` holds a visually hidden long form and an `aria-hidden` span: the drawn text, or the
  content the template gives it (Segments, SegmentLabels, Separators), moved into that span. For a
  drawn text of your own, read `formatted()` and `time()` on the Root (`#timer="hamurTimerRoot"`).
- `TimerSegmentLabel` and `TimerSeparator` show their word or separator unless the template gives
  them content of their own.
- The status region is appended inside the Root after its content, as its last child.

### FloatingPanel

Not in upstream: decision 60 in `docs/design/log/floating-panel.md` and
`tests/ui/src/floating-panel` are the spec. A non-modal dialog the user moves,
resizes, maximizes and minimizes, generated over dom's `floatingPanelPrimitive` (Dialog's parts in
its `dialog` mode with `FloatingPanelController` added; `bun scripts/ui/gen-parts.ts floating-panel
--framework angular`: `src/floating-panel/parts/`; the hooks are `floatingPanelParts.ts`; BN-531,
`docs/design/log/as-built/531-angular.md`).

```html
<ng-container hamurFloatingPanelRoot [defaultSize]="{ width: 320, height: 240 }">
  <button hamurFloatingPanelTrigger>Open inspector</button>
  <ng-template hamurFloatingPanelPortal>
    <div hamurFloatingPanelPopup>
      <div hamurFloatingPanelDragHandle>
        <h2 hamurFloatingPanelTitle>Inspector</h2>
        <button hamurFloatingPanelMinimize><span aria-hidden="true">_</span></button>
        <button hamurFloatingPanelMaximize><span aria-hidden="true">□</span></button>
        <button hamurFloatingPanelClose aria-label="Close inspector">×</button>
      </div>
      <div hamurFloatingPanelBody>…</div>
      <div hamurFloatingPanelResizeHandle position="bottom-right"></div>
    </div>
  </ng-template>
</ng-container>
```

- The Root has `Dialog.Root`'s inputs and outputs except `modal` (always false) and
  `disablePointerDismissal` (always true), which are the primitive's. `position`, `size` and
  `stage` are controlled when bound; `positionChange` and `positionCommitted` emit
  `{ position, details }`, `sizeChange` and `sizeCommitted` `{ size, details }`, `stageChange`
  `{ stage, details }` (outputs the Root's hook feeds: `outputs` of `ANGULAR_NAMES`, since the
  primitive's options are plain callbacks). `boundary` takes `'viewport'`, an element, an
  `ElementRef` or a `{ current }` object.
- Maximize and Minimize are named by their text outside `aria-hidden` elements (the hook gives the
  primitive the content's text for the first render, and it reads the rendered text after each
  commit), by an `aria-label` or `aria-labelledby` attribute, or by `labels`.
- `createFloatingPanelHandle()` gives dom's `FloatingPanelHandle`.
- Decision 129: `controller`, `snapshot`, `model`, `resolvedLabels`, `modal` and
  `disablePointerDismissal` of the Root are gone; see `BREAKING.md`.

### Marquee

Not in upstream: decision 61 in `docs/design/log/marquee.md` and `tests/ui/src/marquee`
are the spec. Content that scrolls on its own, in a loop, with a control that stops it, generated
over dom's `marqueePrimitive` (`bun scripts/ui/gen-parts.ts marquee --framework angular`:
`src/marquee/parts/`; the hooks and the Content template are `marqueeParts.ts`; BN-534,
`docs/design/log/as-built/534-angular.md`).

```html
<h2 id="partners">Partners</h2>
<div hamurMarqueeRoot aria-labelledby="partners" (playingChange)="onPlayingChange($event)">
  <button hamurMarqueePlayControl>
    <svg><!-- icon --></svg>
  </button>
  <div hamurMarqueeViewport>
    <ng-template hamurMarqueeContent let-props="props">
      <ul [hamurMarqueeContentElement]="props">
        <li><a href="/partners/acme">Acme</a></li>
      </ul>
    </ng-template>
  </div>
</div>
```

- The Content is an `ng-template` inside the Viewport, which stamps it once for the original and
  once more per copy (`createEmbeddedView`, the primitive's `getMarqueeCopies`); its root element
  takes `[hamurMarqueeContentElement]="props"`, which is the primitive's `content` part (`index` from
  `props`): the motion, `data-index`, `data-copy` and the copies' `aria-hidden`. `className` and
  `styleFn` go on that element.
- `playing` and `defaultPlaying` are inputs and `playingChange` emits `{ playing, details }`;
  `loopComplete` emits the passes run and `complete` emits once a finite `loopCount` has run.
- `actionsRef` is an input (`{ current: null }`) that receives `play()`, `pause()` and `restart()`.
- The keyframes are an inline `<style>` in the document head (`useInlineStyle`), with the nonce of
  the nearest `CSPProvider`; on the server and in the render that hydrates it is right before the
  Root, where React renders it.
- A part outside a Root renders on an instance of its own that shows no state and warns, and its
  `className` function receives `{}`.
- The PlayControl's text (outside `aria-hidden` elements) is read by the PlayControl itself and
  followed with a `MutationObserver`, as the Timer's Trigger; the primitive keeps one text per Root.
- The Root's `direction`, `reversed`, `resolvedLabels`, `currentPlaying`, `controller`,
  `snapshot` and `setContent()` and the Viewport's `template` are gone (decision 125).

### Scheduler

Not in upstream: decision 63 in `docs/design/log/scheduler.md` and
`tests/ui/src/scheduler` are the spec. A calendar of events by day, week, work
week, month or agenda, where slots are selected and events are moved and resized by pointer,
touch, keys or click-to-place, generated over dom's `schedulerPrimitive`
(`bun scripts/ui/gen-parts.ts scheduler --framework angular`: `src/scheduler/parts/`; the hooks are
`src/scheduler/schedulerParts.ts`, the content templates `SchedulerContent.ts`; BN-504,
`docs/design/log/as-built/504-angular.md`), whose `SchedulerController` is the runtime.

```html
<div hamurSchedulerRoot [events]="events" (eventChange)="onEventChange($event)">
  <h2 hamurSchedulerHeading></h2>
  <button hamurSchedulerPrevButton>
    <svg aria-hidden="true"><!-- icon --></svg>
  </button>
  <button hamurSchedulerTodayButton>Today</button>
  <button hamurSchedulerNextButton>
    <svg aria-hidden="true"><!-- icon --></svg>
  </button>
  <div hamurSchedulerGrid>
    <ng-template hamurSchedulerGridContent let-grid>
      <div hamurSchedulerGridBody>
        @for (row of grid.rows; track row.time) {
        <div hamurSchedulerGridRow>
          <div hamurSchedulerRowHeader [time]="row.hourStart ? row.time : undefined"></div>
          @for (slot of row.slots; track slot.start) {
          <div hamurSchedulerSlot [start]="slot.start">
            @for (segment of slot.events; track segment.id) {
            <div hamurSchedulerEvent [event]="byId[segment.id]" [segment]="segment">…</div>
            <button
              hamurSchedulerMoveHandle
              [event]="byId[segment.id]"
              [segment]="segment"
            ></button>
            }
          </div>
          }
        </div>
        }
      </div>
    </ng-template>
  </div>
</div>
```

- The Grid's and the Agenda's content is a function of their model (the mirror's children
  functions): an `<ng-template hamurSchedulerGridContent let-grid>` (`SchedulerGridData`) or
  `<ng-template hamurSchedulerAgendaContent let-agenda>` (`SchedulerAgendaData`) inside them, the
  directive's `data()` signal (`#grid="hamurSchedulerGrid"`), or a `children` input that takes the
  function itself, as Calendar's Grid.
- `view`, `date` and `value` are inputs with `defaultView`, `defaultDate` and `defaultValue`;
  `viewChange`, `dateChange`, `valueChange` and `eventChange` emit `{ value, details }` (for
  `eventChange`, `value` is the `SchedulerEventChange`). A canceled change keeps the state.
- The Event's `action` output emits the details of a click, Enter or Space.
- `actionsRef` is an input (`{ current: null }`) that receives the ten actions of row 65.
- The status region is a `div` appended inside the Root after its content (`afterContent`), as
  Clipboard's. The controller syncs after every render.
- The Heading, the HeaderCell, the RowHeader and the AgendaHeading write their default text (and
  `<time>`) only when the template gives them no content of their own. `Empty` takes its host out
  of the document while the range has events (`useHostPresence`).
- The GridHeader, GridBody and GridRow are the primitive's own slots (`hamurSchedulerGridHeader`,
  `GridBody`, `GridRow`): the first two tell the RowHeaders inside them their section, an Agenda the
  Events inside it that they are in it, and an AgendaDay its AgendaHeading its date and heading id.
  The navigation buttons are named by the text of their template content until bound and by the
  observed text after (`observeTriggerText`); an `aria-label` or `aria-labelledby` written on them
  wins. A part outside a Root warns and throws `Scheduler.<Part> is rendered outside
  Scheduler.Root`.
- The members that were not inputs, outputs, `state()`, `controller`, `data()` or a documented
  handle are gone (decision 169, `BREAKING.md`): `SchedulerRoot.snapshot`, `interaction`,
  `headingId`, `idPrefix`, `resolvedLabels`, `rtl`, `model` and `tabStop`, `SchedulerAgendaDay.day`,
  `headingId` and `headingIdOverride`.

### Segment Group

Not in upstream: decision 62 in `docs/design/log/segment-group.md` and
`tests/ui/src/segment-group` are the spec. A single-choice bar of segments with a
pill that follows the checked one, generated over dom's `segmentGroupPrimitive` (the Root and the
Indicator, `src/segment-group/parts/`) and `segmentGroupItemPrimitive` (the Item,
`src/segment-group/item/`), the primitives of RadioGroup and Radio extended
(`bun scripts/ui/gen-parts.ts segment-group|segment-group-item --framework angular`; the hooks are
`segmentGroupParts.ts`; BN-530, `docs/design/log/as-built/530-angular.md`).

```html
<div
  hamurSegmentGroupRoot
  aria-label="View"
  name="view"
  defaultValue="week"
  (valueChange)="onValueChange($event)"
>
  <span hamurSegmentGroupIndicator></span>
  <span hamurSegmentGroupItem value="day">Day</span>
  <span hamurSegmentGroupItem value="week">Week</span>
  <span hamurSegmentGroupItem value="month">Month</span>
</div>
```

- `hamurSegmentGroupRoot` takes RadioGroup's inputs (`value`, `defaultValue`, `disabled`, `readOnly`,
  `required`, `name`, `form`, `id`, `inputRef`) and `valueChange` (`{ value, details }`), and
  `hamurSegmentGroupItem` Radio's (`nativeButton` too); `orientation` is the Root's own input. The
  Root is RadioGroup's hook on `segmentGroupPrimitive` (`injectRadioGroup`), the Item Radio's
  (`injectRadioRoot`) on `segmentGroupItemPrimitive`, which links the Root as its group; an Item
  outside a Root throws `SegmentGroupRootContext is missing`. The Root's `group`, `direction`,
  `checkedValue`, `controller`, `snapshot` and `registerItem` and the Item's `radio` members are
  gone (decision 117).
- `className` and `styleFn` are the segment parts' own inputs: their state adds `value` and
  `orientation` to Radio Group's, and `orientation` to Radio's.
- The Indicator renders nothing while no segment is checked (a comment stays in its place) and
  takes the six `--active-segment-*` variables, `data-activation-direction` and `data-resizing`.
- The warning for `value` without a handler reads whether `valueChange` has a listener: a template
  that binds `[value]` without `(valueChange)` or `readOnly` gets it.

### MediaPlayer

Not in upstream: decision 64 in `docs/design/log/media-player.md` and
`tests/ui/src/media-player` are the spec. Controls bound to the app's own `<video>`
or `<audio>`, generated over dom's `mediaPlayerPrimitive` (BN-537): `bun scripts/ui/gen-parts.ts
media-player --framework angular` (the hooks are `src/media-player/mediaPlayerParts.ts`, the event
types `types.ts`); Seek and Volume are Slider's Root. They still
declare Slider's `value`, `defaultValue`, `min`, `max`, `name`, `form` and `format` (an Angular
subclass cannot remove an inherited input), but ignore them: the hidden range input has no `name`
or `form`, and the value text is the media's.

The Time ignores the content of its `<time>` host: it replaces it with its own two spans, as the other packages do (decision 179, BN-608).

```html
<div hamurMediaPlayerRoot (playingChange)="onPlayingChange($event)">
  <video hamurMediaPlayerMedia src="talk.mp4">
    <track id="en" kind="captions" srclang="en" label="English" src="en.vtt" />
  </video>
  <div hamurMediaPlayerControls>
    <button hamurMediaPlayerPlayButton>
      <svg><!-- icon --></svg>
    </button>
    <div hamurMediaPlayerSeek>
      <div hamurMediaPlayerSeekControl>
        <div hamurMediaPlayerSeekTrack>
          <div hamurMediaPlayerSeekBuffered></div>
          <div hamurMediaPlayerSeekIndicator></div>
          <div hamurMediaPlayerSeekThumb></div>
        </div>
      </div>
    </div>
    <time hamurMediaPlayerTime></time>
    <time hamurMediaPlayerTime type="duration"></time>
    <button hamurMediaPlayerMuteButton>
      <svg><!-- icon --></svg>
    </button>
    <div hamurMediaPlayerVolume>
      <div hamurMediaPlayerVolumeControl>
        <div hamurMediaPlayerVolumeTrack>
          <div hamurMediaPlayerVolumeIndicator></div>
          <div hamurMediaPlayerVolumeThumb></div>
        </div>
      </div>
    </div>
    <button hamurMediaPlayerCaptionsButton>
      <svg><!-- icon --></svg>
    </button>
    <button hamurMediaPlayerFullscreenButton>
      <svg><!-- icon --></svg>
    </button>
  </div>
  <div hamurMediaPlayerError></div>
</div>
```

- Every callback is an output named without `on` that emits `{ <name>: value, details }`:
  `volumeChange` (`{ volume, details }`), `mutedChange`, `playbackRateChange`, `textTrackChange`,
  `textTracksChange`, `playingChange`, `currentTimeChange`, `fullscreenChange`,
  `pictureInPictureChange`, `durationChange`; `playError` and `error` emit `{ error, details }`.
  The `duration` option is the `fallbackDuration` input, because beside `durationChange` an input
  named `duration` would accept `[(duration)]`, which would set it to that event object.
  `error` is also the name of a DOM event; media `error` events do not bubble to the Root.
- `actionsRef` is an input (`{ current: null }`) that receives the actions.
- `MediaPlayerSeek` and `MediaPlayerVolume` subclass `SliderRoot` and provide Slider's primitive
  (`providePrimitive(sliderPrimitive)`), so Slider's parts work inside them; what they own (the value,
  the range, `disabled`, the callbacks) is given to the Root's hook with `wrap` (`slider/sliderParts.ts`). The Seek's and Volume's Control, Track and Indicator are `SliderControl`,
  `SliderTrack` and `SliderIndicator`, which also match `hamurMediaPlayerSeekControl`,
  `hamurMediaPlayerVolumeControl` and so on. Slider's `value`, `defaultValue`, `min` and `max`
  inputs are still declared on them and ignored: the media gives those values.
- `MediaPlayerSeekThumb` and `MediaPlayerVolumeThumb` subclass `SliderThumb`.
- `MediaPlayerTime` writes its two spans after the content. `MediaPlayerError` is taken out of the
  document while there is no error (`useHostPresence`, with a `<!--MediaPlayerError-->` comment),
  and shows the label of the error unless the template gives it content of its own.
- The status region is appended inside the Root after its content, as its last child. The Root's
  `snapshot` signal is the controller's snapshot and `controller` the `MediaPlayerController`; a
  SeekButton's `amount` is the seconds a press seeks by.
- The Root's shortcuts are a `keydown` listener on the Root, so a `(keydown)` on the Root or on a
  control that calls `event.preventBaseUIHandler()` replaces a shortcut.

### MentionInput

Not in upstream: decision 66 in `docs/design/log/mention-input.md` and
`tests/ui/src/mention-input` are the spec. A text field that suggests items after a
trigger character, generated over `mentionInputPrimitive` (BN-513), which runs on the Combobox
runtime with `mentionInputKind`: `bun scripts/ui/gen-parts.ts mention-input --framework angular`
(the hooks are `src/mention-input/mentionInputParts.ts`, the event types `types.ts`).

```html
<ng-container hamurMentionInputRoot [items]="people" (valueChange)="onValueChange($event)">
  <textarea hamurMentionInputInput aria-label="Comment"></textarea>
  <ng-template hamurMentionInputPortal>
    <div hamurMentionInputPositioner>
      <div hamurMentionInputPopup>
        <div hamurMentionInputList aria-label="People">
          <ng-template hamurMentionInputCollection let-person>
            <div hamurMentionInputItem [value]="person">{{ person.label }}</div>
          </ng-template>
        </div>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- The Root renders no element: apply it to an `ng-container`. The status region is the primitive's
  `status` slot, an element the Root's hook makes and inserts after its content and the Combobox's
  hidden input, as the Root's last sibling.
- `MentionInputRoot`, `MentionInputInput` and `MentionInputPositioner` are generated; the other
  parts are the Combobox's directives (`ComboboxPortal`, `ComboboxPopup`, and so on), which answer to
  `hamurMentionInput*` selectors too as the Autocomplete's do, exported under the Mention Input's
  names (`MentionInputPortal` is `ComboboxPortal`). `imports: [MentionInput]` brings in all fourteen.
- The Root's hook is the Combobox's `injectKindRoot` over `mentionInputKind` (its Field link, hidden
  inputs and optimistic `value`, as React's `comboboxRootCapability(mentionInputKind)`), with the
  callbacks the template gave (`itemToInsertText`, `itemToStringValue`, `queryChange`) and no
  `inputRef` for the hidden input; the Root's `inputRef` is the text field's, which the Input reads.
- Every callback is an output named without `on`: `valueChange` (`{ value, details }`),
  `queryChange` (`{ query, details }`), `itemInsert` (`{ value, details }`; `details.cancel()`
  inserts nothing), `openChange` (`{ open, details }`), `openChangeComplete` (`boolean`) and
  `itemHighlighted` (`{ value, details }`). `value` is controlled while it is defined.
- `actionsRef` is an input (`{ current: null }`) that receives `close`, `unmount` and
  `insertTrigger` (the kind's `setup` adds the controller's actions beside the popup's).
- The Input goes on a `textarea`, or on an `input` for a single line (`role="combobox"`). Its
  `value` property follows the text the Root holds; a textarea's first value is also its text, as
  React renders it, so the server markup holds it, and the `value` attribute is left off a textarea.
  Its keys, focus, blur and composition handling are the primitive's `input` slot.
- Every part's state carries the Root's under its own (the primitive's slots do), so `className` and
  `styleFn` functions receive it. The Positioner is aligned to `start` (the hook's `defaults`, which
  `injectPopupPart` merges under `provideDefaultInputs`), carries `dir`, and is anchored by the
  kind's `detached` hook at the trigger character; the Popup's focus manager is never modal.

### TokenField

Not in upstream. A field of text and tokens that suggests items after a trigger character,
generated over `tokenFieldPrimitive`: `bun scripts/ui/gen-parts.ts token-field --framework angular`
(the hooks are `src/token-field/tokenFieldParts.ts`, the event types `types.ts`).

```html
<ng-container hamurTokenFieldRoot name="message" (valueChange)="onValueChange($event)">
  <div hamurTokenFieldInput aria-label="Message"></div>
  <!-- the popup parts, as the Mention Input's -->
</ng-container>
```

- `onSubmit` is a function input, not an output: with it, Enter submits and Shift+Enter breaks the
  line.
- The Root renders a hidden `<textarea>` and two status regions after itself.

### PhoneInput

Not in upstream: the decision of `docs/design/log/phone-input-research.md` and
`tests/ui/src/phone-input` are the spec. A phone number input with a country picker, generated
over `phoneInputPrimitive`, which runs the picker on the Combobox runtime with `phoneInputKind` and
edits the number through Masked Input's formatted-input controller:
`bun scripts/ui/gen-parts.ts phone-input --framework angular` (the hooks are
`src/phone-input/phoneInputParts.ts`, the event types `types.ts`).

```html
<div hamurPhoneInputRoot name="phone" [metadata]="metadata" (valueChange)="onValueChange($event)">
  <button hamurPhoneInputTrigger aria-label="Country">
    <span hamurPhoneInputFlag></span>
    <span hamurPhoneInputCallingCode></span>
    <span hamurPhoneInputIcon></span>
  </button>
  <input hamurPhoneInputInput aria-label="Phone" />
  <ng-template hamurPhoneInputPortal>
    <div hamurPhoneInputPositioner>
      <div hamurPhoneInputPopup>
        <input hamurPhoneInputSearch aria-label="Search countries" />
        <div hamurPhoneInputEmpty>No country found</div>
        <div hamurPhoneInputList>
          <ng-template hamurPhoneInputCollection let-region>
            <div hamurPhoneInputItem [value]="region">
              <span hamurPhoneInputFlag></span>{{ region }}<span hamurPhoneInputCallingCode></span>
            </div>
          </ng-template>
        </div>
      </div>
    </div>
  </ng-template>
</div>
```

- The Root is a group element (`role="group"`, named by its Field's label). The hidden input of the
  number (`valueInput`, the one the Field validates, which `inputRef` receives) and, with
  `countryName`, the one of the region (`countryInput`) are elements the Root's hook makes and
  appends as its last children.
- `PhoneInputRoot`, `PhoneInputTrigger`, `PhoneInputInput`, `PhoneInputValue`, `PhoneInputFlag`
  and `PhoneInputCallingCode` are generated; the picker's parts are the Combobox's directives, which
  answer to `hamurPhoneInput*` selectors too, exported under the Phone Input's names
  (`PhoneInputPortal` is `ComboboxPortal`, `PhoneInputSearch` is `ComboboxInput`,
  `PhoneInputCollection` renders the filtered regions). `imports: [PhoneInput]` brings in all twenty.
- The Root's hook gives the popup the Combobox's renderer (`injectKindRenderer`, which
  `injectKindRoot` uses too) and the Combobox's root context; the Field's link is the Input's
  (`injectFormControl` on the `control` slot), so the Field's focus is the Input's.
- Every callback is an output named without `on`: `valueChange` (`{ value, details }`, E.164),
  `countryChange` (`{ country, details }`) and `valueInvalid` (`{ value, details }`). `value` and
  `country` are controlled while they are defined. `loadMetadata` and `getCountryName` are inputs.
  `formatPhoneInput`, `parsePhoneInput` and `getPhoneInputCountries` come from the entry.
- The Input starts with the text the controller formats and the caret after it; the controller
  writes every later text. The Value shows the country's name (or `placeholder`), the Flag its flag
  and the CallingCode its `+code`, unless the template gives content of its own; inside an Item, the
  Flag and the CallingCode show the item's region.

### Listbox

An always visible list of options, generated over `listboxPrimitive`
(`bun scripts/ui/gen-parts.ts listbox --framework angular`; the hooks are `src/listbox/listboxParts.ts`).
`Listbox` is `[ListboxRoot, ListboxItem, ListboxItemIndicator, ListboxItemText, ListboxGroup,
ListboxGroupLabel, ListboxSeparator, ListboxEmpty]`.

- `valueChange` and `itemHighlighted` emit `{ value, details }`; `highlightChange` emits the
  highlighted value alone (`null` when focus leaves). `isItemEqualToValue`, `itemToStringValue`,
  `itemToStringLabel` and `isItemDisabled` are inputs.
- The hidden inputs are siblings of the list (`src/internals/hiddenInputs.ts`); an item has an `id`
  only when it is given one; an indicator without content shows a check mark.
- `ListboxRoot.controller` is the primitive's `ListboxController`, read when first used, and
  `ListboxRoot.context`, `ListboxItem.context` and `ListboxGroup.context` are views over the
  instance. `ListboxRoot.composite` is gone (decision 98, `BREAKING.md`).
- Transfer List's List and Item host `hamurListboxRoot` and `hamurListboxItem`; the hooks read their
  `LISTBOX_OVERRIDES` and `LISTBOX_ITEM_OVERRIDES`.

### Select

Generated over `selectPrimitive` (`bun scripts/ui/gen-parts.ts select --framework angular`; the hooks
are `src/select/selectParts.ts`). The Root is `<ng-container hamurSelectRoot>`; `Select` is every
part, `SelectSeparator` included (the Separator stands alone and has no root, as upstream's). The
two scroll arrows are generated from their own slots (`scrollUpArrow`, `scrollDownArrow`).

- `valueChange` emits `{ value, details }`, `openChange` `{ open, details }` and
  `openChangeComplete` the open state. `itemToStringLabel`, `itemToStringValue`,
  `isItemEqualToValue` and `isItemDisabled` are inputs, and so is `inputRef` (the hidden input,
  `src/internals/hiddenInputs.ts`, which also takes the browser's autofill).
- `SelectStore` is a type (the popup's store, `root.store`); `SelectRoot.currentValue` is the value.
  `SelectRoot.context` (`store`, `selection`), `SelectItem.context` (`value`, `selected`,
  `highlighted`, `disabled`) and `SelectGroup.context` are views over the instance. What the
  store and the item context lost is decision 98 (`BREAKING.md`).
- An Icon without content shows `▼`, on the server too; an
  Item Indicator shows a check mark and a Scroll Arrow its triangle, on the server too.
- A closed Select keeps its items in the document, hidden, once it has opened or had focus.
- A part with `present` that exits (the Select Arrow, a scroll arrow) keeps its element here; the
  primitive's presence binding removes its `data-ending-style` on unbind, so it is not there when the
  part shows again.
- `Select.Value` takes `children` (a function or content) and `placeholder` as inputs, or the
  content of its element.

### Transfer List

Not in upstream: decision 65 in `docs/design/log/transfer-list.md` and
`tests/ui/src/transfer-list` are the spec. Two multi-select Listboxes and the
Actions that move items between them, generated over dom's `transferListPrimitive` and
`transferListListPrimitive` (`bun scripts/ui/gen-parts.ts transfer-list --framework angular` and
`transfer-list-list`: `src/transfer-list/parts/` and `src/transfer-list/list/`; the hooks are
`src/transfer-list/transferListParts.ts`; BN-521, `docs/design/log/as-built/521-angular.md`).

```html
<div
  hamurTransferListRoot
  aria-label="Upgrades"
  name="upgrades"
  [items]="items"
  (valueChange)="onValueChange($event)"
>
  <div hamurTransferListSource>
    <div hamurTransferListLabel>Available</div>
    <input hamurTransferListFilter aria-label="Filter available" />
    <div hamurTransferListList #source="hamurTransferListList">
      @for (item of source.shown(); track item) {
      <div hamurTransferListItem [value]="item">
        <div hamurTransferListItemText>{{ item }}</div>
      </div>
      }
    </div>
    <div hamurTransferListEmpty>No items available</div>
  </div>
  <button hamurTransferListAction action="moveToTarget">Add</button>
  <button hamurTransferListAction action="moveToSource">Remove</button>
  <div hamurTransferListTarget>…the same parts…</div>
</div>
```

- `hamurTransferListList` is a listbox of its own (`transferListListPrimitive`, the listbox
  engine) that the Root gives its side; `orientation`, `loopFocus`, `virtualized`,
  `highlightedValue`, `highlightChange` and `itemHighlighted` are its own inputs and outputs, and
  so are `selection`, `defaultSelection` and `selectionChange` (`{ value, details }`). A hidden
  input follows the List, as a Listbox renders one. `value` and `index` are the Item's inputs.
- A directive cannot render its children from a function: render an Item for each entry of the
  List's `shown()` signal (the side's items that the Filter keeps, in order), as above.
- `hamurTransferListFilter` is an `input` whose `value`, `defaultValue` and `valueChange` are the
  query's; it is not a Field control, and `name`, `disabled` and `autoFocus` are the element's
  own attributes.
- `actionsRef` receives `{ move }`. The hidden inputs and the `role="status"` region are appended
  inside the Root, in that order.
- An Action rendered together with another part on its element (`hamurToolbarButton`) keeps its
  own `aria-disabled` (`"true"` while its action does not apply, else `"false"`, as React's): the
  Action sets it after each render.
- The Filter's `disabled` input, when set, wins over the Root's `disabled`, as React's prop does.
- The warnings for `value` and `selection` without a handler read whether `valueChange` and
  `selectionChange` have a listener.
- Gone (decision 173, `BREAKING.md`): `TransferListRoot.controller`, `.snapshot`, `.isDisabled`,
  `.currentValue`, `.lists`, `.filters`, `.invalid`, `.registerList()` and `.registerFilter()`;
  `TransferListList.root`, `.sideContext`, `.listbox`, `.side`, `.currentSelection`,
  `.setSelection()` and `.extraState`; `TransferListItem.root`, `.side`, `.item` and
  `.extraState`; the Filter's `name` and `autoFocus` inputs (the element's own attributes); the types
  `TransferListListHandle` and `TransferListFilterHandle`.

### Sortable List

Not in upstream: decision 72 in `docs/design/log/sortable-list.md` and
`tests/ui/src/sortable-list` are the spec. A list the user reorders with a Handle
(keys, click or drag) or MoveButtons, generated over dom's `sortableListPrimitive`
(`bun scripts/ui/gen-parts.ts sortable-list --framework angular`: `src/sortable-list/parts/`; the
hooks are `src/sortable-list/sortableListParts.ts`; BN-518, `docs/design/log/as-built/518-angular.md`).

```html
<div
  hamurSortableListRoot
  name="fruits"
  [defaultValue]="fruits"
  (valueChange)="onValueChange($event)"
>
  <ol hamurSortableListList #list="hamurSortableListList" aria-label="Fruits">
    @for (fruit of list.items(); track fruit) {
    <li hamurSortableListItem [value]="fruit">
      <button hamurSortableListHandle><svg aria-hidden="true">…</svg></button>
      <span>{{ fruit }}</span>
      <button hamurSortableListMoveButton to="previous">…</button>
      <button hamurSortableListMoveButton to="next">…</button>
    </li>
    }
  </ol>
</div>
```

- A directive cannot render its children from a function: render an Item for each entry of the
  List's `items()` signal (the Root's value, in order), tracked by the item, as above. The design
  chapter's `ng-template[hamurSortableListItemTemplate]` is not built.
- `valueChange` emits `{ value, details }` once per committed move; `details` carries `item`,
  `from` and `to`. `actionsRef` receives `{ move, cancel }`, and the same object is `actions` on
  the exported instance (`#root="hamurSortableListRoot"`).
- `aria-label`, `aria-labelledby` and (Handle) `aria-describedby` written on a Handle or a
  MoveButton, or bound through the inputs of those names (`[aria-label]`), name it; without them
  the names come from `labels`. A Handle with visible text and a name from `labels.handle` warns.
- The instructions, the `role="status"` region, one hidden input per item and the validation input
  the Field focuses are the Root's last children, in that order, as React's. An Item mutes the
  Field and the Fieldset for what it holds, as React's Root does for its children, so a nested
  Sortable List or a control in an Item takes no part in the outer Field.
- Gone (decision 161, `BREAKING.md`): `SortableListRoot.field`, `.labelable`, `.currentValue`,
  `.view`, `.instructions` and `.instructionsId`. `controller`, `state()`, `isDisabled` and
  `actions` stay.

### JSON Tree View

Not in upstream: decision 73 in `docs/design/log/json-tree-view.md` and
`tests/ui/src/json-tree-view` are the spec. A read-only tree of one JSON value on
dom's `jsonTreeViewPrimitive` (`bun scripts/ui/gen-parts.ts json-tree-view --framework angular`:
`src/json-tree-view/parts/`; the hooks are `src/json-tree-view/jsonTreeViewParts.ts`, the row
template and the Group `src/json-tree-view/rowParts.ts`; BN-519,
`docs/design/log/as-built/519-angular.md`): objects and arrays open and close, primitives show
their type, and Ctrl/Cmd+C copies the focused item.

```html
<div
  hamurJsonTreeViewRoot
  [value]="response"
  [query]="query"
  aria-label="Response"
  (itemCopy)="onCopy($event)"
>
  <ng-template hamurJsonTreeViewItemTemplate let-node>
    <div hamurJsonTreeViewItem [node]="node">
      <div hamurJsonTreeViewItemContent>
        <span hamurJsonTreeViewItemToggle></span>
        <bdi hamurJsonTreeViewKey></bdi>: <bdi hamurJsonTreeViewValue></bdi>
        <span hamurJsonTreeViewCount></span>
      </div>
      <div hamurJsonTreeViewGroup></div>
    </div>
  </ng-template>
</div>
```

- Eight parts (`Root`, `Item`, `ItemContent`, `ItemToggle`, `Key`, `Value`, `Count`, `Group`) and the
  row template `ng-template[hamurJsonTreeViewItemTemplate]` with `let-node`. The Root renders the
  template for each top-level node, each Group for its members, so the template calls itself
  through the Group. `ItemContent` and `ItemToggle` are the primitive's own directives under
  `hamurJsonTreeViewItemContent` and `hamurJsonTreeViewItemToggle`; the Group extends Tree's
  (`hamurTreeGroup`, with the members rendered from the template).
- The Root renders the Empty element itself (`labels.noMatches`) as its last child, and inserts the
  status region and the hidden type descriptions after itself as its next siblings.
- Outputs: `expandedChange` (`{ value, details }`), `itemCopy`, `highlightChange` (the node, or
  `null` once it is no longer rendered; focus leaving the tree keeps the last node) and
  `matchCountChange`. Inputs are React's props: `value`, `expanded`, `defaultExpanded`,
  `defaultExpandedDepth`, `sortKeys`, `rangeThreshold`, `query`, `queryTarget`, `copyable`,
  `getCopyText`, `virtualized`, `loopFocus`, `labels`.
- `Key`, `Value` and `Count` write their own text (a `mark` around the query's matches in Key and
  Value); content written in them is replaced. A node's `aria-describedby` written on the Item is
  kept, with the type's description added.
- `virtualized`: the Root creates the Virtualizer itself, inside its element, and renders the row
  template (`ng-template[hamurJsonTreeViewItemTemplate]`) for the rows in the window only. It
  scrolls the Root's nearest scrollable ancestor, so give the Root a height and `overflow: auto`
  (`<div hamurJsonTreeViewRoot [virtualized]="true">`). No `hamurVirtualizer` is placed by the app.
  The rows are flat: `hamurJsonTreeViewGroup` renders nothing (its element is taken out).
- An Item whose `node` is missing warns and does not register.
- `itemHighlighted` (`{ value, details }`, virtualized only): navigation is about to focus the row of
  the node id `value` at `details.index`, which may not be mounted (the primitive's
  `onItemHighlighted`).
- Gone (decision 161, `BREAKING.md`): `JsonTreeViewRoot.tree`, `.itemNodes`, `.context` and `.virtualizerChannel`,
  and the inputs the Item inherited from Tree's Item (`value`, `label`, `disabled`, `selectable`,
  `expandable`, `active`, `index`: the node gives them).

### Infinite Scroll

Not in upstream: decision 75 in `docs/design/log/infinite-scroll.md` and
`tests/ui/src/infinite-scroll` are the spec. A stream of content that loads more at
its end, and optionally at its start, as the user reaches it. The parts are generated over dom's
`infiniteScrollPrimitive` (`infinite-scroll/parts/`), with `infinite-scroll/infiniteScrollParts.ts`
for what the renderer adds. The members that were not inputs, outputs, `state()` or `actions` are
gone (decision 153, `BREAKING.md`): `InfiniteScrollRoot.controller`, `sideState()`, `isLoading`,
`isDisabled`, `setSize`, `currentIndex` and `articlesChanged()`.

```html
<div
  hamurInfiniteScrollRoot
  #scroll="hamurInfiniteScrollRoot"
  [hasMore]="hasMore()"
  [loading]="loading()"
  [onLoadMore]="loadMore"
>
  <div hamurInfiniteScrollFeed aria-label="Posts">
    @for (post of posts(); track post.id; let index = $index) {
    <article hamurInfiniteScrollArticle [index]="index" [attr.aria-labelledby]="'title-' + post.id">
      <h3 [id]="'title-' + post.id">{{ post.title }}</h3>
    </article>
    }
  </div>
  <div hamurInfiniteScrollSentinel>
    <div hamurInfiniteScrollLoading>Loading</div>
    <div hamurInfiniteScrollError>Could not load</div>
    <div hamurInfiniteScrollEnd>No more posts</div>
    <button hamurInfiniteScrollTrigger>Load more</button>
  </div>
</div>
```

- `onLoadMore` is an input holding a function, since an output cannot return the promise the
  Root reads. `loading`, `error`, `loadingStart` and `errorStart` are optional inputs: omitted, they
  are derived from the promise.
- `actionsRef` receives `{ loadMore, reset }`, and the same object is `actions` on the exported
  instance (`#scroll="hamurInfiniteScrollRoot"`).
- Loading, Error and End are in the document only while their side is in that state, and a Trigger
  only while its side has more: the host is taken out and a comment (`<!--Infinite-scrollTrigger-->`,
  upstream has none) stays in its place. Inside a Sentinel they take its `side`. A Trigger that is
  focused when its side ends tells the controller before it leaves the document, so focus goes to
  an Article.
- The `role="status"` region is appended inside the Root, after its children.
- The Feed's focus and key handlers are `focusin` and `focusout` listeners, as React's `onFocus`
  and `onBlur` bubble.

### Overflow List

Not in upstream: decision 76 in `docs/design/log/overflow-list.md` and
`tests/ui/src/overflow-list` are the spec. A row that shows as many Items as fit on
one line and hides the rest behind an Indicator, on dom's `overflowListPrimitive`.

```html
<div
  hamurOverflowListRoot
  #list="hamurOverflowListRoot"
  [onHiddenItemsChange]="onHiddenItemsChange"
>
  @for (action of actions(); track action.id) {
  <button hamurOverflowListItem [value]="action.id" type="button">{{ action.label }}</button>
  }
  <div hamurOverflowListIndicator #indicator="hamurOverflowListIndicator">
    <button type="button" [attr.aria-label]="indicator.state().label">
      +{{ indicator.state().hiddenCount }}
    </button>
  </div>
</div>
```

- `HiddenItems` has no directive: `hiddenItems()` on the exported Root instance is a signal of
  `{ value, index }` in DOM order, used with `@for`. The Indicator's `state()` is
  `{ hiddenCount, label }`.
- `onHiddenItemsChange` is an input holding a function, as Infinite Scroll's `onLoadMore` is.
- `actionsRef` receives `{ measure }`, and the same object is `actions` on the exported Root
  instance.
- The Root writes no role and its Items no tag: put the directives on a toolbar, a tab list or a
  breadcrumb list (`<div hamurTabsList hamurOverflowListRoot>` with `<button hamurTabsTab
  hamurOverflowListItem>`), or on a `div`.
- A change reaches the DOM in the change detection the generic renderer's signal write schedules
  (the Root no longer calls `ApplicationRef.tick()` itself); the "before paint" checks of the
  neutral suite pass in Chromium.
- Since BN-535 the parts are generated over dom's `overflowListPrimitive` (`src/overflow-list/parts`,
  `bun scripts/ui/gen-parts.ts overflow-list --framework angular`); `overflowListParts.ts` holds what the
  renderer adds (`onHiddenItemsChange` as an input, `hiddenItems()`, `actions`, the layout check
  after each render and the prehydration script). Decision 121: `OverflowListRoot.controller`,
  `version`, `renderRevision`, `marked` and `noteRender()` are gone; see `BREAKING.md`.
- `renderBeforeHydration` appends the inline script as the Root's last child on the server; the
  render that hydrates keeps it, as Slider's does.

### Visually Hidden

Not in upstream: decision 77 in `docs/design/log/visually-hidden.md` and
`tests/ui/src/visually-hidden` are the spec. An attribute directive that hides its
host from sight and layout and keeps it in the accessibility tree, generated over `visuallyHiddenPrimitive`
(`src/visually-hidden/parts/`; BN-524, `docs/design/log/as-built/524-angular.md`).

```html
<button type="button">
  <svg aria-hidden="true">...</svg>
  <span hamurVisuallyHidden>Settings</span>
</button>
```

- Apply `[hamurVisuallyHidden]` to any element (`<h2 hamurVisuallyHidden>`, `<input hamurVisuallyHidden>`
  behind a visible stand-in); there is no `render` input. `className` and `styleFn` take functions of
  the empty state, and the app's `styleFn` is merged over the hidden style.
- The package exports `visuallyHiddenStyle` (a frozen object, for `[style]`) and
  `visuallyHiddenCssText` (the same declarations as one string, for a stylesheet class).
- The host is positioned `absolute` at its static position: a scroll container that is not
  positioned does not clip it, so give the container `position: relative`.

### Skip Nav Link

Not in upstream: decision 78 in `docs/design/log/skip-nav-link.md` and
`tests/ui/src/skip-nav-link` are the spec. An attribute directive for an `a` that is
hidden until it has focus (or a pointer is pressed on it) and moves the focus to the main content
when it is activated, generated over `skipNavLinkPrimitive` (`src/skip-nav-link/parts/`, the hook in
`skipNavLinkParts.ts`; BN-524).

```html
<a hamurSkipNavLink>Skip to main content</a>
<header>...</header>
<main id="main-content">...</main>
```

- `[targetId]` is the `id` of the element that receives focus (default `'main-content'`). The host
  is the element: there is no `render` input. `className` and `styleFn` take functions of
  `{ revealed }`; `data-revealed` is set while the link is shown, and the app's `styleFn` is merged
  over the hidden style.
- The part writes `href="#<targetId>"` itself: an `href` or `[attr.href]` on the host is removed and
  replaced. A plain primary click is handled by script (focus the target, give it `tabindex="-1"`
  until it blurs, scroll it to the start) and prevented, so a `<base href>` or the router never
  turns `#main-content` into another page. A missing or unfocusable target warns in development and
  leaves the click to the browser.
- The app's `(click)` runs before the part's handling. It can call `event.preventDefault()` or
  `event.preventBaseUIHandler()` to take over the activation.

### Live Announcer

Not in upstream: decision 79 in `docs/design/log/live-announcer.md` and
`tests/ui/src/live-announcer` are the spec. An attribute directive for a `div` that
holds a visually hidden polite and assertive live region, which `announce()` writes into, on core's
`liveAnnouncerPrimitive` (`src/live-announcer/parts/`; BN-525) and dom's `announce()`.

```html
<div hamurLiveAnnouncer></div>
```

```ts
import { announce } from '@hamur/ui-angular'

announce('Saved')
announce('Upload failed', { politeness: 'assertive' })
```

- The directive creates the two regions itself and adds them to the host (`role="status"`, then
  `role="alert"`, both `aria-live` and `aria-atomic`), on the server and in the browser; no
  framework writes the text, `announce()` does. A host element's own content is not removed (a
  directive cannot remove its host's template nodes): leave it empty, the regions come before it.
  Registration happens in the browser after the first render, and at destroy the regions are removed.
- The host is the element: there is no `render` input. `className` and `styleFn` take functions of
  the empty state; the app's `styleFn` is merged over the hidden style.
- `announce` is exported next to the directive, from `@hamur/ui-angular`: a plain function, not
  a service, callable from a handler, an effect or async code. Put one `[hamurLiveAnnouncer]` near
  the root of the app (and another inside a native `showModal()` dialog).

### Presence

Not in upstream: decision 86 in `docs/design/log/presence.md` and
`tests/ui/src/presence` are the spec. An attribute directive on the app's own
element, on dom's `presencePrimitive`; its file is generated (`bun scripts/ui/gen-parts.ts presence
--framework angular`).

```html
<div hamurPresence [present]="shown()" (presentChangeComplete)="done($event)" class="banner">
  Saved
</div>
```

- `present` is required. `keepMounted` keeps the element in the document, `hidden`, while not
  present. `presentChangeComplete` emits the boolean `present` once the enter or exit animation of
  a change has finished. `className` and `styleFn` take the state (`present`, `transitionStatus`).
- While absent the host is taken out of the document through `useHostPresence`, which leaves a
  `<!--PresencePresence-->` comment; its content (components, directives, queries) is still
  created, as for every Angular part. During an exit the same element stays with
  `data-ending-style` and `inert`, then leaves; entering again puts the same element back.
- The host is the element: there is no `render` input. The element's meaning is the app's.
- The runtime's element work (`inert`, the focus warning, the waits) runs from `watchProps`: for a
  binding that is `watching`, `bindSlot` adds a `write`-phase `afterRenderEffect` on the part's evaluation
  that calls `unbind.update` with a new object (a change of props keeps the props effect's call).

### Truncated Text

Not in upstream. `TruncatedText` is the array of Root, Text, Portal, Positioner, Popup and Arrow,
generated over dom's `truncatedTextPrimitive` (`bun scripts/ui/gen-parts.ts truncated-text
--framework angular`), with the hooks in `src/truncated-text/truncatedTextParts.ts`. An empty Text
shows its `text` input, which `truncate="middle"` needs; an empty Popup shows the whole string.

```html
<ng-container hamurTruncatedTextRoot truncate="middle">
  <span hamurTruncatedTextText [text]="path"></span>
  <ng-template hamurTruncatedTextPortal>
    <div hamurTruncatedTextPositioner>
      <div hamurTruncatedTextPopup></div>
    </div>
  </ng-template>
</ng-container>
```

### Popconfirm

Not in upstream: decision 87 in `docs/design/log/popconfirm.md` and
`tests/ui/src/popconfirm` are the spec. Popover's runtime with `Cancel` and `Confirm`
parts, on dom's `popconfirmPrimitive`; the parts are generated (`bun scripts/ui/gen-parts.ts popconfirm
--framework angular`, `src/popconfirm/parts/`). The selectors are `[hamurPopconfirmRoot]`,
`Trigger`, `Portal` (on an `ng-template`), `Positioner`, `Popup`, `Arrow`, `Title`, `Description`,
`Cancel` and `Confirm`; `createPopconfirmHandle()` and `PopconfirmHandle` as Popover's. There is no
Viewport, Backdrop or Close.

```html
<ng-container hamurPopconfirmRoot [onConfirm]="remove">
  <button hamurPopconfirmTrigger>Delete</button>
  <ng-template hamurPopconfirmPortal>
    <div hamurPopconfirmPositioner>
      <div hamurPopconfirmPopup>
        <h2 hamurPopconfirmTitle>Delete this row?</h2>
        <button hamurPopconfirmCancel>Cancel</button>
        <button hamurPopconfirmConfirm>Delete</button>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- `onConfirm` is an input (a function), not an output, so its return value reaches the runtime: a
  promise keeps the popup open and `data-pending` on the Popup, Cancel and Confirm until it
  settles. A synchronous throw propagates from the click listener to Angular's `ErrorHandler`; a
  rejected promise is never caught.
- The Trigger has no `openOnHover`, `delay` or `closeDelay` inputs (the primitive's Trigger does not
  declare them).
- A `render` function replacing Confirm is not reachable (a directive cannot replace its host);
  `data-pending` on the host carries the state.
- Cancel and Confirm go through the same generic part path as every other slot; the renderer has no
  rule for them.

### Spotlight

Not in upstream: decision 88 and its dated API of 2026-11-23 in `docs/design/log/spotlight.md` and
`tests/ui/src/spotlight` are the spec. A command palette, a modal dialog that holds
a search input and an inline list of commands, on dom's `spotlightPrimitive` (Dialog's runtime) and
`spotlightCommandPrimitive` (Autocomplete's). The Root, Trigger, Portal, Backdrop, Viewport, Popup,
Title, Description and Close are generated (`bun scripts/ui/gen-parts.ts spotlight --framework
angular`, `src/spotlight/parts/`) and Input, List, Group, GroupLabel, Item, Empty and Status are
generated from the command primitive (`spotlight-command`, `src/spotlight/list/`), their hooks the
Combobox's behind `injectSpotlightCommandPart`. Collection is `SpotlightCollection`, the Combobox's
directive extended with that check, and Separator is the Combobox's directive under a
`hamurSpotlight` selector. A part outside its Root throws Spotlight's error; the Trigger's check
(`injectSpotlightTriggerCheck`, the generator's `check`) runs before Dialog's in `ngOnInit`
(BN-610). `createSpotlightHandle()`
and `SpotlightHandle` are Dialog's handle with Spotlight's name in its messages. The namespace is
`Spotlight`, the list of the eighteen directives.

```html
<ng-container hamurSpotlightRoot [items]="commands" hotkey="Mod+K">
  <button hamurSpotlightTrigger>Open</button>
  <ng-template hamurSpotlightPortal>
    <div hamurSpotlightBackdrop></div>
    <div hamurSpotlightPopup>
      <h2 hamurSpotlightTitle>Command palette</h2>
      <input hamurSpotlightInput aria-label="Search commands" />
      <div hamurSpotlightList>
        <ng-template hamurSpotlightCollection let-group>
          <div hamurSpotlightGroup [items]="group.items">
            <div hamurSpotlightGroupLabel>{{ group.value }}</div>
            <ng-template hamurSpotlightCollection let-command>
              <div hamurSpotlightItem [value]="command" (click)="run(command)">
                {{ command.label }}
              </div>
            </ng-template>
          </div>
        </ng-template>
      </div>
      <button hamurSpotlightClose>Close</button>
    </div>
  </ng-template>
</ng-container>
```

- The command instance is made by the Popup, not by a part of its own: `injectSpotlightPopup` gives
  the Popup's providers the command primitive's root (`provideSpotlightCommand`) and calls
  `injectPopupPart(spotlightCommandPrimitive, null, ...)` with the options of dom's
  `createSpotlightCommandOptions`, read from the Root's instance. It mounts and unmounts with the
  Popup, and the Combobox parts inside find it through the Combobox family's token.
- The query is the Root's `value` (an input, with `defaultValue` and the `valueChange` output). It
  is cleared each time the palette opens, through `valueChange` with the reason `'none'`. Until the
  next change detection pass the value a change set counts as the option (`injectOptimistic`), on
  the Root and on the command instance, so keys typed back to back do not start from a stale value.
- `closeOnClick` is an input of Item (default `true`); an Item's own `(click)` runs before the
  palette closes with the reason `'item-press'`. `delay` is an input of Status (default `1000`);
  Status keeps its children out of the document until the query has settled, as Empty does while
  the list has items. Its `state()` is `{ count, settled }`.
- A part outside the Root throws `Base UI: SpotlightRootContext is missing.` and a Popup outside the
  Portal `Base UI: <Spotlight.Portal> is missing.`; a Trigger with neither a Root nor a handle
  names the Dialog family (`<Dialog.Root>`) in the renderer's message, as the Dialog Trigger does.
- The command parts outside the Popup behave as Autocomplete's outside its Root.

### Hotkeys

Not in upstream: decision 85 in `docs/design/log/hotkeys.md` and
`tests/ui/src/hotkeys` are the spec. A behaviour with no directive and no service:
`registerHotkey`, `matchesHotkey`, `isValidHotkey` and `getHotkeyKeys` (dom's and core's, with the
platform filled in), exported from `@hamur/ui-angular`.

```ts
import { DestroyRef, afterNextRender, inject } from '@angular/core'
import { registerHotkey } from '@hamur/ui-angular'

export class Example {
  constructor() {
    let release: (() => void) | null = null
    afterNextRender(() => {
      release = registerHotkey('Mod+K', () => this.open())
    })
    inject(DestroyRef).onDestroy(() => release?.())
  }
}
```

- Register in `afterNextRender` (the browser only) and release in `DestroyRef.onDestroy`. To use
  the `control` option, read the element (`ElementRef` or `viewChild`) inside `afterNextRender`.

### Masked Input

Not in upstream: decision 67 in `docs/design/log/masked-input.md` and
`tests/ui/src/masked-input` are the spec. A text input whose text follows a mask,
generated from dom's `maskedInputPrimitive` (`scripts/ui/gen-parts.ts`).

```html
<div hamurFieldRoot>
  <label hamurFieldLabel>Phone number</label>
  <div
    hamurMaskedInputRoot
    name="phone"
    mask="(999) 999-9999"
    defaultValue="555123"
    (valueChange)="onValueChange($event)"
  >
    <input hamurMaskedInputInput autocomplete="tel-national" />
    <span hamurMaskedInputGuide></span>
  </div>
</div>
```

- Root inputs: `mask` (required), `tokens`, `value`, `defaultValue`, `normalizeValue`,
  `overwrite`, `formatOnBlur`, `placeholderChar`, `formValue`, `name`, `form`, `required`,
  `disabled`, `readOnly`, `inputRef` (the hidden input); outputs `valueChange`, `valueComplete`
  and `valueInvalid` as `{ value, details }`. `formatMaskedInput` and `conformMaskedInput` come
  from the entry. No `ControlValueAccessor`: Field and the outputs are the form path.
- The Input writes the Root's text once, as its first value, and the controller writes every later
  text. The hidden input is appended inside the Root as its last child.
- A blur renders and writes the Field's value first (`syncField`), so a blur in the same task as
  the keystroke validates the new value; an edit renders in a microtask.
- The Guide draws the two spans unless the template gives the host content; `typed()` and
  `remaining()` (`#guide="hamurMaskedInputGuide"`) draw it another way, where the React mirror
  takes a `render` function.
- The warning for `value` without a handler reads whether `valueChange` has a listener.

### Currency Input

Not in upstream: decision 68 in `docs/design/log/currency-input.md` and
`tests/ui/src/currency-input` are the spec. A text input that formats an amount of
money as the user types, generated from dom's `currencyInputPrimitive` (`scripts/ui/gen-parts.ts`).

```html
<div hamurFieldRoot>
  <label hamurFieldLabel>Price</label>
  <div
    hamurCurrencyInputRoot
    name="price"
    currency="USD"
    locale="en-US"
    min="0"
    defaultValue="1234.5"
    (valueChange)="onValueChange($event)"
  >
    <input hamurCurrencyInputInput />
  </div>
</div>
```

- Root inputs: `currency` (required), `locale`, `format`, `currencyPlacement`, `value`,
  `defaultValue` (a decimal string or `null`), `min`, `max`, `formatOnBlur`, `fixedDecimalEntry`,
  `name`, `form`, `required`, `disabled`, `readOnly`, `inputRef` (the hidden input); outputs
  `valueChange`, `valueCommitted` and `valueInvalid` as `{ value, details }`.
  `formatCurrencyInput`, `parseCurrencyInput` and `getCurrencyFractionDigits` come from the entry.
  No `ControlValueAccessor`: Field and the outputs are the form path.
- The Input writes the Root's text once, as its first value, and the controller writes every later
  text. The hidden input (`type="number"`) is appended inside the Root as its last child.
- A blur renders and writes the Field's value first (`syncField`), so a blur in the same task as
  the keystroke validates the new value; an edit renders in a microtask.
- `hamurCurrencyInputSymbol` is in the document only with `currencyPlacement="outside"` (a comment
  marks its place otherwise). It draws the symbol unless the template gives the host content;
  `symbol()` and `side()` (`#symbol="hamurCurrencyInputSymbol"`) draw it another way, where the
  React mirror takes a `render` function.
- The warning for `value` without a handler reads whether `valueChange` has a listener.

### Textarea Autosize

Not in upstream: decision 69 in `docs/design/log/textarea-autosize.md` and
`tests/ui/src/textarea-autosize` are the spec. A native textarea that grows with its
text between `minRows` and `maxRows`, generated from dom's `textareaAutosizePrimitive`
(`scripts/ui/gen-parts.ts`).

```html
<div hamurFieldRoot>
  <label hamurFieldLabel>Message</label>
  <textarea
    hamurTextareaAutosize
    #message="hamurTextareaAutosize"
    name="message"
    [minRows]="2"
    [maxRows]="6"
    placeholder="Write a message"
    (heightChange)="onHeightChange($event)"
  ></textarea>
</div>
```

- `textarea[hamurTextareaAutosize]` is the Field control as `hamurInput` is: `value`,
  `defaultValue`, `disabled`, `id`, `name`, `autoFocus`, `className`, `styleFn`, and
  `valueChange` with `{ value, details }`. Its own inputs are `minRows` (1) and `maxRows`
  (`Infinity`); `heightChange` emits the border-box height in CSS pixels.
- `updateHeight()` (`#message="hamurTextareaAutosize"`) sizes it again after its value was written
  from script, where the other adapters take `actionsRef`.
- It writes `rows` itself, from `minRows` and the first value. A `rows` attribute in the template
  gets a development warning and is not written. The owned-style warning reads the object
  `styleFn` returns.

### Week Calendar and Week Picker

Not in upstream: decision 71 in `docs/design/log/week-picker.md` and
`tests/ui/src/{week-calendar,week-picker}` are the spec. A calendar in which a week
is the thing chosen, and a button that opens one in a popup, on dom's `WeekCalendarController` and
the week arithmetic of core. The value is the week's first day (`'2026-11-08'`); any day is read as
the first day of its week.

```html
<div hamurWeekCalendarRoot name="week" weekRule="iso" (valueChange)="onWeek($event)">
  <button hamurWeekCalendarPrevButton></button>
  <h2 hamurWeekCalendarHeading></h2>
  <button hamurWeekCalendarNextButton></button>
  <table hamurWeekCalendarGrid #grid="hamurWeekCalendarGrid">
    <tbody hamurWeekCalendarGridBody>
      @for (entry of grid.weeks(); track entry.week.start) {
      <tr hamurWeekCalendarRow [value]="entry.week.start">
        <th hamurWeekCalendarWeekNumber></th>
        @for (day of entry.days; track day.date) {
        <td hamurWeekCalendarCell [date]="day.date"><span hamurWeekCalendarDay></span></td>
        }
      </tr>
      }
    </tbody>
  </table>
</div>

<ng-container hamurWeekPickerRoot name="week">
  <button hamurWeekPickerTrigger><span hamurWeekPickerValue></span></button>
  <ng-template hamurWeekPickerPortal>
    <div hamurWeekPickerPositioner>
      <div hamurWeekPickerPopup>
        <div hamurWeekPickerCalendar><!-- the WeekCalendar parts --></div>
        <button hamurWeekPickerClose>Close</button>
      </div>
    </div>
  </ng-template>
</ng-container>
```

- `hamurWeekCalendarRoot` is generated over `weekCalendarPrimitive` (`bun scripts/ui/gen-parts.ts
  week-calendar --framework angular`, `src/week-calendar/parts/`; the hooks are
  `weekCalendarParts.ts`, BN-500, `docs/design/log/as-built/500-angular.md`): the Root is its
  Field's control (`WeekCalendarFieldLink`) and the controller and the model are the primitive's.
  The outputs are `valueChange` (`{ value, details }`, `details.week` the `Week`),
  `visibleMonthChange` and `highlightChange`. The hidden date input is a sibling after the root;
  the `role="status"` region is appended inside it after its content, as React renders it.
  Calendar's GridHeader, GridBody and GridRow are the week calendar's too (`hamurWeekCalendarGridHeader`,
  `GridBody`, `GridRow`); outside a Root they render a plain element, as in the other packages.
- The grid's content is read from the directive (`grid.weeks()`, `grid.weekdays()`) or from
  `<ng-template hamurWeekCalendarGridContent let-grid>`; the `children` input takes the function
  form. Heading, HeaderCell, WeekNumber and Day write their default text only when the template
  gives them no content.
- `hamurWeekPickerRoot` (on an `ng-container`) is generated over `weekPickerPrimitive` and extends
  `WeekPickerRootBase`, the Popover root, as `hamurDatePickerRoot` does, and inserts the hidden
  input after itself. Trigger, Portal, Positioner (aligned to the start), Popup and Close extend
  the Popover parts over `getWeekPickerTriggerAttrs` and `getWeekPickerPopupAttrs`; Close is named
  "Close" through the `extraProps` hook of `PopoverClose`. `hamurWeekPickerCalendar` is a week
  calendar root (it extends the generated `WeekCalendarRootBase`) that reads the picker, with a
  muted Field and no hidden input.
- `hamurWeekPickerValue` shows the week's text or the placeholder; template content replaces it,
  and `<ng-template hamurWeekPickerValueContent let-week>` receives the `Week` (`null` when empty),
  where the other adapters take a children function (the `children` input takes that form too).
- The helpers (`getWeekOfDate`, `getWeekStart`, `getWeekRule`, `getWeeksInWeekYear`,
  `formatWeekString`, `parseWeekString`, `ISO_WEEK_RULE`) are exported from the entry.

### Color Mode

Color Mode is the light, dark or system choice of the document. It is state, not a component: a store
the app creates once, a script for `<head>` and, for a server, two helpers. The choice is written on
`<html>` (`data-color-mode`, `data-color-mode-preference`, `darkClass`, `style.colorScheme`).

```ts
// color-mode.ts
import { createColorMode } from '@hamur/ui-angular/color-mode'

export const colorMode = createColorMode()
```

`getColorModePrehydrationScript(colorMode.options)` is the text of a classic `<script>` for
`<head>`, which the app writes with its CSP nonce, after any `theme-color` meta; the app also writes
`<meta name="color-scheme" content="light dark">` once. With `storage: 'cookie'` a server reads the
choice with `readColorModeCookie` and writes it with `getColorModeRootAttributes`.

```ts
// In a field initializer: preference, mode, systemMode and forced are signals.
readonly colorMode = useColorMode(colorMode, { serverPreference })
```

`serverPreference` is the choice the server read; pass the same value on the server and for the first
client render, which both show it before the store's state.

The control is one of the library's own parts: a Menu with a `RadioGroup` (`closeOnClick` on each
item), a SegmentGroup, or a Toggle for two states (`pressed` while `mode` is `'dark'`, with a label
that does not change).

## Known differences

- Keyboard text navigation (typeahead) matches an item's `textContent` as upstream does, without trimming. A label written on its own line in a template gets leading whitespace (JSX drops it, Angular templates keep it), so typing its first letter does not find it. Keep the text next to its tags or set the item's `label`.
- A consumer's `(click)` or other listener on a part's host is native, so it runs on a disabled item too; check `disabled` in the handler. A `disabled` attribute on a part is its input: a natively disabled element needs `[attr.disabled]`.
- `render` as a function, or as a component that wraps the element (the upstream conformance tests render `<div><button /></div>`), has no equivalent: five tests per part (see `test/neutral/divergences.ts`). Choosing the element is the replacement.
- A consumer's native `(click)`, `(mousedown)`, `(pointerdown)`, `(keydown)` and `(keyup)` on a disabled pressable part (a part whose slot has `press`: Switch root, a popup's trigger, Collapsible trigger and so on) is not called, as upstream's `onClick` is not, and Enter and Space send no click. `injectPart` installs a capture listener on the host in the constructor that calls `stopImmediatePropagation()` (and `preventDefault()` on a click and a `pointerdown`) while the part's state is `disabled`; at the target, capture listeners run before the template's and the internal ones. The price: the event no longer bubbles to ancestors, where the other renderers' still does (a natively disabled button swallows it in browsers too). A part with a guard of its own (`useDisabledGuard`) keeps it. `isChecked()` and `isDisabled()` were never documented and stay out of the Switch (`state().checked`, `state().disabled`).
- `Button` (and `Toggle`) stop a disabled host's `click`, `mousedown`, `pointerdown`, `keydown` and `keyup` with a capture listener on the host, so a consumer's native `(click)` is not called while disabled, as upstream's `onClick` is not. The price: the event no longer bubbles to ancestors (upstream's still does for a `focusableWhenDisabled` or non-native button; a natively disabled button swallows it in browsers too).
- `Input` is `[hamurInput]`, generated since BN-467 (`bun scripts/ui/gen-parts.ts input --framework angular`, `src/input/parts/`) over `inputPrimitive`: the inputs `id`, `value`, `defaultValue`, `disabled`, `name`, `className` and `styleFn`, the `valueChange` output (`{ value, details }`), `exportAs: hamurInput` with `state`. It is a Field control through the renderer's `fieldControl` capability with `nativeValue` (`src/internals/primitiveForm.ts`, over dom's `FieldControlLink`), not a subclass of `hamurFieldControl` (which stays). A controlled `value` is written to the element's property after a render, so a rejected edit is restored on the next change detection pass, not inside the event. `autoFocus` is kept (it writes `autofocus`, which core focuses when it binds the element). A static attribute named like an input of the part (`name`, `value`, `disabled`) is that input's value, not an override of the part's attribute, so the Field's `name` wins over `name="x"`, as in the other adapters.
- `ToggleGroup` is `[hamurToggleGroup]` on a `div` (inputs `value`, `defaultValue`, `disabled`, `orientation`, `loopFocus`, `multiple`; output `valueChange` as `{ value, details }`). It provides the `TOGGLE_GROUP` token (`internals/toggleGroupContext.ts`) that `Toggle` reads and is a composite root with Home and End on (`createCompositeRoot`). A grouped `Toggle` is a composite item (`useCompositeItem`: the roving `tabIndex`, `aria-disabled` and focus while disabled, as upstream's `useButton` does under a composite root) and registers `getToggleItemMetadata`; the group value is committed with core's `commitToggleGroupValue`, with the `details` object shared with the toggle's own `pressedChange`. The Toolbar parts are not ported, so the group's toolbar paths are not exercised (one Chromium upstream test nests the group in `Toolbar.Group`, named in `test/neutral/divergences.ts`). Two upstream tests are translated in `test/toggle-group.test.ts`: `should pass composite props` (a `render` function) and `sets data-multiple only when true` (a prop that is absent at creation and set later).
- `Avatar.Image` and `Avatar.Fallback` return nothing upstream while they are not shown; a directive cannot remove its host, so the element is taken out of the document and a comment (`<!--AvatarImage-->`, `<!--AvatarFallback-->`) stays at its place (`useHostPresence`). The `img` of an image that has not loaded gets no `src`, so the detached element does not fetch it a second time next to the preload probe. Events are outputs: `loadingStatusChange` for `onLoadingStatusChange`. Three upstream tests stub React's `useImageLoadingStatus` with `vi.mock`; they are translated in `test/avatar.test.ts` with a mocked `window.Image`, same assertions. Three pass a `render` callback. Since BN-469 both are the `avatar` primitive's slots and the generated directives call its `image()`, `mountImage()` and `fallback()` in `afterRenderEffect`; the preload, the delay timer, the enter and exit and the reports are the primitive's. Two Fallbacks in one Root share the delay that has passed (as in React).
- `Progress` and `Meter` are generated since BN-470 (`bun scripts/ui/gen-parts.ts progress --framework angular`, `meter` likewise, `src/progress/parts/`, `src/meter/parts/`) over `progressPrimitive` and `meterPrimitive`, with today's selectors, `exportAs`, inputs and `className`/`styleFn`; each part adds `state` through `exportAs`. `Progress.Value` and `Meter.Value` take upstream's function children as the input `[children]` (the function returns text, not a node); the directive writes the text `getProgressValueChildren` (`getMeterValueChildren`) returns as the element's text, replacing what the template wrote inside it. The Root's visually hidden `x` is appended in `ngAfterContentInit`, after the content the template created; a child added later by a programmatic renderer lands after it. Without a `locale`, the value formats with `en-US` on the server and until hydrated, then with the runtime locale (`injectFormatLocale`), as upstream. `value`, `min` and `max` are numeric inputs that also accept the string attributes of a template (`value="30"`; `injectProgressRoot` and `toValue` in `progress/progressParts.ts`, Meter's in `meter/meterParts.ts`). `getAriaValueText` is an input, not an event: the Root's hook hands it to the primitive and re-evaluates the Root when it changes. Meter's state is empty, so it renders no data attributes. The Roots keep `values`, `labelId` (a `linkedSignal` over `aria-labelledby`) and `formatLocale`.
- `Collapsible` is the primitive's parts (BN-471): `bun scripts/ui/gen-parts.ts collapsible --framework angular` writes `src/collapsible/parts/index.ts` over `collapsiblePrimitive`, and `collapsibleParts.ts` holds what is Angular's: `toOptionalBoolean` (`defaultOpen`, the Trigger's `disabled`, `hiddenUntilFound` and `keepMounted` are `undefined` unless set, as the dev warning and `provideDefaultInputs` need), `toId` (an empty `id` takes the generated one), `injectCollapsibleRoot` (`defaultOpen` falls back to the wrapper's `provideDefaultInputs`), `injectCollapsiblePanel` (the `style` hook: `getCollapsiblePanelAnimationOverride`, `animation-name: none` after the author's `styleFn`) and the Root's `mounted`. `isOpen`, `isDisabled` and `transitionStatus` are computed over `state()`; `handleTrigger`, `setOpen`, `setMounted`, `onOpenChange`, `defaultPanelId`, `panelId` and `setPanelIdState` are back on the Root (see the log, BN-471 Angular). `Collapsible.Panel` is out of the document while it renders nothing (a comment `<!--CollapsiblePanel-->` stays, as for the Avatar parts); presence, the size variables, `hidden`/`until-found`, `beforematch` and the exit are the primitive's, and the package keeps no frame loop for them. A panel that leaves the template (an `@if`) takes its generated id out of the Trigger's `aria-controls` (`Root.gone`, set when a targeted part unregisters, so the primitive's fallback id of a present, unregistered part does not name it). Not ported: tests using `React.Activity` (six) and `render` callbacks that remove the panel (four), all named in `test/neutral/divergences.ts`. Accordion and Tree keep their copy of the old root API under `src/accordion/` until they move.
- `DirectionProvider` is `[hamurDirectionProvider]` on an `ng-container` (input `direction`, default `'ltr'`; a provider that sets none reads as `ltr` through core's `resolveDirection`). It is generated (`bun scripts/ui/gen-parts.ts direction-provider --framework angular`) over core's `directionProviderPrimitive`, which has no slot: it renders no element and counts no id, so the ids below it are those without it. Upstream's `useDirection()` is `useDirection()` / `injectDirection()`: it needs an injection context and returns a `Signal<'ltr' | 'rtl'>`, not the value. Every ported part that reads the direction (menus, menubar, positioning, viewport) goes through it. In the neutral layer a function component of a test file gets the same through the injector of its place in the tree (`test/neutral/parts/direction-provider`).
- `CSPProvider` is `[hamurCSPProvider]` on an `ng-container` (inputs `nonce` and `disableStyleElements`), generated over core's `cspProviderPrimitive` the same way (no element, no id). Parts read the configuration with `injectCSP()`, which resolves through core's `resolveCSP`: the nearest provider replaces an outer one as a whole, they are not merged. A part that needs an inline `<style>` calls `useInlineStyle({ css, element })` (`internals/inlineStyle.ts`), which appends the element to the document head with the `nonce` and leaves it out while `disableStyleElements` is true. No ported Angular part renders an inline style yet (upstream's ScrollArea and Select do), and unlike React 19's hoisting the helper does not deduplicate: two parts add two elements. The upstream tests use ScrollArea and Select: the ScrollArea ones run against a stand-in `Viewport` that only calls the helper (`test/neutral/parts/scroll-area`, wired only for this project), and the Select one is translated in `test/csp-provider.test.ts`.
- `useRender` is a function for the constructor of a directive: `useRender({ element?, state?, stateAttributesMapping?, props?, enabled?, ref? })` applies the state's `data-*` attributes and the merged `props` (event handlers merged, `className` and `style` joined, the consumer's own attributes winning like upstream's remaining props) to the host element, or to the `element` it is given. `state`, `stateAttributesMapping`, `props` and `enabled` take a value or a function (read in an effect, so signals inside are tracked); `ref` takes a function, a `{ current }` object, a list of them, or a signal of those. It returns a signal of the element, `null` while `enabled` is false (what was applied is removed). Not reachable, because a directive cannot replace its host: `render` (element or function) and `defaultTagName`; write the element in the template. Two upstream tests pass a `render` function and are translated in `test/use-render.test.ts`; in the neutral layer a function component gets an element from a part whose directive calls this `useRender` (`test/neutral/parts/use-render`).
- `useMediaQuery` (also exported as `unstable_useMediaQuery`) is a function for an injection context that returns a `Signal<boolean>`: `useMediaQuery(query, options)` wraps dom's `createMediaQuerySource`, subscribes when it is called and unsubscribes through `DestroyRef`. `query` can be a string or a signal of one (the subscription follows it); `options` (`defaultMatches`, `matchMedia`, `ssrMatchMedia`, `noSsr`) are read once, where upstream re-reads them on every render. There is no hydration pass: in the browser the value is the browser's answer from the first read, so `noSsr` only changes the server value; on the server (`PLATFORM_ID` is `'server'`) the value is the server snapshot and nothing is subscribed. The two upstream tests that render on the server run through the neutral layer, and are also translated in `test/unstable-use-media-query.test.ts`; in the neutral layer a function component gets the signal's value through an injector of its own (`test/neutral/parts/unstable-use-media-query`).
- `Checkbox` is `[hamurCheckboxRoot]` (a hidden `input` is inserted after the host, as for `Switch`) and `[hamurCheckboxIndicator]`, `CheckboxGroup` is `[hamurCheckboxGroup]` on a `div`: all three are generated (`bun scripts/ui/gen-parts.ts checkbox|checkbox-group --framework angular`, `src/checkbox/parts/`, `src/checkbox-group/parts/`) over `checkboxPrimitive` and `checkboxGroupPrimitive`, with the same selectors, `exportAs`, inputs (`id` and `isChecked()`, `isDisabled()`, `isIndeterminate()` and `inputElementRef()` of the root and `isDisabled()` of the group stay), outputs (`checkedChange`, `valueChange`, as `{ checked | value, details }`) and `state`. A static `checked` attribute is the empty string, so bind `[checked]="true"`; `indeterminate`, `parent`, `readOnly`, `required`, `nativeButton` are boolean attributes. The Field side of the root is the renderer's form-control capability (`primitiveForm.ts`); `checkbox/checkboxParts.ts` is the checkbox's capability: an effect writes the enclosing group's instance and Field.Item's `disabled` with `setParent` before any later effect reads them (so the server markup has the group's value and ids), `disabled` as the Field link reads it includes the group's and Field.Item's, and the development warning of a `nativeButton` that does not match the element. `checkbox-group/checkboxGroupParts.ts` links the group to its Field with dom's `CheckboxGroupFieldLink` (`ownField` tells the renderer not to give it the standard control link): the Field's own `name`, not one a control registered, decides whether it registers. The `CHECKBOX_GROUP` token and the group's `context` member are gone (the checkboxes reach the group through the primitive's token). The indicator is out of the document while it renders nothing (a `<!--base-ui-checkbox-indicator-->` comment stays). Not reachable: the Indicator's conformance tests wrap it in `CheckboxRootContext.Provider`; they are translated in `test/checkbox.test.ts`, with the Enter-in-a-Form tests (upstream reads `event.nativeEvent.submitter` of a `<form onSubmit>` and React's synthetic `defaultPrevented`; a native listener gets the browser's event) and the `React.Profiler` indicator test.
- A controlled value (`[checked]`, `[value]` of a group) reaches a part with the next change detection pass, where React renders the state a discrete event set before the next event. `injectControllableState(..., { optimistic: true })` (`optimisticState`, used by RadioGroup, ToggleGroup, Tabs, Accordion, NumberField, Slider, Listbox and Select) lets the value a change handler sets count until that pass, so two clicks or keys that arrive back to back start from the value the first one set, as upstream (Checkbox's `checked` and CheckboxGroup's `value` do the same through `injectOptimistic`, `internals/optimistic.ts`, which writes the value to the primitive's instance at once); if the consumer does not take the change, the prop wins again after the pass. The cost: a controlled part whose consumer rejects a change shows the rejected value for the rest of that event, not only until the handler returns. Core's `createControllableState` reads the default once (upstream's mount), the first time the state is used, after the inputs are bound; a default that changes later is not followed and, in development, logs upstream's warning, so a fallback default is a module-level constant.
- `Radio` is `[hamurRadioRoot]` and `[hamurRadioIndicator]`; the hidden `input` is inserted after the host, as for `Switch` and `Checkbox`. `value` is any value (a string submits as it is, the rest through `serializeValue`). A radio outside a `hamurRadioGroup` is checked only when its `value` is `""`. The root's key, click and focus handlers are rebuilt from the state when the event runs: an arrow key sets the group's `touched` just before focus moves to the next radio, with no change detection pass between them. When the group changes its value (also when the change is canceled) every radio puts its hidden input back from the state, because the browser has already unchecked the siblings of the one that was clicked. `inputRef` follows upstream's merged-ref rules (a callback's returned cleanup, else a call with `null`) through `internals/mergedRefs.ts`; a callback that is a `vi.fn()` or any function is a callback, not a getter. The Indicator's conformance tests are translated like the Checkbox's.
- `RadioGroup` is `[hamurRadioGroup]` on a `div` (inputs `value`, `defaultValue`, `disabled`, `readOnly`, `required`, `name`, `form`, `id`, `inputRef`; output `valueChange` as `{ value, details }`). It is a composite root (`createCompositeRoot` in `internals/composite.ts`, the controller menus and menubar use): `Home` and `End` are off, `Shift` is an ignored modifier. React's `onFocus` and `onBlur` of the group bubble, so the group listens to `focusin` and `focusout`. Its `touched` flag lives in the group state; the handlers of the group and of its radios are rebuilt from the state when the event runs. `hamurFieldsetRoot` and `hamurRadioGroup` can share one `fieldset` (the replacement for `<Fieldset.Root render={<RadioGroup />}>`, which the neutral layer cannot run). A static `aria-labelledby` attribute is read once, so a precedence test that toggles it is translated without it (`test/radio-group.test.ts`).
- `NumberField` is `[hamurNumberFieldRoot]` (a `div`; the hidden `type="number"` input is inserted after it), `[hamurNumberFieldGroup]`, `[hamurNumberFieldInput]` (an `input`), `[hamurNumberFieldIncrement]` and `[hamurNumberFieldDecrement]` (a `button`, `nativeButton` as upstream), `[hamurNumberFieldScrubArea]` and `[hamurNumberFieldScrubAreaCursor]` (`span`s). Root inputs: `value`, `defaultValue`, `min`, `max`, `step` (a number or `'any'`), `smallStep`, `largeStep`, `format`, `locale`, `allowWheelScrub`, `snapOnStep`, `allowOutOfRange`, `disabled`, `readOnly`, `required`, `name`, `form`, `id`, `inputRef` (the hidden input); outputs `valueChange` as `{ value, details }` and `valueCommitted` as `{ value, details }`. The parts find the root through its class (`inject(NumberFieldRoot)`) and report upstream's context error when it is missing; the cursor finds its scrub area the same way. The state upstream keeps in refs (`allowInputSyncRef`, `lastChangedValueRef`, `hasPendingCommitRef`) is plain fields on the root, and `valueRef` is the live value, except between a stepper's commit of typed text and the next render, where a short-lived override stands in for the ref upstream writes. Text in the input is a controlled value in React; here the handlers write `input.value` back from the state when they reject, cancel or normalize a change. React's `onFocus` and `onBlur` bubble, so the input listens to `focusin` and `focusout`, and a `preventDefault()` call on those two (which cannot be canceled natively) is recorded by a listener installed before the consumer's, so it still stops the handler. The scrub area applies its scrubbing state with `ApplicationRef.tick()` (upstream's `flushSync`). The scrub cursor leaves a comment at its place and moves its element into `document.body` only while it renders (upstream portals it). The hidden input also gets the `value` attribute, which is the step base when there is no `min`. The neutral layer cannot run: React `Context.Provider` conformance wrappers of the cursor, `fireEvent` results read in a synchronous `forEach`, `setProps` inside an unawaited `act` in Chromium, `React.Activity` and a React DOM `NaN` warning; the ones with an Angular equivalent are translated in `test/number-field.translated.test.ts`.
- `Slider` is `[hamurSliderRoot]` (a `div`; `value` and `defaultValue` are a number or an array, outputs `valueChange` and `valueCommitted` as `{ value, details }`), `[hamurSliderLabel]`, `[hamurSliderValue]` (an `output`; `children` is a function of the formatted values and the values), `[hamurSliderControl]`, `[hamurSliderTrack]`, `[hamurSliderThumb]` and `[hamurSliderIndicator]`: generated (`bun scripts/ui/gen-parts.ts slider --framework angular`, `src/slider/parts/index.ts`) over dom's `sliderPrimitive`, with the same selectors, `exportAs`, inputs (`disabled`, `min`, `max`, `step`, `largeStep` and `minStepsBetweenValues` keep their `null`-to-default transforms; `aria-labelledby` and `aria-live` are inputs of those names; the thumb's `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-valuetext`, `getAriaLabel`, `getAriaValueText`, `id`, `index`, `inputRef` and `tabIndex`) and outputs. The Root's Field side is the renderer's form-control capability (`internals/primitiveForm.ts`); `slider/sliderParts.ts` holds the hooks: the Root's (`thumbAlignment` through `provideDefaultInputs`, the direction and a synchronous render for the primitive's `renderer`, the optimistic controlled `value`), the Value's text and the thumb's input. The `input` slot is no part: the thumb creates its `<input type="range">`, adds it after its content (`ngAfterContentInit`), evaluates it as the primitive's `input` slot and moves the `aria-*` attributes and `tabindex` written on the thumb (inputs with those names) onto it, as upstream's props do. The input's events are listeners of the thumb element (the primitive's `bindPart` is given a `listen`), so a consumer's `(focusin)`, `(focusout)` and `(keydown)` on the thumb runs first, can `preventBaseUIHandler()` and sees the input's events with `currentTarget` the host (one upstream test checks `currentTarget` is the input); a native `input` event on the range is the primitive's `change`. A focus that restores `:focus-visible` is stopped in a capture listener before the consumer's. With `thumbAlignment="edge"` the last thumb renders upstream's pre-hydration script on the server (inert in a document that stands in for the server: it is made by a parser), and the thumbs are hidden until hydrated; `edge-client-only` renders no script. A `Slider.Label` outside a Field focuses the only thumb, as upstream; a template `id` on it is the label's `id`.
- `OTPField` is `[hamurOtpFieldRoot]` (a `div`; the hidden validation input is inserted after it, only for a valid `length`), `[hamurOtpFieldInput]` (an `input` per slot) and the generic `Separator` (upstream's `OTPField.Separator`). Root inputs: `length` (required), `value`, `defaultValue`, `validationType`, `normalizeValue`, `mask`, `inputMode`, `autoComplete`, `autoSubmit`, `form`, `name`, `id`, `disabled`, `readOnly`, `required`, `aria-labelledby`, `aria-describedby`; outputs `valueChange`, `valueComplete` and `valueInvalid` as `{ value, details }`. The slots register with a composite list the root provides (index guessed from creation order, as upstream). `aria-label` and `aria-labelledby` written on a slot are inputs of that name; the `aria-describedby` and `aria-labelledby` of the root are read from the inputs, the first merged with the Field's description. The controlled value is not optimistic here (unlike Checkbox and Switch): a value the consumer does not take never counts, so a completion attempt for it does not fire when another value arrives. `autoSubmit` calls `requestSubmit` after the render in which the value completed, because the slots belong to the form's validity and Angular renders them after the root's effects. The slots listen to `focusin` and `focusout` (React's bubbling `onFocus` and `onBlur`) and a `preventDefault()` call on them is recorded, as for `NumberField.Input`. A slot that is disabled while it has focus gives up the Field's focused state. `OTPField.Root` with a `render` function and `ReactDOM.createPortal` of the slots have no equivalent; the portaled slots case is translated in `test/otp-field.translated.test.ts`.
- `Toolbar` is `[hamurToolbarRoot]` (a `div`; inputs `disabled`, `orientation`, `loopFocus`), `[hamurToolbarGroup]`, `[hamurToolbarButton]` (`disabled`, `focusableWhenDisabled` default `true`, `nativeButton`), `[hamurToolbarLink]`, `[hamurToolbarInput]` and `[hamurToolbarSeparator]`. The root is a composite root (`createCompositeRoot`, now with `disabledIndices` from core's `getToolbarDisabledIndices` over the item map, and the re-highlight upstream does in a layout effect); the items register with it, and a `ToggleGroup` inside a toolbar provides the toolbar's list and root instead of its own, so its toggles are the toolbar's items. Parts find the toolbar through `TOOLBAR_ROOT` / `TOOLBAR_GROUP` (`internals/toolbarContext.ts`); `injectToolbarRootContext(optional?)` is upstream's `useToolbarRootContext` and returns signals. `render={<Switch.Root />}` (another part as the element of a `Toolbar.Button`) is two directives on one element: `<button hamurToolbarButton hamurToggle>`, `<button hamurToolbarButton hamurMenuTrigger>`, `<button hamurToolbarButton hamurPopoverTrigger>`, `<button hamurToolbarButton hamurTooltipTrigger>` are checked in `test/toolbar.test.ts` (`[disabled]` on such an element binds the input of both parts, and a disabled tooltip trigger never opens, so disable the button alone with a `hamurToolbarGroup` or the root); the neutral renderer puts a part given as the render element on the same host as a second directive (since Transfer List), but those upstream tests stay in `divergences.ts` (`toolbarDivergences`) until they are run again. Two more differences: a consumer's native `(keydown)` or `(keyup)` on a disabled `Toolbar.Button` still runs (its key events must reach the toolbar for roving focus, so `useDisabledGuard` lets keys through with `passKeys`; click, mousedown and pointerdown are stopped as for `Button`), and a Menu or Popover popup stops the composite keys only for a DOM ancestor: React events bubble from a portaled popup to the toolbar, DOM events do not, so the stop matters when the portal `container` is inside the toolbar.
- `Tabs` is `[hamurTabsRoot]` (inputs `value` (controlled, `null` is no tab), `defaultValue` (`0` when omitted), `orientation`; output `valueChange` as `{ value, details }`, with `details.activationDirection`), `[hamurTabsList]` (`activateOnFocus`, `loopFocus`; a composite root with Home and End), `[hamurTabsTab]` (`value` is required, `disabled`, `id`, `nativeButton`), `[hamurTabsIndicator]` (a `span`; `state()` exposes the active tab's position and size) and `[hamurTabsPanel]` (`value` required, `keepMounted`). The panels register with the root's composite list (their `data-index`) while they are in the document, so the index counts the mounted panels only, as upstream's unmounted panels render nothing, the tabs with the list's; the root reads the tab map the list produces. The activation direction is a computed of the value, the previous value and the tab positions, so the panels see it on their first update after the selection, and an effect records the previous value afterwards. `Tabs.Panel` and `Tabs.Indicator` leave the document while they render nothing (a comment `<!--TabsPanel-->` / `<!--TabsIndicator-->` stays, as for the Avatar parts). `valueChange` is also how the automatic fallbacks of an uncontrolled root are reported (`initial`, `disabled`, `missing`). `renderBeforeHydration` on the indicator renders upstream's pre-hydration script after it on the server (see Server rendering). A tab with the `disabled` input stays focusable (`aria-disabled`); a natively disabled tab needs `[attr.disabled]`, which roving focus skips. Differences from React: a `click` of the secondary button is ignored by the tab as React ignores it; the six upstream tests that read the activation direction from a `render` callback's state, and the indicator's re-render count, are translated with the `data-activation-direction` attributes and a count of the indicator's style writes (`test/tabs.test.ts`).
- `Accordion` is `[hamurAccordionRoot]` (inputs `value` (controlled), `defaultValue`, `disabled`, `multiple`, `hiddenUntilFound`, `keepMounted`, and the deprecated `loopFocus` and `orientation`, which only appear in the state; output `valueChange` as `{ value, details }`), `[hamurAccordionItem]` (inputs `value`, `disabled`; output `openChange` as `{ open, details }`), `[hamurAccordionHeader]` (an `h3`), `[hamurAccordionTrigger]` and `[hamurAccordionPanel]` (`hiddenUntilFound`, `keepMounted`, `id`). Upstream's item calls `useCollapsibleRoot` with `open` and `onOpenChange` supplied; here the Collapsible root's logic is split so the item reuses it (BN-471: the pieces live in `src/accordion/` until Accordion moves onto the primitive): `CollapsibleRootApi` (the token `COLLAPSIBLE_ROOT`, which `Accordion.Item` and Tree's groups provide; Accordion's Trigger and Panel inject it), `useCollapsibleTransitions` (mounted and transition status) and `useCollapsiblePanel` (everything of the panel except the part's own props and state). The root `disabled` of that interface is `isDisabled`, because the item's `disabled` is its input. `Accordion.Panel` leaves the document while it renders nothing (a comment `<!--AccordionPanel-->` stays, as for the Collapsible panel). The item's `value` falls back to a generated id. The trigger marks `mouseup` preventable too (upstream's merged props make every consumer handler preventable). One upstream test is translated: the one that spies on the item's `render` state (with `data-open` and `data-hidden` in `test/accordion.test.ts`).
- `ScrollArea` is `[hamurScrollAreaRoot]` (input `overflowEdgeThreshold`), `[hamurScrollAreaViewport]`, `[hamurScrollAreaContent]`, `[hamurScrollAreaScrollbar]` (`orientation`, `keepMounted`), `[hamurScrollAreaThumb]` and `[hamurScrollAreaCorner]`, all `div`s. The controllers are core's and dom's (`ScrollAreaRootController`, `ScrollAreaViewportController`, `observeScrollAreaContent`, `handleScrollbarTrackPress`, `listenToScrollbarWheel`); the root holds the signals and the element holders (`{ current }`) that React keeps in state and refs, and the parts fill them. A scrollbar, its thumb and the corner are in the document, and in the root's holders, only while they render (`useHostPresence`, a comment `<!--ScrollAreaScrollbar-->` / `<!--ScrollAreaCorner-->` stays): `getScrollbar` and `getThumb` read `null` for a hidden scrollbar, as in React where it is unmounted. The root renders the `<style>` that hides the native scrollbar through `useInlineStyle` (the `CSPProvider` nonce and `disableStyleElements` apply), which is how the CSP tests run on the real port. On the server and in the render that hydrates the `<style>` is right before the root, as React renders it (`beforeOnServer`); on the client it is in the head. The two scrollbars are keyed by `orientation`, so each keeps its own presence. The viewport reads the text direction with `injectDirection()`. The pointer handlers pass a copy of the event (`toPointerEvent`) to the controller, as upstream does. Differences: React simulates `onPointerEnter` from `pointerover`, so an upstream test that dispatches a bare `pointerover` to set `data-hovering` is skipped (`divergences.ts`) and translated with `pointermove` and `pointerleave` in `test/scroll-area.test.ts`; two tests pass a `render` callback that drops the ref.
- `PreviewCard` is `[hamurPreviewCardRoot]` (an `ng-container`; inputs `open`, `defaultOpen`, `handle`, `triggerId`, `defaultTriggerId`, `actionsRef`; outputs `openChange` as `{ open, details }` and `openChangeComplete`), `[hamurPreviewCardTrigger]` (an `a`; `delay` 600, `closeDelay` 300, `payload`, `handle`, `id`), `ng-template[hamurPreviewCardPortal]`, `[hamurPreviewCardPositioner]`, `[hamurPreviewCardPopup]`, `[hamurPreviewCardArrow]`, `[hamurPreviewCardBackdrop]` and `[hamurPreviewCardViewport]`. It is built like Tooltip and Popover (the Popover's tree provider for nested roots, `useDismiss`, `useHoverTriggerInteraction`, `useFocus`, `usePopupViewport`) on `previewCardStore` of dom. The inline-rect support (`createInlineMiddleware`, `getInlineRectTriggerHandlers`) goes through a new `inline` parameter of `useAnchorPositioning`, which hands it to the dom positioning's `inlineMiddleware`; the positioner creates the middleware once. Differences: the tests that count renders of inactive triggers through a `render` callback are skipped as for the other popups (`divergences.ts`), and the ones that pass a `render` callback have no equivalent.
- `Drawer` is `[hamurDrawerProvider]`, `[hamurDrawerRoot]` (an `ng-container` and a `DialogRoot`: `open`, `defaultOpen`, `modal`, `disablePointerDismissal`, `handle`, `actionsRef` and the outputs of the dialog, plus `swipeDirection` (`'down'`), `snapPoints`, `snapToSequentialPoints`, `snapPoint` (controlled when defined), `defaultSnapPoint` and the output `snapPointChange` as `{ snapPoint, details }`), `[hamurDrawerTrigger]`, `ng-template[hamurDrawerPortal]`, `[hamurDrawerBackdrop]`, `[hamurDrawerViewport]`, `[hamurDrawerPopup]`, `[hamurDrawerContent]`, `[hamurDrawerTitle]`, `[hamurDrawerDescription]`, `[hamurDrawerClose]`, `[hamurDrawerSwipeArea]`, `[hamurDrawerIndent]`, `[hamurDrawerIndentBackground]` and `[hamurDrawerVirtualKeyboardProvider]` (an `ng-container` around the portal). The parts are generated over `drawerPrimitive` (see "Drawer and FloatingPanel on the Dialog family" above): the swipe, the snap points and the nesting of heights are dom's `drawerRuntime`. `applyProps` writes a style property only when its declared value changed since the last pass, as React's style diffing does: the swipe area and the viewport set `--drawer-swipe-movement-*` imperatively on the popup and the popup's next render must not reset them. `useClick` reads the active trigger as the anchor while the popup is open but not yet mounted (the anchor exists only once it is mounted, one change detection pass later), so two presses in one task toggle as they do in React (the same holds for Dialog, Popover and Menu triggers). Differences: the drawer tests that read a React hook of the context modules (`useDrawerRootContext`, `useDrawerProviderContext`, `useDialogRootContext`, `useDrawerSnapPoints`) run on shims of the neutral layer (`test/neutral/shims/drawerContexts.ts`, over dom's `drawerContext(instance)`); the ones that order React's layout effects against passive effects, mock `useId` or `isVirtualClick`, collect `fireEvent` results synchronously, pass a `render` callback, use `ReactDOM.createPortal` or render a Combobox are in `divergences.ts` (`drawerDivergences`); the axis ones are translated in `test/drawer.test.ts`. A composite key inside the popup stops at the popup in the DOM only (React's synthetic event also stops at the React parent of a portal).
- `Toast` is `[hamurToastProvider]` (an `ng-container`; inputs `timeout` 5000, `limit` 3, `toastManager`), `[hamurToastViewport]`, `[hamurToastRoot]` (input `toast`, required, and `swipeDirection`; one per toast, in an `@for` over `manager.toasts()`), `[hamurToastContent]`, `[hamurToastTitle]` (`h2`), `[hamurToastDescription]` (`p`), `[hamurToastClose]`, `[hamurToastAction]`, `ng-template[hamurToastPortal]`, `[hamurToastPositioner]` (input `toast`, plus the usual positioning inputs, which fall back to the toast's `positionerProps`) and `[hamurToastArrow]`. `injectToastManager()` (an injection context below the provider) is `useToastManager`: `{ toasts, add, close, update, promise }` with `toasts` a signal; `createToastManager()` is upstream's. The parts are generated over `toastPrimitive` (`bun scripts/ui/gen-parts.ts toast --framework angular`, `src/toast/parts/`; the Provider is the primitive's instance, each toast's parts are slots keyed by its id, and `src/toast/toastParts.ts` holds their hooks: the toast a Root or a Positioner gives its parts, the provider's options and `commit`, the viewport's focus guards and the announcer region, which are elements of the primitive's `guard` and `announcer` slots that the viewport directive makes, and `injectToastManager()` over `toastManagerOf(instance)`). The title, description and action show the toast's `title`, `description` and `actionProps.children` as text unless the element has content written in the template (a `MutationObserver` follows it), and leave the document, with a comment `<!--ToastTitle-->`, while they have neither, as the React parts render nothing. Differences: `title` and `description` are strings, not nodes; the viewport hovers on `mouseover` and `mouseout` with a `relatedTarget` check, as dom's viewport does; a removed toast's positioner keeps its last `--toast-index`; the Positioner reads its toast from the list, not from its input, which can lag a render behind; `ToastStore` and `ToastProvider.store` are a view over the provider's instance (`toastStore.ts`), `ToastObject` and the manager types are in `types.ts`; the missing-provider error names `injectToastManager`. The upstream tests with a `render` callback, `Suspense`, `Activity` and `createPortal` are skipped, as are the ones that fire pointer events or an already resolved promise without awaiting (`toastDivergences` in `divergences.ts`); the promise and swipe ones are translated in `test/toast.test.ts`.
- `NavigationMenu` is generated over `navigationMenuPrimitive` (`bun scripts/ui/gen-parts.ts navigation-menu --framework angular`: `src/navigation-menu/parts/`, the hooks and providers in `src/navigation-menu/navigationMenuParts.ts`; BN-493, `docs/design/log/as-built/493-angular.md`). `[hamurNavigationMenuRoot]` (a `nav`, or a `div` inside the content of another menu, which makes it nested; inputs `value` (controlled, `null` is closed), `defaultValue`, `delay` and `closeDelay` (50), `orientation`, `actionsRef`; outputs `valueChange` as `{ value, details }` and `openChangeComplete`; members `state` and `open`), `[hamurNavigationMenuList]` (`ul`), `[hamurNavigationMenuItem]` (`li`; `value`, a generated id by default), `[hamurNavigationMenuTrigger]` (`disabled`, `nativeButton`), `[hamurNavigationMenuContent]` (`keepMounted`), `[hamurNavigationMenuLink]` (`active`, `closeOnClick`), `[hamurNavigationMenuIcon]`, `ng-template[hamurNavigationMenuPortal]` (`keepMounted`, `container`; members `portal` and `context`), `[hamurNavigationMenuPositioner]`, `[hamurNavigationMenuPopup]` (`nav`), `[hamurNavigationMenuViewport]`, `[hamurNavigationMenuBackdrop]` and `[hamurNavigationMenuArrow]`; every part has `state`, `className` and `styleFn`. The value, the open path, the trigger and list interactions, the focus guards, the sizing and each content's transition are the primitive's (`@hamur/ui-dom/navigation-menu`); the root registers its floating node with the tree, which its positioner and the menus nested in it belong to (`renderer.nodeId`; `primitive-popup.ts` lets a positioner whose hook gives `props` use it instead of a node of its own). `Content` is an element that moves: it is in the document while its item is mounted (or `keepMounted`), moved into the viewport (or the viewport's wrapper `div`, when there is no popup) with a comment `<!--NavigationMenuContent-->` left in its place; a kept content stays in place, hidden, until a viewport has bound (an asleep menu binds none). A link, a list and a trigger inside a content bind with it, so the roving group they join is the content's. The `Viewport` without a positioner wraps its content in a `div` that the server renders too and marks as added (`markAdded`), which the hydrating client takes out and replaces; its `MutationObserver` is created after the first render, in the browser only (BN-274). The list adds the capture-phase dismissal handlers (`listCapture`) as native listeners and hands them to the roots above through the inside press scope, so a press in a dialog portaled from a content does not close the menu. `Icon` shows `▼` when it has no content. Differences: a trigger renders the app after `click`, `keydown`, `pointerdown` and `mousedown` as every popup trigger does, so a second `click()` in the same task finds the first one rendered and closes the menu; the one that spies on React's `useAnchorPositioning` for the layout viewport boundary and the one that scripts consecutive `offsetHeight` reads of the popup are in `divergences.ts` (`navigationMenuDivergences`). The members of the old root, parts and positioner that are not inputs, outputs, `state`, `open`, `portal` and `context` are gone (Decision 104).
- Ids come from a counter per application (`base-ui-angular-N`); see Server rendering.
- `[(checked)]` and `[(value)]` are not supported (above).
- The development warning for a `Field.Label` on the wrong element says `for` where upstream's says `htmlFor`.
- The package builds with `ng-packagr` (partial compilation, one entry point `@hamur/ui-angular`). The per-part imports (`@hamur/ui-angular/switch`) work in the workspace through `package.json` `exports` pointing at the source; the published package would need secondary entry points, which are not set up.
- `Select` is `ng-container[hamurSelectRoot]` (inputs `id`, `value` (controlled when defined at first), `defaultValue` (`null`), `name`, `form`, `autoComplete`, `disabled`, `readOnly`, `required`, `modal` (`true`), `open`, `defaultOpen`, `multiple`, `highlightItemOnHover`, `items`, `itemToStringLabel`, `itemToStringValue`, `isItemEqualToValue`, `actionsRef`, `inputRef`; outputs `valueChange` as `{ value, details }`, `openChange` as `{ open, details }` and `openChangeComplete`), `[hamurSelectLabel]`, `[hamurSelectTrigger]` (`id`, `disabled`, `nativeButton`), `[hamurSelectValue]` (`children`, `placeholder`), `[hamurSelectIcon]`, `ng-template[hamurSelectPortal]` (`container`, no `keepMounted`, as upstream), `[hamurSelectBackdrop]`, `[hamurSelectPositioner]` (the positioning inputs and `alignItemWithTrigger`), `[hamurSelectPopup]` (`finalFocus`), `[hamurSelectList]`, `[hamurSelectItem]` (`value`, `label`, `disabled`, `nativeButton`), `[hamurSelectItemIndicator]` (`keepMounted`), `[hamurSelectItemText]`, `[hamurSelectArrow]`, `[hamurSelectScrollUpArrow]` and `[hamurSelectScrollDownArrow]` (`keepMounted`), `[hamurSelectGroup]`, `[hamurSelectGroupLabel]` and `[hamurSelectSeparator]`. The value popups share `internals/valuePopup.ts`, the Angular form of upstream's `ValuePopupStore`: a popup store with a single anchor (the trigger) and no trigger registry, whose `anchorElement` follows the anchor, the open state and the positioner. The root writes the props of every interaction (click on `mousedown`, dismiss, list navigation, typeahead) and the values the items read into the store in one update from an effect, and seeds it in `ngOnInit`, where the inputs are bound: reading `value` in the constructor would decide that it is uncontrolled. Its effect that keeps the selected index in step with the registered values runs after the render (`useRenderEffectOn`), as the layout effect of a React parent runs after those of the items below it; an item's cleanup of the value it registered does not remove a value another item registered at that index in the same pass. An item's press starts from the value of the latest input (`root.selection`), not from the store, so presses that follow each other in one task (a script, a fast driver) see each other's result, as React renders between discrete events. The root renders no element: the hidden input that carries the value (and, with `multiple`, one `type="hidden"` input per value) is inserted next to the root's anchor comment, before the content of the root, where React renders it after the content; the input restores its value after an autofill the select does not take, as a controlled input does. Labels that are not text (the labels in `items`, `placeholder`, the result of a function `children` of `Select.Value`) are rendered by `internals/content.ts`: text and numbers, DOM nodes, `TemplateRef`s (as embedded views) and arrays of them; provide `CONTENT_RENDERER` to render anything else. Content written inside `Select.Value` in the template replaces the label, as `children` does upstream. The text the value parts write is marked as added for hydration (`markAdded`): the hydrating client removes the server's text, so a part still tells template content from its own and keeps following the value (a hydrated `Select.Value` stayed on the server's label). `Icon`, `ItemIndicator` and the scroll arrows show `▼`, `✔️`, `▲` and `▼` when they have no content, and `Arrow`, `ItemIndicator` and the scroll arrows leave the document (a comment stays) while upstream renders nothing. Differences: the tests that use `ReactDOM.createPortal`, render `Toolbar.Button` with `render={<Select.Trigger />}`, or order a ref callback against the root's layout effect are in `divergences.ts` (`selectDivergences`), as is the one whose `.not.toBeVisible()` is vacuous upstream; the blur validation and the two scroll arrow tests are translated in `test/select.translated.test.ts`.
- Combobox and Autocomplete are generated over `comboboxPrimitive` and `autocompletePrimitive` (`bun scripts/ui/gen-parts.ts combobox --framework angular`, and `autocomplete`: `src/combobox/parts/`, `src/autocomplete/parts/`, the hooks and providers in `src/combobox/comboboxParts.ts`; BN-490, `docs/design/log/as-built/490-angular.md`). Autocomplete's parts are the Combobox's, which answer to `hamurAutocomplete*` selectors too; its root and `Value` are its own. `Value` (`ComboboxValue`, `AutocompleteValue`), `Collection` and `Separator` are hand-written, because they work on an `ng-container` or without a root. `ComboboxStore` and `AutocompleteStore` are types and `ComboboxRoot.aria` is gone (Decisions 107 and 111). The parts gain `state`. A closed Combobox or Autocomplete adds no document listener until it opens.
- `Combobox` is `ng-container[hamurComboboxRoot]` (inputs `name`, `form`, `id`, `required`, `readOnly`, `disabled`, `multiple`, `value` (controlled when defined at first), `defaultValue` (`null`), `open`, `defaultOpen`, `openOnInputClick` (`true`), `autoHighlight` (`true` or `'always'`), `highlightItemOnHover`, `loopFocus`, `inputValue`, `defaultInputValue`, `actionsRef`, `inputRef`, `grid`, `items`, `filteredItems`, `filter` (`null` shows every item), `itemToStringLabel`, `itemToStringValue`, `isItemEqualToValue`, `virtualized`, `inline`, `modal`, `limit`, `locale`, `autoComplete` (the form's hint); outputs `valueChange`, `openChange`, `openChangeComplete`, `inputValueChange` and `itemHighlighted`, each as `{ value | open, details }` except `openChangeComplete`), `[hamurComboboxLabel]`, `[hamurComboboxValue]`, `[hamurComboboxInput]`, `[hamurComboboxInputGroup]`, `[hamurComboboxTrigger]`, `[hamurComboboxClear]`, `[hamurComboboxIcon]`, `[hamurComboboxStatus]`, `ng-template[hamurComboboxPortal]`, `[hamurComboboxBackdrop]`, `[hamurComboboxPositioner]`, `[hamurComboboxPopup]` (`initialFocus`, `finalFocus`), `[hamurComboboxArrow]`, `[hamurComboboxList]`, `[hamurComboboxItem]` (`value`, `index`, `disabled`, `nativeButton`), `[hamurComboboxItemIndicator]`, `[hamurComboboxGroup]` (`items`), `[hamurComboboxGroupLabel]`, `[hamurComboboxChips]`, `[hamurComboboxChip]`, `[hamurComboboxChipRemove]`, `[hamurComboboxRow]`, `ng-template[hamurComboboxCollection]`, `[hamurComboboxEmpty]` and `[hamurComboboxSeparator]`; `createComboboxItems()` and `useComboboxFilter()` are upstream's `createItems` and `useFilter`. `Autocomplete` (`@hamur/ui-angular/autocomplete`, `imports: [Autocomplete]`) is `[hamurAutocompleteRoot]` (`value`, `defaultValue`, `mode`, `itemToStringValue`, `keepHighlight`, `submitOnItemClick` and the combobox's inputs that upstream's autocomplete keeps; outputs `valueChange` (the text), `openChange`, `openChangeComplete`, `itemHighlighted`) and `[hamurAutocompleteValue]`; its other parts are the combobox directives, which also match `hamurAutocomplete<Part>` (`[hamurAutocompleteInput]`, `ng-template[hamurAutocompleteCollection]`, ...). The logic of `AriaCombobox` is `useAriaCombobox` (`combobox/AriaCombobox.ts`), called from the field initializer of both roots with the roots' props as getters, and finished by `init()` in `ngOnInit`, where the inputs are bound: it keeps the controlled/uncontrolled form of `value` and `inputValue` (`createControllableState` through `optimisticState`: back-to-back events see each other's result), derives the filtered items, the selection and the query as `computed`s, runs upstream's layout effects after the render (`useRenderEffectOn`; the one that indexes the selection on close runs with the plain effects, before an unmounting popup takes its items out), and reads the query as of the last render in the handler that freezes it on close. The selection (`setSelectedValue`, the item press and the submit after it) and the highlight path (`setIndices`, the `itemHighlighted` reports and the selected index) are `ComboboxRootController` from `@hamur/ui-dom`, which reads the root's signals untracked on every call; an event-driven highlight renders soon (`scheduleRender`), and the root keeps its two selected index effects, the plain one calling `syncSelectedIndex` while closed and the render effect while open. The input value path (`setInputValue`, the interrupted reopen and the input's sync to the selected label) is the controller's too: the root's `open`, `selectedValue`, label and `items` triggers call its methods, and the label sync is released at once (`scheduleSelectedLabelSyncRelease: (r) => r()`), as a signal holds the written value before a second trigger reads it. The store is `ComboboxStore` (the Angular `ValuePopupStore`, see Select), and `store.interactions` is the view of it the interaction hooks use: an inline list counts as open and the positioner element is reported while the popup mounts. The root settles whether the input is inside the popup itself (the input only says whether it is in a positioner), so `inline` and the form value ownership reach the store in one update. A list that gets its first items hands the list navigation a new view of the list, since the navigation reads the list in effects that run before the items register. `ComboboxList` takes a function `children` (upstream's closed template) and renders `(item, index)` for each filtered item; `ng-template[hamurComboboxCollection]` does the same with a template (`let-item let-index="index"`), for the items of the enclosing `Combobox.Group` when it has `items`. A virtualized list does not use the composite list: its items register their own indexes. `Combobox.Value` and `Autocomplete.Value` render bare text, as upstream does, on an `ng-container` (`<ng-container hamurComboboxValue placeholder="none"></ng-container>`): the text goes just before the container's comment (`internals/content.ts`, which also takes a comment as the host; `children` replaces the label, content written inside the container is not used). On a `span` they render the text inside it, as before; the visually hidden dismiss buttons of a modal popup are siblings of the input and the popup that the directives insert; the hidden inputs are inserted next to the root's anchor, as Select's. Differences: the tests that use `ReactDOM.createPortal` or `createRoot`, render a part as the `render` element of another, use React's `CompositeRoot`, count renders, or order a ref callback or a sibling's first render against the root are in `divergences.ts` (`comboboxDivergences`, `autocompleteDivergences`); the blur validation is translated in `test/combobox.translated.test.ts`.
- The Combobox parts take their documented defaults from core's spec data: an input is written `input(COMBOBOX_DEFAULTS.Root.modal, { transform: booleanAttribute })`, with the full `COMBOBOX_DEFAULTS.<Part>.<prop>` path that `scripts/ui/docs/gen.ts --check` reads and compares with upstream's `@default`. Four defaults stay literals: the root's `defaultValue` and ChipRemove's `disabled` (undocumented upstream), and the internal `autoComplete` and `fillInputOnItemPress` the Combobox root passes to `useAriaCombobox`; the `keepHighlight` and `submitOnItemClick` it passes are `AUTOCOMPLETE_DEFAULTS.Root`'s. The Positioner's other defaults are the shared anchor positioning's.
- Dialog, AlertDialog, Drawer, Popover, Tooltip, PreviewCard, Menu, ContextMenu, Menubar, NavigationMenu, Toast, Select and Autocomplete read theirs the same way, from `<ID>_DEFAULTS.<Part>.<prop>`: the `input()` defaults and the `?? <default>` fallbacks (the trigger delays of Popover, Tooltip and PreviewCard, Tooltip's and Toast's Positioner `side`, Toast's `align`, Toast Provider's `timeout` and `limit`, Autocomplete's `inline` and `autoHighlight`, the Menu filter's `autoHighlight`). A class shared by several components reads the spec of the one that owns it: `DialogRootBase` (AlertDialog, Drawer) `DIALOG_DEFAULTS.Root`, the Menu parts ContextMenu lists `MENU_DEFAULTS`, the scroll arrows' slots `SELECT_DEFAULTS.ScrollUpArrow`. Literals stay where upstream documents no default: `defaultTriggerId` (`null`) of the Dialog, Popover, Tooltip, PreviewCard and Menu roots, Select Root's `defaultValue` (`null`), Select ItemIndicator's `keepMounted`, and `disabled` (`false`) of Dialog Close and Trigger, Popover Close and Trigger, Menu Input, Toast Close and Action and Select Trigger. The positioning defaults the positioners take from the shared anchor positioning (`side`, `align`, offsets, `collisionPadding`, ...) and Menu's `modal`, resolved in `@hamur/ui-dom`, are not the adapter's.
- Every other component reads its documented defaults the same way (Accordion, Avatar, Button, Checkbox, CheckboxGroup, Collapsible, CSPProvider, DirectionProvider, Field, Form, Meter, NumberField, OTPField, Progress, Radio, ScrollArea, Separator, Slider, Switch, Tabs, Toggle, ToggleGroup, Toolbar), including the fallback a number transform takes (Meter's and Progress's `min` and `max`, Slider's and NumberField's steps and bounds, NumberField ScrubArea's `pixelSensitivity`), the `?? <default>` of Accordion Root's and Collapsible Panel's `hiddenUntilFound` and `keepMounted`, Collapsible Root's `defaultOpen`, Slider Root's `thumbAlignment`, Tabs Root's `defaultValue` (`0`) and NumberField Input's `aria-roledescription`. `NumberFieldStepperButton`, shared by Increment and Decrement, keeps its `nativeButton` literal. Literals stay where upstream documents no default: `disabled` of Accordion, Collapsible and Tabs triggers, Field Control (and its `autoFocus`), Fieldset, Toolbar Root, Radio Root (and its `readOnly` and `required`) and the stepper buttons, Form's `noValidate`, NumberField Root's `defaultValue` (`null`), OTPField Root's `defaultValue` (`''`) and Slider Value's `aria-live`. Radio Group's `disabled`, `readOnly` and `required`, Field Root's `validationMode` (the Form's) and ScrollArea Root's `overflowEdgeThreshold` (core's `normalizeOverflowEdgeThreshold`) start `undefined`, so there is no literal to read; OTPField's Separator is the Separator's.

## Generic renderer (BN-438)

`src/internals/primitive.ts` renders any primitive's slots on the consumer's elements (`providePrimitive`, `injectPrimitive`, `injectPart`); the directives are generated from the descriptors by `bun scripts/ui/gen-parts.ts <id> --framework angular` (a folder `src/<id>/parts/`, selector `[base<Component><Part>]`, a typed signal input per option, an output `<key>Change` emitting `{ <key>, details }` per controlled key). Owned attributes are `host` bindings; `class` and `style` are written with `classList` and `style.setProperty`, so the consumer's own `class`, `[class]`, `style`, `id` and attributes stay. A user handler is Angular's own `(event)` and receives the native event. A change callback is an output that emits synchronously, so `details.cancel()` in the handler stops the change. The kernel's notifications raise a signal from a microtask, so they work under `provideZonelessChangeDetection` and never write a signal while Angular evaluates one (NG0600). A slot with `present` leaves the document through `useHostPresence` (a comment stays). No component uses it yet.

## Build and test

- `bun run build` in `packages/ui-angular` (`ng-packagr`, partial compilation) writes `dist/` with one secondary entry point per component (`@hamur/ui-angular/switch`, FESM plus `.d.ts`) and the primary `@hamur/ui-angular`, which re-exports them. `scripts/ui/release/angular.ts` stages the sources in `ng-entries/` (git-ignored) with one `ng-package.json` per folder, turns imports across folders into the other entry point's module id (names an entry point's `index.ts` does not export get a private `ɵ<entry>_<module>_<name>` alias there), and makes `internals` an entry point of its own (`@hamur/ui-angular/internals`, private). `scripts/ui/release/finalize.ts` then bundles the `@hamur/ui-utils` modules the output imports into `dist/vendor/utils/` and completes the manifest. `bun scripts/ui/pack-check.ts --frameworks angular` installs the packed tarball in a fresh Vite app.
- `bunx vitest run --project angular` (smoke tests with real templates) and `NEUTRAL_COMPONENTS=switch,field,fieldset,form,dialog,menu bunx vitest run --project neutral-angular` (the upstream tests through the neutral layer), in jsdom, or with `VITEST_ENV=chromium`. Use `--no-fsModuleCache` when switching `NEUTRAL_AWAIT_EVENTS`.
- `bun scripts/ui/canary.ts angular <component> [--neutral]` proves the tests reach the root directive.
- `ngc -p packages/ui-angular/tsconfig.json --noEmit` type-checks `src` and `test` with the Angular compiler (BN-682) and `bun scripts/ui/verify.ts` runs it as the `ngc angular` step. A test component whose `selector`, `template` or `imports` is computed (a loop's `kind`, a helper that builds the template) is declared as `class Host {}` followed by `Component({ ... })(Host)`, which the AOT compiler does not read; a query on such a class is declared on a `@Directive() abstract class` the host extends. A state callback for a part whose state type is not exposed is wrapped in `withState` (`test/helpers.ts`).
- The test layer is in `test/neutral`: `renderer.ts` (elements plus `createComponent` with `directives` and `bindings`; an element's directives and children are created before it is inserted, as a template's view is), `adapter.ts`, `divergences.ts` (upstream tests that cannot run, by reason). Its `renderToString` renders with `PLATFORM_ID` `'server'` (and `ngServerMode`) in the test document and `hydrate` renders on the client over the server's transfer state; it renders new nodes, so tests that hold a server element across `hydrate` are divergences (`hydrationKeepsNodes`). `test/ssr.test.ts` hydrates real templates.
- The server rendering tests (`test/ssr*.test.ts`) run in jsdom and Node only; `tsconfig.spec.json` adds the showcase's examples to the compilation for `test/ssr.showcase.test.ts`.
- `Toggle` is `[hamurToggle]`, generated since BN-468 (`bun scripts/ui/gen-parts.ts toggle --framework angular`, `src/toggle/parts/`) over `togglePrimitive`: the inputs `pressed`, `defaultPressed`, `disabled`, `value`, `nativeButton`, `className` and `styleFn` (and `type` and `form`, taken and never rendered), the `pressedChange` output (`{ pressed, details }`), `exportAs: hamurToggle` with `state`. `src/toggle/toggleParent.ts` (`injectToggleParent`) reads the ToggleGroup context and the composite root, writes core's `setParent`, and inside a group registers the element in the composite list with the roving `tabindex` (through `PartHooks.attrs`) and the focus, hover and pointer handlers after the author's. `isPressed` and `isDisabled` stay as signals, generated from `ANGULAR_NAMES`' `members` field; `TogglePressedChangeEvent` is exported from `index.ts`.

## Old paths removed (BN-453)

The generated inputs take their initial value from the descriptor's `default` as a literal (`Infinity` written as such), and the hand-written parts' spec reads are literals, since core's `spec` is gone. The internals no part imported are deleted: `animations.ts`, `floatingRoot.ts`, `focusManager.ts`, `interactions.ts`, `swipeDismiss.ts`, `valuePopup.ts`, `viewport.ts`, and `menu/MenuPart.ts`. `popups.ts` and `positioning.ts` are deleted too (BN-641).

## Popup glue removed (BN-641)

Every popup part renders on `src/internals/primitive-popup.ts`, so `src/internals/popups.ts` and `src/internals/positioning.ts` are deleted. What parts still read from them moved: `INSIDE_PRESS_SCOPE`, `insidePressScopeProvider` and `usePortalBubbling` to `src/internals/insidePressScope.ts`, and the positioner prop types (`AnchorPositioningProps`, `AnchorProp`) to `src/internals/positionerProps.ts`; `defaultInputs.ts` reads `Align`, `Side` and the other positioning types from `@hamur/ui-dom/popups/anchorPositioning` (`docs/design/log/as-built/641.md`).

The Positioner hook, the anchored Viewport host, the "within a Positioner" check and `providePopupPositioner` are in `src/internals/primitive-popup-anchored.ts` (`anchoredKit`); the generated parts of a primitive with a `positioner` slot (and `primitive-api.ts`, by the primitive's slots) pass the kit as the fifth argument of `injectPopupPart`. Dialog, AlertDialog, Drawer, FloatingPanel and Spotlight's root pass none and ship none of it (BN-584, batch 64).

## Announcement Banner

`AnnouncementBanner` from `@hamur/ui-angular/announcement-banner` is the array of `AnnouncementBannerRoot` (`hamurAnnouncementBannerRoot`), `Region`, `Status`, `Item` and `Close`.

```html
<div hamurAnnouncementBannerRoot [items]="items">
  <div hamurAnnouncementBannerStatus></div>
  <section hamurAnnouncementBannerRegion>
    <div hamurAnnouncementBannerItem value="release">
      Version 4 is out. <button hamurAnnouncementBannerClose>x</button>
    </div>
  </section>
</div>
```

`items` is the queue (`AnnouncementBannerMessage`), `{ value, priority?, announcement?, dismissible? }`; the Root shows the one with the highest priority that is not dismissed. It is a `region`, not the `banner` landmark. `dismissed`, `defaultDismissed`, `storageKey`, `storage`, `finalFocus`, `labels` and `actionsRef` are the Root's too. `readAnnouncementBannerStorage(cookieHeader, key)` reads the dismissed values of `storage="cookie"` on a server. With `storage="local"` the Root renders an inline script as its last child in server HTML, with the nonce of the CSP provider, so a dismissed message is not painted. `(dismissedChange)` emits `{ dismissed, details }`.

## Sticky

`Sticky` from `@hamur/ui-angular/sticky` is an attribute directive, `hamurSticky`, on the element to pin
(`<header hamurSticky>`), with the outputs of `onStuckChange` and `onRevealedChange`.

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

In a shadow root the style is also added there.

## Table of Contents

`import { TableOfContents } from '@hamur/ui-angular/table-of-contents'`: the array of Root, List, Item and Link; the Root has the inputs `value`, `defaultValue`, `focusTarget` and `labels` and the output `valueChange`.

```html
<nav hamurTableOfContentsRoot>
  <ul hamurTableOfContentsList>
    <li hamurTableOfContentsItem>
      <a hamurTableOfContentsLink href="#install">Install</a>
      <ul hamurTableOfContentsList>
        <li hamurTableOfContentsItem><a hamurTableOfContentsLink href="#options">Options</a></li>
      </ul>
    </li>
  </ul>
</nav>
```

The Root is a `<nav>` named "On this page" (`labels`, `aria-label` or `aria-labelledby` replace it);
the current Link has `aria-current="location"`, and it and its Item have `data-active`. The browser
follows a Link, so the page scrolls as its CSS says (`scroll-behavior`, `scroll-padding-top`,
`scroll-margin-top`); a Root that scrolls itself needs `overflow-y: auto` or `scroll`.

## Header

`Header` from `@hamur/ui-angular/header` is the array of `HeaderRoot` (`<header hamurHeader>`) and
`HeaderRow` (`<div hamurHeaderRow>`, with a `scrollPolicy` of `sticky`, `static`, `hide` or
`compact`), with the outputs of `onStuckChange`, `onHiddenChange` and `onCompactChange`.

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

`Repeater` from `@hamur/ui-angular/repeater` is the array of `RepeaterRoot`, `RepeaterList`,
`RepeaterItem`, `RepeaterAdd`, `RepeaterRemove`, `RepeaterHandle`, `RepeaterMoveButton` and
`RepeaterUndo`. A directive cannot render its children from a function: render an Item for each entry
of the List's `rows()` signal, tracked by `row.key`.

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

```html
<div hamurRepeaterRoot name="lines" [defaultValue]="lines" [createItem]="newLine">
  <ul hamurRepeaterList #list="hamurRepeaterList">
    @for (row of list.rows(); track row.key) {
    <li hamurRepeaterItem [value]="row.item">
      <input [name]="row.name('title') ?? ''" [value]="row.item.title" />
      <button hamurRepeaterRemove>Remove</button>
    </li>
    }
  </ul>
  <button hamurRepeaterAdd>Add line</button>
  <button hamurRepeaterUndo>Undo remove</button>
</div>
```

## Search Highlight

`SearchHighlight` from `@hamur/ui-angular/search-highlight` is the array of `SearchHighlightRoot`
(`hamurSearchHighlightRoot`), `SearchHighlightSearch` (`hamurSearchHighlightSearch`, a Search Field
whose value is the query: put the Search Field's input, icon and clear inside), `SearchHighlightContent`,
`SearchHighlightCount`, `SearchHighlightPrevious` and `SearchHighlightNext`. Put the last two on a
`<button>`.

```html
<div hamurSearchHighlightRoot>
  <div hamurSearchHighlightSearch>
    <input hamurSearchFieldInput aria-label="Find" />
  </div>
  <div hamurSearchHighlightCount></div>
  <button hamurSearchHighlightPrevious>Previous</button>
  <button hamurSearchHighlightNext>Next</button>
  <div hamurSearchHighlightContent>...</div>
</div>
```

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
import { SectionNav } from '@hamur/ui-angular/section-nav' // imports: [SectionNav]
```

```html
<nav hamurSectionNavRoot aria-label="Repository">
  <ul hamurSectionNavList>
    <li hamurSectionNavItem><a hamurSectionNavLink href="/code" [active]="true">Code</a></li>
    <li hamurSectionNavItem><a hamurSectionNavLink href="/issues">Issues</a></li>
    <li hamurSectionNavIndicator [renderBeforeHydration]="true"></li>
  </ul>
</nav>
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

`LoadingOverlay` from `@hamur/ui-angular/loading-overlay` is the array of `LoadingOverlayRoot`
(`hamurLoadingOverlayRoot`), `LoadingOverlayContent` and `LoadingOverlayOverlay`, with the output
`blockedChange` for `onBlockedChange`.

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

`SaveBar` from `@hamur/ui-angular/save-bar` is the array of `SaveBarRoot` (`hamurSaveBarRoot`, on an
`ng-container`), `SaveBarBar`, `SaveBarStatus`, `SaveBarSave` and `SaveBarDiscard`, with the outputs
`discard` (the event details) and `dirtyChange` (`{ dirty, details }`); `onActionError` is an
input. `#bar="hamurSaveBarRoot"` gives `bar.actions`, as `actionsRef` does. Render the Status
beside the Bar, never inside it, and give it no content. Position the Bar in your CSS and hide it
with `[data-hidden]`.

## Reasoning Disclosure

`import { ReasoningDisclosure } from '@hamur/ui-angular/reasoning-disclosure'`: the directives `hamurReasoningDisclosureRoot`, `-Trigger`, `-Time`, `-Panel`, `-Viewport` and `-Status`, for `imports: [ReasoningDisclosure]`, over dom's
`reasoningDisclosurePrimitive`. A block for the output of a run, such as the reasoning of an assistant
or a tool call.

The app gives `status` (`running`, `done` or `error`). The block opens while the run goes on and closes
`closeDelay` after it is done, unless the reader has opened, closed or used it. Time says how long the
run has taken (`duration` for a stored message), the Viewport stays at its end while running, and the
Status says once that the run ended; place it outside the Trigger and the Panel, and leave it out
inside a Log.

## Rolling Number

`RollingNumber` from `@hamur/ui-angular/rolling-number` is a component on your element
(`<span hamurRollingNumber [value]="total"></span>`) that renders its own content.

The digits that differ roll when `value` changes, up when it grows and down when it shrinks
(`trend`); `[animated]="false"` or reduced motion swaps them at once. A visually hidden copy holds the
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

## Camera Capture

`CameraCapture` from `@hamur/ui-angular/camera-capture` is the array of the ten directives.

```html
<div hamurCameraCaptureRoot (capture)="upload($event.value)">
  <video hamurCameraCaptureVideo></video>
  <img hamurCameraCapturePreview />
  <div hamurCameraCaptureErrorMessage></div>
  <button hamurCameraCaptureStartTrigger>Start camera</button>
  <button hamurCameraCaptureCaptureTrigger>Take photo</button>
  <button hamurCameraCaptureRetakeTrigger>Retake</button>
  <button hamurCameraCaptureConfirmTrigger>Use photo</button>
  <button hamurCameraCaptureStopTrigger>Stop</button>
  <select hamurCameraCaptureDeviceSelect></select>
</div>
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

`Stories` from `@hamur/ui-angular/stories` is the array of `StoriesRoot`, `StoriesProgress`,
`StoriesProgressSegment`, `StoriesAutoplayControl`, `StoriesMuteButton`, `StoriesViewport`,
`StoriesItem`, `StoriesPrevious` and `StoriesNext`, attributes such as `<div hamurStoriesRoot>`. The
Root has the outputs `valueChange`, `playingChange`, `mutedChange`, `itemSeen` (`{ value, details }`,
where `value` is the index), `complete` and `startReached`.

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

`SwipeActions` from `@hamur/ui-angular/swipe-actions` is the array of the five directives
(`hamurSwipeActionsRoot`, `hamurSwipeActionsContent`, `hamurSwipeActionsActions`,
`hamurSwipeActionsAction`, `hamurSwipeActionsTrigger`), with the outputs `openSideChange` and
`openSideChangeComplete` and `actions.open(side)` on the exported Root.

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

### Animated Image

Not in upstream. `AnimatedImage` is the array of Root, PlayControl, Picture, Source, Image and
Still, generated over dom's `animatedImagePrimitive`. A directive cannot wrap its element, so with
`stillSrc` the template writes the `<picture>` and its `<source>`; the Source leaves the DOM once
the image plays. Bind `src` (`[src]`): a static attribute makes the browser fetch the animation
before the directive runs.

```html
<div hamurAnimatedImageRoot (playingChange)="onPlayingChange($event)">
  <button hamurAnimatedImagePlayControl></button>
  <picture hamurAnimatedImagePicture>
    <source hamurAnimatedImageSource stillSrc="cat.png" />
    <img hamurAnimatedImageImage alt="A cat" [src]="'cat.gif'" stillSrc="cat.png" />
  </picture>
</div>
```

Without `stillSrc`, write the `<img hamurAnimatedImageImage>` and after it a
`<canvas hamurAnimatedImageStill>`.

## Zoomable View

`ZoomableView` from `@hamur/ui-angular/zoomable-view` is the array of `ZoomableViewRoot`
(`hamurZoomableViewRoot`), `ZoomableViewViewport`, `ZoomableViewContent`, `ZoomableViewZoomIn`,
`ZoomableViewZoomOut`, `ZoomableViewReset`, `ZoomableViewPan` (with a `direction`) and
`ZoomableViewValue`, with the outputs `zoomChange` and `panChange`. For a picture, write
`<img hamurZoomableViewContent />`.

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
