import {
  dialogBrowserDivergences,
  dialogDivergences,
  dialogJsdomDivergences,
} from './divergences-dialogs.ts'
import {
  menuBrowserDivergences,
  menuDivergences,
  menuJsdomDivergences,
} from './divergences-menus.ts'
import {
  layoutBrowserDivergences,
  layoutDivergences,
  layoutJsdomDivergences,
} from './divergences-layout.ts'
import { popupDivergences, popupJsdomDivergences } from './divergences-popups.ts'
import { utilitiesBrowserDivergences, utilitiesDivergences } from './divergences-utilities.ts'
import {
  textBrowserDivergences,
  textDivergences,
  textJsdomDivergences,
} from './divergences-text.ts'
import {
  listBrowserDivergences,
  listDivergences,
  listJsdomDivergences,
} from './divergences-lists.ts'
import {
  navigationBrowserDivergences,
  navigationDivergences,
  navigationJsdomDivergences,
} from './divergences-navigation.ts'
import {
  colorBrowserDivergences,
  colorDivergences,
  colorJsdomDivergences,
} from './divergences-color.ts'
import {
  collectionsBrowserDivergences,
  collectionsDivergences,
  collectionsJsdomDivergences,
} from './divergences-collections.ts'
import {
  fieldsBrowserDivergences,
  fieldsDivergences,
  fieldsJsdomDivergences,
} from './divergences-fields.ts'
import {
  calendarsBrowserDivergences,
  calendarsDivergences,
  calendarsJsdomDivergences,
} from './divergences-calendars.ts'
import {
  pickersBrowserDivergences,
  pickersDivergences,
  pickersJsdomDivergences,
} from './divergences-pickers.ts'
import {
  listsWave5BrowserDivergences,
  listsWave5Divergences,
  listsWave5JsdomDivergences,
} from './divergences-lists-wave5.ts'
import { cameraCaptureDivergences } from './divergences-camera-capture.ts'
import { logBrowserDivergences, logDivergences } from './divergences-log.ts'
import { swipeActionsDivergences } from './divergences-swipe-actions.ts'
import {
  searchHighlightBrowserDivergences,
  searchHighlightDivergences,
} from './divergences-search-highlight.ts'
import {
  treesBrowserDivergences,
  treesDivergences,
  treesJsdomDivergences,
} from './divergences-trees.ts'

/**
 * What the web neutral run (`neutral-web`) does not execute, by reason (02 · Web Components, the
 * package README's "Known differences"). A name is a fragment of the full test name.
 */

/**
 * An element is the author's already: a part has no `render` prop, so the conformance suite's
 * `render` tests and the prop forwarding tests that render through it cannot be written.
 */
export const noRender = [
  'Base UI component API > prop: render > ',
  'prop forwarding > forwards custom props to the customized element defined',
  'prop forwarding > forwards the custom `style` attribute defined on the render element',
  '> prop: render > ',
  // A Button that is not a native button is a `render` of another element.
  '<Button /> > prop: nativeButton > custom element: ',
  '<Button /> > prop: nativeButton > custom link element: ',
  '<Button /> > prop: disabled > custom element: ',
  '<Button /> > prop: focusableWhenDisabled > custom element: ',
  '<Avatar.Image /> > animations > does not replay the enter animation for a cached image on hydration',
  '<Avatar.Image /> > cached images > does not flash fallback for a cached image during SSR hydration',
  '<Avatar.Image /> > prop: keepMounted > keeps the status reported by an element that does not forward a ref',
  '<Avatar.Image /> > prop: keepMounted > preserves loaded status when the render element changes',
  '<Avatar.Image /> > prop: keepMounted > reports an error when there is no source',
  '<Checkbox.Root /> > Form > submits the form once with Enter when rendered as a native button',
  '<Checkbox.Root /> > Form > submits the form with Enter when readOnly',
  '<Checkbox.Root /> > can render a native button',
  '<Checkbox.Root /> > id > defers an explicit id until hydration but keeps Field.Label associated during SSR (nativeButton=false)',
  '<Checkbox.Root /> > id > defers an explicit id until hydration but keeps Field.Label associated during SSR (nativeButton=true)',
  '<Checkbox.Root /> > id > does not reuse an unmounted Checkbox id for a keyed id-less Checkbox (nativeButton=false)',
  '<Checkbox.Root /> > id > does not reuse an unmounted Checkbox id for a keyed id-less Checkbox (nativeButton=true)',
  '<Checkbox.Root /> > id > drops an explicit id when the prop is removed (nativeButton=false)',
  '<Checkbox.Root /> > id > drops an explicit id when the prop is removed (nativeButton=true)',
  "<Checkbox.Root /> > prefers a render element's `aria-label` over an associated label",
  '<Checkbox.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=false)',
  '<Checkbox.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=true)',
  '<Checkbox.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=false)',
  '<Checkbox.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=true)',
  '<Checkbox.Root /> > with native <label> > assigns a root id to a valueless native button in a parent checkbox group',
  '<Checkbox.Root /> > with native <label> > assigns an input id to a valueless child in a parent checkbox group',
  '<Checkbox.Root /> > with native <label> > falls back to the Field control id when id is empty',
  '<Checkbox.Root /> > with native <label> > should associate `id` with the native button when `nativeButton=true`',
  '<Checkbox.Root /> with the React 17 id fallback > assigns the label association once the fallback ids arrive (nativeButton=false)',
  '<Checkbox.Root /> with the React 17 id fallback > assigns the label association once the fallback ids arrive (nativeButton=true)',
  '<Checkbox.Root /> with the React 17 id fallback > does not reuse an unmounted Checkbox id for a keyed id-less Checkbox (nativeButton=false)',
  '<Checkbox.Root /> with the React 17 id fallback > does not reuse an unmounted Checkbox id for a keyed id-less Checkbox (nativeButton=true)',
  '<Checkbox.Root /> with the React 17 id fallback > drops an explicit id when the prop is removed (nativeButton=false)',
  '<Checkbox.Root /> with the React 17 id fallback > drops an explicit id when the prop is removed (nativeButton=true)',
  '<Checkbox.Root /> with the React 17 id fallback > wires parent aria-controls once the fallback ids are assigned (nativeButton=false)',
  '<Checkbox.Root /> with the React 17 id fallback > wires parent aria-controls once the fallback ids are assigned (nativeButton=true)',
  '<CheckboxGroup /> > Field > ignores a disabled required checkbox when validating the group',
  '<CheckboxGroup /> > Field > revalidates when the controlled value changes externally',
  '<CheckboxGroup /> > Field > validates with the group value when toggling the parent checkbox',
  '<CheckboxGroup /> > Field.Label > keeps checkbox ids unique in a shared Field.Root during SSR (nativeButton=false)',
  '<CheckboxGroup /> > Field.Label > keeps checkbox ids unique in a shared Field.Root during SSR (nativeButton=true)',
  '<CheckboxGroup /> > Field.Label > keeps checkbox ids unique when the group shares one Field.Root (nativeButton=false)',
  '<CheckboxGroup /> > Field.Label > keeps checkbox ids unique when the group shares one Field.Root (nativeButton=true)',
  '<CheckboxGroup /> > Field.Label > keeps ids unique without allValues in a shared Field.Root (nativeButton=false)',
  '<CheckboxGroup /> > Field.Label > keeps ids unique without allValues in a shared Field.Root (nativeButton=true)',
  '<Field.Control /> > avoids rerendering for uncontrolled input changes',
  '<Field.Control /> > renders once per keystroke for controlled input changes',
  '<Field.Control /> > sets filled state from a controlled value on a custom element',
  '<Field.Item /> > prop: disabled > reflects disabled state on the item',
  '<Field.Label /> > dev warnings > does not warn when the render function returns no element',
  '<Field.Label /> > dev warnings > errors if nativeLabel=true but ref is not a label',
  '<Field.Label /> > when nativeLabel={false}, clicking focuses the associated control',
  '<Field.Root /> with the React 17 id fallback > reports label mismatches without the owner-stack API',
  '<Fieldset.Root /> > passes disabled to rendered Base UI roots',
  '<Radio.Root /> > associates `id` with the native button when `nativeButton=true`',
  '<Radio.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  "<Radio.Root /> > prefers a render element's `aria-label` over an associated label",
  '<Radio.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=false)',
  '<Radio.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=true)',
  '<Radio.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=false)',
  '<Radio.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=true)',
  '<RadioGroup /> > Fieldset > keeps inputRef available after an ancestor fieldset is enabled',
  '<RadioGroup /> > Fieldset > labels the radio group from the fieldset legend',
  '<RadioGroup /> > Fieldset > updates label precedence without retaining replaced or unmounted IDs',
  '<RadioGroup /> > cleans up inputRef bindings when selecting, clearing, and unmounting',
  '<RadioGroup /> > points inputRef to the first radio input when nativeButton wraps a button',
  '<RadioGroup /> > skips disabled radios when assigning inputRef',
  '<Switch.Root /> > Field > Field.Description',
  '<Switch.Root /> > Field > Field.Label > explicit association > when rendering a non-native button',
  '<Switch.Root /> > Field > Field.Label > explicit association > when rendering a non-native label',
  '<Switch.Root /> > Field > Field.Label > explicit association > when the label is sibling to the switch',
  '<Switch.Root /> > Field > Field.Label > implicit > sets `for` on the label',
  '<Switch.Root /> > can render a native button',
  "<Switch.Root /> > extra props > prefers a render element's `aria-label` over an associated label",
  '<Switch.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=false)',
  '<Switch.Root /> > prop: onClick > does not propagate to ancestors when stopPropagation() is called (nativeButton=true)',
  '<Switch.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=false)',
  '<Switch.Root /> > prop: onClick > propagates a single click event to ancestors per user click (nativeButton=true)',
  '<Switch.Root /> > with native <label> > should associate `id` with the native button when `nativeButton=true`',
  'useCheckboxGroupParent > keeps a custom child id in aria-controls',
  'useCheckboxGroupParent > keeps a rendered child id in aria-controls (nativeButton=false)',
  'useCheckboxGroupParent > keeps a rendered child id in aria-controls (nativeButton=true)',
  '<Slider.Control /> > degrades safely when a custom render function drops the control ref',
  '<Slider.Thumb /> > settles when the rendered component recreates its merged ref',
  '<Slider.Thumb /> > prop: children > renders the nested input when using the short form render prop',
  '<Slider.Thumb /> > prop: children > renders the nested input when using the long form render prop',
  '<Slider.Thumb /> > prop: thumbAlignment > disconnects its ResizeObserver when the slider unmounts during the mount measurement',
  '<Collapsible.Panel /> > unmounts a panel that mounts after the close has already entered the ending phase',
  '<Collapsible.Panel /> > CSS transitions > finishes closing when the render function removes the panel element',
  '<Collapsible.Panel /> > CSS transitions > keeps the measured size when an open animation finishes during a close commit',
  '<Collapsible.Panel /> > CSS animations > animates on reopen after an initially open panel is removed by the render function',
  '<Collapsible.Trigger /> > removes a disabled non-native trigger from the tab order',
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the root is portaled through render',
  // ToggleGroup, Toolbar, Tabs, Accordion and ScrollArea (BN-556); a Toolbar.Button or Toolbar.Input rendering another component is a `render` of it
  '<Accordion.Item /> > state > does not report hidden=true after the item has started opening',
  '<Accordion.Root /> > keyboard interactions > key: Enter toggles the Accordion open state with ',
  '<Accordion.Root /> > keyboard interactions > key: Space toggles the Accordion open state with ',
  '<Accordion.Root /> > keyboard activation timing > opens and closes on Space keyup when rendering ',
  '<Accordion.Trigger /> > removes a disabled non-native trigger from the tab order',
  '<Accordion.Trigger /> > keeps a non-native trigger tabbable',
  '<ScrollArea.Content /> > supports a custom content renderer that does not forward its ref',
  '<ScrollArea.Scrollbar /> > supports a custom scrollbar renderer that does not forward its ref',
  '<Tabs.Indicator /> > exposes null active tab state when the selected value has no matching tab',
  '<Tabs.Indicator /> > rendering > keeps observing a tab whose rendered element type changes',
  '<Tabs.Indicator /> > rendering > perf: single tab resize does not fan out excessive indicator rerenders',
  '<Tabs.List /> > keyboard navigation > skips a natively disabled tab in a single keypress',
  '<Tabs.Root /> > activation direction > should set the `data-activation-direction` attribute on the tabs root with ',
  '<Tabs.Root /> > activation direction > should update `data-activation-direction` on programmatic value changes with ',
  '<Tabs.Root /> > activation direction > should compute correct direction ',
  '<Tabs.Tab /> > prop: nativeButton > renders as an anchor and toggles selection when `nativeButton` is false',
  '<Tabs.Tab /> > prop: nativeButton > settles when the rendered component recreates its merged ref',
  '<Tabs.Tab /> > state > exposes tab activation direction through the render prop',
  '<Toolbar.Button /> > prop: nativeButton > custom element: ',
  '<Toolbar.Button /> > rendering other Base UI components > ',
  '<Toolbar.Input /> > rendering NumberField > ',
]

/**
 * The element is the part's custom element (`<hamur-separator>`, an `HTMLElement`), not an element
 * of the slot's tag (`HTMLDivElement`), so the conformance suite's `refInstanceof` does not hold.
 * A part that wraps a native control passes: the ref is the control.
 */
export const customElementRef = [
  '<Separator /> > Base UI component API > ref > attaches the ref',
  '<Collapsible.Root /> > Base UI component API > ref > attaches the ref',
  '<Collapsible.Panel /> > Base UI component API > ref > attaches the ref',
  '<Meter.Root /> > Base UI component API > ref > attaches the ref',
  '<Meter.Track /> > Base UI component API > ref > attaches the ref',
  '<Meter.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Meter.Label /> > Base UI component API > ref > attaches the ref',
  '<Meter.Value /> > Base UI component API > ref > attaches the ref',
  '<Progress.Root /> > Base UI component API > ref > attaches the ref',
  '<Progress.Track /> > Base UI component API > ref > attaches the ref',
  '<Progress.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Progress.Label /> > Base UI component API > ref > attaches the ref',
  '<Progress.Value /> > Base UI component API > ref > attaches the ref',
  '<Avatar.Fallback /> > Base UI component API > ref > attaches the ref',
  '<Avatar.Root /> > Base UI component API > ref > attaches the ref',
  '<Checkbox.Root /> > Base UI component API > ref > attaches the ref',
  '<CheckboxGroup /> > Base UI component API > ref > attaches the ref',
  '<Field.Description /> > Base UI component API > ref > attaches the ref',
  '<Field.Error /> > Base UI component API > ref > attaches the ref',
  '<Field.Item /> > Base UI component API > ref > attaches the ref',
  '<Field.Root /> > Base UI component API > ref > attaches the ref',
  '<Fieldset.Legend /> > Base UI component API > ref > attaches the ref',
  '<Radio.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Radio.Root /> > Base UI component API > ref > attaches the ref',
  '<RadioGroup /> > Base UI component API > ref > attaches the ref',
  '<Switch.Root /> > Base UI component API > ref > attaches the ref',
  '<Switch.Thumb /> > Base UI component API > ref > attaches the ref',
  '<NumberField.Group /> > Base UI component API > ref > attaches the ref',
  '<NumberField /> > Base UI component API > ref > attaches the ref',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > ref > attaches the ref',
  '<NumberField.ScrubArea /> > Base UI component API > ref > attaches the ref',
  '<Slider.Root /> > Base UI component API > ref > attaches the ref',
  '<Slider.Label /> > Base UI component API > ref > attaches the ref',
  '<Slider.Value /> > Base UI component API > ref > attaches the ref',
  '<Slider.Control /> > Base UI component API > ref > attaches the ref',
  '<Slider.Track /> > Base UI component API > ref > attaches the ref',
  '<Slider.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Slider.Thumb /> > Base UI component API > ref > attaches the ref',
  '<OTPField.Root /> > Base UI component API > ref > attaches the ref',
  '<ToggleGroup /> > Base UI component API > ref > attaches the ref',
  '<Toolbar.Root /> > Base UI component API > ref > attaches the ref',
  '<Toolbar.Group /> > Base UI component API > ref > attaches the ref',
  '<Toolbar.Separator /> > Base UI component API > ref > attaches the ref',
  '<Tabs.Root /> > Base UI component API > ref > attaches the ref',
  '<Tabs.List /> > Base UI component API > ref > attaches the ref',
  '<Tabs.Panel /> > Base UI component API > ref > attaches the ref',
  '<Tabs.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Accordion.Root /> > Base UI component API > ref > attaches the ref',
  '<Accordion.Item /> > Base UI component API > ref > attaches the ref',
  '<Accordion.Header /> > Base UI component API > ref > attaches the ref',
  '<Accordion.Panel /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Root /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Viewport /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Content /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Scrollbar /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Thumb /> > Base UI component API > ref > attaches the ref',
  '<ScrollArea.Corner /> > Base UI component API > ref > attaches the ref',
]

/**
 * A part outside its root waits for one (by `closest()`, or the root its `for` names) instead of
 * throwing: markup upgrades in any order, so a part may connect before its root does.
 */
export const partWaitsForRoot = [
  '<Collapsible.Trigger /> > throws when rendered outside a Collapsible.Root',
  '<Meter.Label /> > throws a descriptive error when rendered outside <Meter.Root>',
  '<Progress.Label /> > throws a descriptive error when rendered outside <Progress.Root>',
  '<Checkbox.Indicator /> > Base UI component API > prop: className > should apply the className to the root element when passed as a string',
  '<Checkbox.Indicator /> > throws a descriptive error when rendered outside <Checkbox.Root>',
  '<Fieldset.Legend /> > throws a descriptive error when rendered outside <Fieldset.Root>',
  '<Switch.Thumb /> > throws a descriptive error when rendered outside <Switch.Root>',
  '<NumberField.Input /> > throws a descriptive error when rendered outside <NumberField.Root>',
  '<NumberField.ScrubAreaCursor /> > throws a descriptive error when rendered outside <NumberField.ScrubArea>',
  '<Slider.Control /> > throws a descriptive error when rendered outside <Slider.Root>',
  '<OTPField.Input /> > throws a descriptive error when rendered outside <OTPField.Root>',
  '<Accordion.Item /> > throws when rendered outside an Accordion.Root',
  '<Accordion.Header /> > throws when rendered outside an Accordion.Item',
  '<Tabs.Panel /> > throws a descriptive error when rendered outside <Tabs.Root>',
  '<Tabs.Tab /> > throws a descriptive error when rendered outside <Tabs.List>',
  '<Toolbar.Separator /> > throws a descriptive error when rendered outside Toolbar.Root',
  '<ScrollArea.Viewport /> > throws a descriptive error when rendered outside <ScrollArea.Root>',
  '<ScrollArea.Content /> > throws a descriptive error when rendered outside <ScrollArea.Viewport>',
  '<ScrollArea.Thumb /> > throws a descriptive error when rendered outside <ScrollArea.Scrollbar>',
]

/**
 * The server side of the package is `renderAttributes` for a server template (its parity is the
 * web column of `scripts/ui/ssr-html/ssr-html.ts`); the adapter has no `renderToString` of a tree.
 */
export const serverRendering = [
  ' > server-side rendering > ',
  '<ReasoningDisclosure /> > server rendering > ',
  '<Avatar.Image /> > prop: keepMounted > renders the image in the server HTML and resolves cached images on hydration',
  '<CheckboxGroup /> > Field.Label > associates Field.Label with a grouped Checkbox during SSR (nativeButton=false, parent=false)',
  '<CheckboxGroup /> > Field.Label > associates Field.Label with a grouped Checkbox during SSR (nativeButton=false, parent=true)',
  '<CheckboxGroup /> > Field.Label > associates Field.Label with a grouped Checkbox during SSR (nativeButton=true, parent=false)',
  '<CheckboxGroup /> > Field.Label > associates Field.Label with a grouped Checkbox during SSR (nativeButton=true, parent=true)',
  '<CheckboxGroup /> > Field.Label > labels the group rather than pointing Field.Label at one checkbox inside it',
  '<CheckboxGroup /> > Field.Label > points parent aria-controls at the children once they register (nativeButton=false)',
  '<CheckboxGroup /> > Field.Label > points parent aria-controls at the children once they register (nativeButton=true)',
  '<Field.Control /> > should sync focused state when autoFocus is used with SSR',
  '<Field.Root /> > does not set `aria-labelledby` during SSR when Field.Label is absent',
  '<Field.Root /> > falls back to a generated id when the control id is removed',
  '<Field.Root /> > keeps `aria-labelledby` valid when toggling from Checkbox.Root to Select.Root after hydration',
  '<Field.Root /> > removes `aria-labelledby` when Field.Label is removed after hydration',
  '<Fieldset.Legend /> > does not set `aria-labelledby` during SSR when legend is absent',
  '<Fieldset.Legend /> > sets `aria-labelledby` after hydration without a custom legend id',
  '<Slider.Thumb /> > ARIA attributes > formats aria-valuetext with en-US until hydrated, then with the runtime locale',
  '<OTPField.Root /> with the React 17 id fallback > omits generated slot ids during SSR until the client fallback is assigned',
  '<OTPField.Root /> > value handling > prop: validationType > hidden validation input > renders the hidden validation input with an alphanumeric pattern during SSR',
  '<Accordion.Root /> > ARIA attributes > preserves generated part associations during hydration',
  '<Tabs.Indicator /> > pre-hydration rendering > ',
  '<Slider.Root /> range variables > renders them on the server and hydrates them',
]

/**
 * A value part has no children function (an element's children are markup): it shows the
 * formatted value, which `format` and `locale` shape. `Field.Validity` is only a children
 * function, so the web package has no element for it.
 */
export const noChildrenFunction = [
  '<Meter.Value /> > prop: children > ',
  '<Progress.Value /> > prop: children > ',
  '<Field.Validity /> > defers badInput during required change revalidation',
  '<Field.Validity /> > surfaces valueMissing immediately after a stale custom error in onBlur mode',
  '<Field.Validity /> > surfaces valueMissing immediately after a stale custom error in onSubmit mode',
  '<Field.Validity /> > validationMode=onBlur > should correctly pass errors when validate function returns a string',
  '<Field.Validity /> > validationMode=onBlur > should correctly pass errors when validate function returns an array of strings',
  '<Field.Validity /> > validationMode=onBlur > should pass validity data',
  '<Field.Validity /> > validationMode=onSubmit > should pass validity data',
  '<Slider.Value /> > prop: children > accepts a render function',
  // They read the validity `Field.Validity` passes to its children.
  '<Field.Root /> > prop: validationMode > onBlur > does not publish errors while `valueMissing` is suppressed',
  '<Field.Root /> > custom validity ownership > keeps other native errors deferred while a message set outside the field survives',
]

/**
 * The author's listeners on a native control are the browser's and run before the part's
 * handling (the README's "Event order"): a disabled part keeps its own handling from running, not
 * the author's `onClick`, `onMouseDown` or `onPointerDown` on the control.
 */
export const authorListenersFirst = [
  '<Button /> > prop: disabled > native button: uses the disabled attribute and is not focusable',
  '<Button /> > prop: focusableWhenDisabled > native button: prevents interactions but remains focusable',
  '<Button /> > prop: focusableWhenDisabled > native button: allows hover handlers while blocking activation',
  '<Button /> > prop: focusableWhenDisabled > keeps focus and suppresses interactions after becoming disabled',
  '<Toolbar.Button /> > prop: disabled > disables the button',
  '<Toolbar.Button /> > prop: disabled > allows hover handlers while blocking activation',
  '<Button /> prop: clickAction > ignores a click made while one is pending, and does not call onClick for it',
]

/**
 * An absent part keeps its element, `hidden`, its children out of the document until it is
 * present (02 · Web Components, As built BN-552 and BN-554): the tests expect no element, or an
 * exit animation that ends in its removal.
 */
export const absentPartKeepsElement = [
  '<ReasoningDisclosure /> > on a clock > markup > names the Panel by the Trigger only while open',
  '<Collapsible.Root /> > collapsible status > does not toggle or call onOpenChange when clicked while disabled',
  '<Collapsible.Root /> > BaseUIChangeEventDetails > eventDetails.cancel() prevents opening while uncontrolled',
  '<Collapsible.Root /> > open state > controlled trigger presses request open and close state changes',
  '<Collapsible.Root /> > open state > controlled mode',
  '<Collapsible.Root /> > open state > uncontrolled mode',
  '<Collapsible.Root /> > keyboard interactions > key: Enter does not toggle or call onOpenChange when disabled',
  '<Collapsible.Root /> > keyboard interactions > key: Space does not toggle or call onOpenChange when disabled',
  '<Collapsible.Panel /> > CSS transitions > unmounts a zero-size panel without waiting for unrelated transitions',
  '<Avatar.Image /> > prop: keepMounted > resets the status when the source changes to an unloaded one',
  '<Checkbox.Indicator /> > animations > applies data-ending-style before unmount',
  '<Checkbox.Indicator /> > animations > removes all indicators in a single commit when multiple checkboxes are unchecked',
  '<Checkbox.Indicator /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Checkbox.Indicator /> > should not render indicator by default',
  '<Checkbox.Indicator /> > should remove the indicator when there is no exit animation defined',
  '<Field.Error /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Radio.Indicator /> > animations > applies data-ending-style before unmount',
  '<Radio.Indicator /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Radio.Indicator /> > should remove the indicator when there is no exit animation defined',
  '<NumberField /> > Field > prop: validationMode > onBlur',
  '<NumberField /> > Field > prop: validationMode > onSubmit',
  '<NumberField /> > Form > clears external errors on change',
  '<NumberField /> > Form > focuses the input when the field receives an error from Form',
  '<NumberField /> > Form > revalidates immediately after form submission errors using increment button',
  '<NumberField /> > Form > triggers native HTML validation on submit',
  '<NumberField.ScrubAreaCursor /> > does not render after a quick tap when pointer lock resolves later',
  '<NumberField.ScrubAreaCursor /> > does not render when using touch input',
  '<NumberField.ScrubAreaCursor /> > handles pointer lock denial through requestPointerLock API',
  '<NumberField.ScrubAreaCursor /> > only renders a cursor for the active scrub area',
  '<NumberField.ScrubArea /> > tracks visual viewport scale and removes scrub listeners after pointer lock exits',
  '<Slider.Root /> > Form > clears external errors on change',
  '<Slider.Root /> > Field > prop: validate > validationMode=onSubmit',
  // Each title below fails only on the kept element: with a `hidden` element read as absent, it
  // passes in jsdom and Chromium (batch 35).
  '<Avatar.Image /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Field.Error /> > animations > applies data-ending-style before unmount',
  '<Field.Root /> > custom validity ownership > ignores a message set outside the field on a control barred from validation',
  '<Field.Root /> > prop: validate > async validation pending state > retires a resolved async error to neutral while revalidating in onSubmit mode',
  '<Field.Root /> > prop: validate > uses the Field.Control name fallback when the Field.Root name is removed',
  '<Field.Root /> > prop: validateDebounceTime > drops a pending debounced validation when the control unmounts',
  '<Field.Root /> > prop: validateDebounceTime > drops an in-flight async validation when the control unmounts',
  '<Form /> > prop: errors > does not run field validation on change for onBlur mode when invalid prop is true',
  '<Form /> > prop: errors > removes errors for every field that changes within a single commit',
  '<Checkbox.Root /> > Form > clears external errors on change',
  '<Checkbox.Root /> > Form > triggers native HTML validation on submit',
  '<CheckboxGroup /> > Field > keeps a required error while another required checkbox in the group is unchecked',
  '<CheckboxGroup /> > Field > keeps validating the remaining required checkbox after a checked sibling unmounts',
  '<CheckboxGroup /> > Field > validationMode=onBlur keeps the error until every required checkbox is ticked',
  '<CheckboxGroup /> > Field > validationMode=onChange keeps the error until every required checkbox is ticked',
  '<Field.Error /> > prop: match > ignores empty Form error arrays',
  '<Field.Error /> > prop: match > ignores inherited Form error properties',
  '<Field.Error /> > prop: match > uses `match={false}` as the default slot for client validation errors',
  '<Field.Error /> > prop: match > uses the Field.Control name fallback for Form errors',
  '<Field.Root /> > custom validity ownership > clears the message it set itself',
  '<Field.Root /> > custom validity ownership > does not restore a message that was withdrawn while its own one was installed',
  '<Field.Root /> > prop: validate > async validation pending state > keeps a previously resolved error while revalidating in onBlur mode',
  '<Field.Root /> > prop: validate > async validation pending state > keeps a previously resolved error while revalidating in onChange mode',
  '<Field.Root /> > prop: validate > async validation pending state > publishes neutral validity while a validator is in flight in onBlur mode',
  '<Field.Root /> > prop: validate > async validation pending state > publishes neutral validity while a validator is in flight in onChange mode',
  '<Field.Root /> > prop: validate > async validation pending state > publishes neutral validity while a validator is in flight in onSubmit mode',
  '<Field.Root /> > prop: validate > async validation pending state > retires a stale native error to neutral once the constraint passes again',
  '<Field.Root /> > prop: validate > treats an array of empty strings result as valid',
  '<Field.Root /> > prop: validate > treats an empty array result as valid',
  '<Field.Root /> > prop: validate > treats an empty string result as valid',
  '<Field.Root /> > prop: validate > treats an undefined result as valid',
  '<Field.Root /> > prop: validateDebounceTime > drops a pending validation when another field-aware control takes ownership',
  '<Field.Root /> > prop: validationMode > onBlur > revalidation > clears valueMissing on change but defers other native errors like typeMismatch until blur when both are active',
  '<Field.Root /> > prop: validationMode > onBlur > revalidation > revalidates on change when clearing a type mismatch leaves only `valueMissing`',
  '<Field.Root /> > prop: validationMode > onSubmit > revalidates on change',
  '<Form /> > clears invalid UI when a fieldset field becomes disabled',
  '<Form /> > clears invalid state for an unnamed registered field control on change',
  '<Form /> > keeps same-name field validity scoped on submit',
  '<Form /> > prop: errors > removes errors upon change',
  '<Form /> > prop: errors > should not mark <Field.Control> as invalid if no error is provided',
  '<Form /> > prop: onFormSubmit > does not run when the form is invalid',
  '<Form /> > re-runs an onBlur cross-field validator on submit',
  '<Form /> > removes the previous registered field id when another control takes over',
  '<Form /> > retires a stale async validation result on the next submit',
  '<RadioGroup /> > Form > appends the id attribute of the error to aria-describedby of individual radios',
  '<RadioGroup /> > Form > clears external errors on change',
  '<RadioGroup /> > Form > clears required validation when a value is selected',
  '<RadioGroup /> > Form > submits null when the selected radio in a required group is disabled, matching native validity',
  '<RadioGroup /> > Form > triggers native HTML validation on submit',
  '<RadioGroup /> > Form > validates when inputRef is a function',
  '<Switch.Root /> > Field > prop: validationMode=onSubmit',
  '<Switch.Root /> > Form > clears external errors on change',
  '<Switch.Root /> > Form > triggers native HTML validation on submit',
  // Measured as in batch 35 (a `hidden` element read as absent): they pass.
  '<CheckboxGroup /> > Form > clears a custom error when an inputless group becomes valid after submission',
  '<Field.Control /> > does not validate when a controlled value is reset to the initial value on blur',
  '<Field.Root /> > prop: validationMode > onBlur > revalidation > handles both `required` and `typeMismatch`',
  '<Field.Root /> > prop: validationMode > onBlur > should apply [data-field] style hooks to field components',
  '<Field.Root /> > style hooks > touched > should apply [data-touched] style hook to all components when touched',
  '<Form /> > prop: errors > focuses asynchronously replaced external errors and clears only the changed own property',
  '<Tabs.Indicator /> > rendering > should not render when no tab is active',
  '<Tabs.Panel /> > animations > triggers enter animation via data-starting-style when mounting',
  '<Tabs.Panel /> > animations > applies data-ending-style before unmount',
  '<Tabs.Root /> > activation direction > resets `data-activation-direction` when the selection is cleared and restored',
  '<ScrollArea.Root /> > sizing > recomputes corner size when content starts overflowing',
  '<ScrollArea.Root /> > sizing > clears corner, overflow attributes, and metrics when content stops overflowing',
]

/**
 * A custom element is `display: inline` until the author's stylesheet says otherwise, so a part
 * the test does not style has no width to measure (an upstream `<div>` is a block).
 */
export const inlineByDefault = [
  '<Meter.Indicator /> > internal styles > ',
  '<Progress.Indicator /> > internal styles > ',
  // A Slider's root, control and track: a width, a press position or a thumb's place to measure.
  '<Slider.Root /> > should not break when initial value is out of range',
  '<Slider.Root /> > prop: onValueCommitted > commits a real touch track tap',
  '<Slider.Root /> > events > should support touch events',
  '<Slider.Indicator /> > preserves keyboard and indicator parity for horizontal-ltr edge ',
  '<Slider.Indicator /> > preserves keyboard and indicator parity for horizontal-rtl edge ',
  '<Slider.Indicator /> > preserves keyboard and indicator parity for vertical-ltr edge ',
  '<Slider.Thumb /> > prop: thumbAlignment > recomputes inset positions when the slider becomes visible',
  '<Slider.Thumb /> > prop: thumbAlignment > recomputes range inset positions when the slider becomes visible',
  '<Slider.Thumb /> > prop: thumbAlignment > recomputes inset positions when the control resizes',
  '<Slider.Thumb /> > prop: thumbAlignment > recomputes inset positions when the value changes',
  '<Slider.Thumb /> > prop: thumbAlignment > hides the thumb when min and max become equal',
  '<Slider.Thumb /> > prop: thumbAlignment > updates inset positions before the next paint > ',
  '<Slider.Thumb /> > positioning styles > positions the thumb when dragged > single thumb',
  '<Slider.Thumb /> > positioning styles > positions the thumb when dragged > multiple thumbs',
  '<Slider.Thumb /> > positioning styles > positions the thumb when dragged > prop: thumbCollisionBehavior > ',
  '<Slider.Thumb /> > positioning styles > positions the thumb when the controlled value changes externally > ',
  '<Slider.Thumb /> > positioning styles > thumb should not go out of bounds when the controlled value goes out of bounds',
  '<Collapsible.Panel /> > CSS transitions > restores a measured height before applying closing transition styles',
  '<Collapsible.Panel /> > CSS transitions > keeps exit transitions working after a close is interrupted by reopening',
  '<Collapsible.Panel /> > CSS transitions > does not restart the entrance transition when a close animation finishes after reopening',
  '<Collapsible.Panel /> > CSS animations > still animates on close and reopen after being initially open',
  '<Collapsible.Panel /> > CSS animations > restores measured dimensions before applying a closing keyframe animation',
  '<Collapsible.Panel /> > interrupted beforematch opens > restores the transition duration before the first close after a beforematch open',
  // Accordion and ScrollArea (BN-556): an unstyled panel, root, viewport, scrollbar and content have no box to measure or scroll
  '<Accordion.Panel /> > CSS transitions > keeps the closing panel visible until its exit transition completes when switching items',
  '<ScrollArea.Content /> > recomputes overflow when observed content resizes',
  '<ScrollArea.Corner /> > interactions > should apply correct corner size when both scrollbars are present',
  '<ScrollArea.Root /> > context stability > does not re-render parts on scroll when the corner size is unchanged',
  '<ScrollArea.Root /> > data-scrolling attribute > adds [data-scrolling] attribute when viewport is scrolled',
  '<ScrollArea.Root /> > overflow data attributes > applies data attributes on root, viewport and scrollbars based on overflow and edges',
  '<ScrollArea.Root /> > overflow data attributes > applies numeric overflowEdgeThreshold to every edge',
  '<ScrollArea.Root /> > overflow data attributes > correctly handles RTL',
  '<ScrollArea.Root /> > overflow data attributes > recomputes horizontal overflow edges when direction changes',
  '<ScrollArea.Root /> > overflow data attributes > measures content mounted after the viewport initial measurement',
  '<ScrollArea.Root /> > overflow data attributes > recomputes overflow edges when overflowEdgeThreshold changes',
  '<ScrollArea.Root /> > overflow data attributes > respects overflowEdgeThreshold and exposes scroll metrics',
  '<ScrollArea.Root /> > overflow data attributes > treats near-edge scroll offsets as fully scrolled',
  '<ScrollArea.Root /> > sizing > accounts for scrollbar margin',
  '<ScrollArea.Root /> > sizing > accounts for scrollbar padding',
  '<ScrollArea.Root /> > sizing > accounts for thumb margin',
  '<ScrollArea.Root /> > sizing > should correctly set thumb height and width based on scrollable content',
  '<ScrollArea.Root /> > sizing > recomputes thumb size when becoming visible without requiring scroll',
  '<ScrollArea.Scrollbar /> > data overflow attributes (scrollbars) > applies data attributes on vertical and horizontal scrollbars',
  '<ScrollArea.Scrollbar /> > data-scrolling attribute > adds [data-scrolling] attribute when viewport is scrolled in the correct direction',
  '<ScrollArea.Scrollbar /> > non-positive thumb offset > does not jump the scroll when clicking a track whose thumb fills the track',
  '<ScrollArea.Scrollbar /> > non-positive thumb offset > does not jump the scroll when clicking a track whose thumb is taller than the track',
  '<ScrollArea.Scrollbar /> > non-positive thumb offset > does not jump the scroll when dragging a thumb taller than the track',
  '<ScrollArea.Scrollbar /> > non-positive thumb offset > does not jump the scroll when dragging a thumb that fills the track',
  '<ScrollArea.Scrollbar /> > scroll snap on track press > does not snap the initial jump-to-click position',
  '<ScrollArea.Scrollbar /> > track click by axis > scrolls down when clicking below the thumb on a vertical track',
  '<ScrollArea.Scrollbar /> > track click by axis > scrolls into the negative RTL range when clicking a horizontal RTL track',
  '<ScrollArea.Scrollbar /> > track click by axis > scrolls right when clicking the end of a horizontal LTR track',
  '<ScrollArea.Scrollbar /> > wheel > registers after the horizontal scrollbar becomes visible',
  '<ScrollArea.Thumb /> > data-scrolling attribute > adds [data-scrolling] attribute when viewport is scrolled in the correct direction',
  '<ScrollArea.Thumb /> > ends a drag whose release was missed instead of scrolling on hover',
  '<ScrollArea.Thumb /> > horizontal dragging > updates LTR scroll position and pointer capture state',
  '<ScrollArea.Thumb /> > horizontal dragging > uses the negative RTL range and clears scrolling on pointer cancel',
  '<ScrollArea.Viewport /> > data-scrolling attribute > adds [data-scrolling] attribute when viewport is scrolled',
  '<ScrollArea.Viewport /> > data-scrolling attribute > adds [data-scrolling] in touch modality even when the gesture delivers no events',
  '<ScrollArea.Viewport /> > data-scrolling attribute > removes [data-scrolling] after timeout',
  '<ScrollArea.Viewport /> > data-scrolling attribute > restores programmatic scroll suppression after modality flips back to mouse',
  '<ScrollArea.Viewport /> > overflow data attributes (viewport) > applies data attributes on viewport',
  '<ScrollArea.Viewport /> > overscroll feedback > restores the resting thumb size once the viewport settles back into range',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the horizontal thumb to the inline end while overscrolling (LTR)',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the horizontal thumb to the inline end while overscrolling (RTL)',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the horizontal thumb to the inline start while overscrolling (LTR)',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the horizontal thumb to the inline start while overscrolling (RTL)',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the thumb to the end edge while overscrolling past the bottom',
  '<ScrollArea.Viewport /> > overscroll feedback > shrinks and pins the thumb to the start edge while overscrolling past the top',
]

/** The test renders a component the web package does not have yet (after "//"). */
export const dependsOnLaterWave = [
  // Popover and Dialog
  '<Tabs.Root /> > popups > works inside Popover',
  '<Tabs.Root /> > popups > works inside Dialog',
]

/**
 * A control has no hidden input (02 · Web Components, form association): its root is a
 * form-associated custom element whose value, checkedness and validity reach the form through
 * `ElementInternals`. The tests that query, click or read the hidden input, or its `name`,
 * `value` and `inputRef`, have no element to find.
 */
export const noHiddenInput = [
  '<Checkbox.Root /> > Field > should receive name prop from Field.Root',
  '<Checkbox.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  '<Checkbox.Root /> > interactions > does not update its state when onCheckedChange cancels the event',
  '<Checkbox.Root /> > interactions > ignores a hidden input click canceled before React handles it',
  '<Checkbox.Root /> > interactions > should change its state when clicked',
  '<Checkbox.Root /> > interactions > should update its state if the underlying input is toggled',
  '<Checkbox.Root /> > prop: indeterminate > keeps the native input state when checked changes while indeterminate remains',
  '<Checkbox.Root /> > prop: indeterminate > sets grouped parent native input state when manually indeterminate',
  '<Checkbox.Root /> > prop: indeterminate > sets the native input state when indeterminate',
  '<Checkbox.Root /> > should place the style hooks on the root and the indicator',
  '<Checkbox.Root /> > should set the name attribute only on the input',
  '<Checkbox.Root /> > should update its state if the underlying input is toggled',
  '<Checkbox.Root /> > updates fallback `aria-labelledby` when the hidden input id changes',
  '<Field.Root /> > prop: validate > unmounted fields are excluded from the validate fn',
  '<Field.Root /> > prop: validateDebounceTime > should debounce validation for field-aware controls',
  '<Radio.Root /> > updates fallback `aria-labelledby` when the hidden input id changes',
  '<RadioGroup /> > Field > Field.Root > should receive name prop from Field.Root',
  '<RadioGroup /> > Field > passes the `name` prop to the radio input',
  '<RadioGroup /> > detaches inputRef when a radio selected after mount unmounts',
  '<RadioGroup /> > detaches inputRef when its current radio unmounts',
  '<RadioGroup /> > keeps inputRef pointing to the first radio when the value is cleared',
  '<RadioGroup /> > points inputRef to the checked radio input when present',
  '<RadioGroup /> > prop: disabled > should have the `aria-disabled` attribute',
  '<RadioGroup /> > prop: onValueChange > does not change state when canceled via a hidden input click',
  '<RadioGroup /> > should set the name attribute on each radio input',
  '<RadioGroup /> > should update its state if the underlying input is toggled',
  '<RadioGroup /> > supports inputRef as a function',
  '<Switch.Root /> > Field > should receive name prop from Field.Root',
  '<Switch.Root /> > extra props > updates fallback `aria-labelledby` when the hidden input id changes',
  '<Switch.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  '<Switch.Root /> > interactions > ignores a hidden input click canceled before React handles it',
  '<Switch.Root /> > interactions > should update its state if the underlying input is toggled',
  '<Switch.Root /> > prop: inputRef > should be able to access the native input',
  '<Switch.Root /> > prop: onCheckedChange > does not change state when canceled via a hidden input click',
  '<Switch.Root /> > prop: onCheckedChange > does not change state when canceled via a root click',
  '<Switch.Root /> > should not set the value attribute by default',
  '<Switch.Root /> > should set the name attribute only on the input',
  '<Switch.Root /> > should set the value attribute only on the input',
  '<NumberField.Input /> > commits an edited negative pt-BR currency value on blur',
  '<NumberField.Input /> > keeps the stored value on blur after a rejected edit to compact text',
  '<NumberField /> > Field > prevents Form/Field submission when the value does not match the step',
  '<NumberField /> > Form > ignores hidden-input autofill when disabled inside Field',
  '<NumberField /> > Form > ignores hidden-input autofill when disabled outside Field',
  '<NumberField /> > Form > ignores hidden-input autofill when readOnly inside Field',
  '<NumberField /> > Form > ignores hidden-input autofill when readOnly outside Field',
  '<NumberField /> > Form > should handle browser autofill',
  '<NumberField /> > Form > validates the parsed number when handling browser autofill',
  '<NumberField /> > blocks submission when step mismatch occurs',
  '<NumberField /> > blocks submission when step mismatch occurs with default step',
  '<NumberField /> > does not block submission when step="any"',
  '<NumberField /> > hidden input > ',
  '<NumberField /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  '<NumberField /> > prop: allowOutOfRange > allows range overflow validation when true',
  '<NumberField /> > prop: allowOutOfRange > clamps to range when false',
  '<NumberField /> > prop: allowOutOfRange > still clamps step interactions when true',
  '<NumberField /> > prop: name > marks the hidden input readOnly when the field is readOnly',
  '<NumberField /> > prop: name > should set the name attribute on the hidden input',
  '<OTPField.Root /> > hidden input size > grows from zero size to an on-screen 1px box when reported invalid',
  '<OTPField.Root /> > value handling > clamps an overlong default value to the rendered slot count',
  '<OTPField.Root /> > value handling > prop: validationType > hidden validation input > omits the hidden validation pattern when set to `none`',
  '<OTPField.Root /> > value handling > prop: validationType > hidden validation input > allows a custom inputMode when validation is set to `none`',
  '<OTPField.Root /> > value handling > prop: validationType > hidden validation input > allows overriding the built-in inputMode when needed',
  '<OTPField.Root /> > accessibility > prop: autoComplete > allows overriding the autocomplete attribute',
  '<OTPField.Root /> > Form > renders the hidden validation input with the provided name',
  '<OTPField.Root /> > Form > redirects hidden validation input focus to the first visible slot',
  '<OTPField.Root /> > Form > accepts valid hidden-input autofill and moves focus to the first slot when autofill is cleared',
  '<OTPField.Root /> > Form > handles password manager autofill through the hidden input',
  '<OTPField.Root /> > Form > composes validation and custom normalization during hidden input autofill',
  '<OTPField.Root /> > Form > ignores hidden-input autofill when readOnly inside Field',
  '<OTPField.Root /> > Form > ignores hidden-input autofill when disabled inside Field',
  '<OTPField.Root /> > Form > ignores hidden-input autofill when readOnly outside Field',
  '<OTPField.Root /> > Form > ignores hidden-input autofill when disabled outside Field',
  '<OTPField.Root /> > renders a fallback hidden input id when name is not provided',
  // The hidden input's `for`, `checked`, `validity` and `type` (measured with a stand-in for
  // `input[type=...]` and `label.control`: they pass); the parent's `aria-controls` names the
  // root, which holds the author's `id`.
  '<Checkbox.Root /> > Field > Field.Label > explicit association > when label and checkbox are siblings',
  '<Checkbox.Root /> > Field > Field.Label > implicit association > sets `for` on the label',
  '<CheckboxGroup /> > Field > clears custom validity from disabled registered inputs when the group becomes valid',
  '<CheckboxGroup /> > Field.Label > explicit association',
  '<CheckboxGroup /> > Field.Label > implicit association',
  '<Field.Item /> > associates a Field.Item label with a parent checkbox',
  '<RadioGroup /> > Field > Field.Label > associates explicitly',
  '<RadioGroup /> > prop: onValueChange > does not change state when canceled via a root click',
  '<RadioGroup /> > prop: onValueChange > does not change state when canceled via arrow key navigation',
  'useCheckboxGroupParent > does not select a child without an identifying value',
  'useCheckboxGroupParent > references the exposed child rather than its custom-id input without nativeButton',
]

/**
 * `disabled` is the control's own option attribute (a form-associated element reflects it, as an
 * `<input disabled>` does), so the root has a `disabled` attribute next to its `aria-disabled`.
 */
export const disabledIsOption = [
  '<Checkbox.Root /> > prop: disabled > uses aria-disabled instead of HTML disabled',
  '<Radio.Root /> > prop: disabled > uses aria-disabled instead of HTML disabled',
  '<Switch.Root /> > prop: disabled > uses aria-disabled instead of HTML disabled',
  // A disabled form-associated element takes no focus in a browser: `focus()` leaves it unfocused,
  // and one disabled while focused loses focus (they pass in jsdom).
  '<Radio.Root /> > prop: disabled > does not acquire the field focused state when focused programmatically',
  '<RadioGroup /> > Field > [data-focused] without a blur event > is not acquired when focus lands on a disabled radio',
  '<RadioGroup /> > Field > [data-focused] without a blur event > is not reacquired when a radio disabled while focused is refocused',
  '<RadioGroup /> > Field > [data-focused] without a blur event > is reacquired when a radio that kept focus while disabled is re-enabled',
  // A disabled radio matches `:disabled`, so the roving stop leaves it: kept on a checked disabled
  // radio, it would take the group out of the tab order, as the browser skips that element.
  '<Radio.Root /> > prop: disabled > keeps the tab stop on a checked radio that is disabled',
  // The radio disabled while focused loses focus in a browser, and the arrow key has no radio to
  // move from (jsdom keeps the focus, but the group's stop has left the `:disabled` radio).
  '<RadioGroup /> > Field > [data-focused] without a blur event > is reacquired when an arrow key moves focus from a disabled radio to an enabled sibling',
]

/**
 * The part writes its `role` from its slot: an author's `role` on the element is overwritten, as
 * any attribute the part owns is (the README's "Attributes").
 */
export const partOwnsRole = [
  '<Checkbox.Root /> > extra props > can override the built-in attributes',
  '<RadioGroup /> > extra props > can override the built-in attributes',
  '<Switch.Root /> > extra props > should override the built-in attributes',
  // The radio's `tabindex` is the group's roving tab index, not the author's.
  '<RadioGroup /> > prop: disabled > lets a tabIndex prop override the disabled group tab index',
  // The scroll area parts own their `aria-hidden`, and the viewport its `tabindex` (from whether it scrolls)
  '<ScrollArea.Corner /> > allows overriding aria-hidden',
  '<ScrollArea.Scrollbar /> > allows overriding aria-hidden',
  '<ScrollArea.Viewport /> > does not use a presentational role on the focusable viewport',
]

/**
 * The test reads or provides a React context (`Checkbox.Indicator`'s state context,
 * `useFieldRootContext`), which an element has no counterpart for: the parts read the state of the
 * root around them.
 */
export const reactContext = [
  '<Checkbox.Indicator /> > Base UI component API > prop forwarding > forwards custom props to the default element',
  '<Checkbox.Indicator /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the component',
  '<Checkbox.Indicator /> > Base UI component API > ref > attaches the ref',
  '<Field.Root /> > prop: validateDebounceTime > keeps the published error when async validation rejects',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards custom props to the default element',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop forwarding > forwards the custom `style` attribute defined on the component',
  '<NumberField.ScrubAreaCursor /> > Base UI component API > prop: className > should apply the className to the root element when passed as a string',
  '<Toolbar.Root /> > context > allows optional consumers both outside and inside a toolbar',
]

/**
 * `actionsRef` is a React ref the component fills with its imperative actions; an element has no
 * ref prop to fill, and the Form and Field elements have no `validate()` method yet.
 */
export const noActionsRef = [
  '<Form /> > prop: actionsRef > targets only the current Strict Mode registration after name, id, and control replacement',
  '<Form /> > prop: actionsRef > validates a field when the `validate` method is called with the field name',
  '<Form /> > prop: actionsRef > validates the form when the `validate` method is called',
  '<CheckboxGroup /> > Form > validates an initially empty group through the imperative action',
  '<Field.Root /> > prop: actionsRef > validates a logical field without a mounted control',
  '<Field.Root /> > prop: actionsRef > validates the current control value when the `validate` method is called',
  // They validate through `actionsRef.current.validate()`, which stays `null`.
  '<Field.Root /> > prop: actionsRef > validates the field when the `validate` method is called',
  '<Field.Root /> > custom validity ownership > clears its own message on an input that became disabled',
  '<Field.Root /> > custom validity ownership > keeps a message set outside the field on another input of the same field',
  '<Field.Root /> with the React 17 id fallback > allows mount-time imperative validation before the fallback id is assigned',
]

/**
 * The adapter's `fireEvent` flushes the elements' renders, which run in microtasks, so it returns
 * a promise: a test that reads its boolean (whether a default was prevented) synchronously gets
 * the promise.
 */
export const asyncFireEvent = [
  '<NumberField /> > does not prevent native caret movement for Home/End without min/max',
  '<NumberField /> > does not swallow non-printing keys it does not handle',
  '<NumberField /> > should allow navigation keys and not prevent their default behavior',
  '<OTPField.Input /> > stops propagation when ArrowDown moves focus to the empty end slot',
]

/**
 * A `focus`, `blur` or `input` event is not cancelable in the DOM: an author's `preventDefault()`
 * on it changes nothing, where React's synthetic event remembers the call and the part skips its
 * handling.
 */
export const syntheticPrevent = [
  '<NumberField.Input /> > consumer-prevented defaults > does not mark the field focused when the focus default is prevented',
  '<NumberField.Input /> > consumer-prevented defaults > does not reformat, touch, or commit on blur when the blur default is prevented',
  '<NumberField.Input /> > consumer-prevented defaults > ignores a change whose native default was already prevented',
  '<OTPField.Input /> > allows a composed focus handler to prevent internal focus state',
  '<OTPField.Input /> > allows a composed blur handler to preserve internal focus state',
]

/**
 * An element's `class` and `style` are the author's attributes: a part has no `className` or
 * `style` function of its state, which its data attributes carry instead.
 */
export const noStateCallback = [
  'useNumberFieldStepperButton > <NumberField.Decrement /> > disabled and read-only states > passes disabled state to className when ',
  'useNumberFieldStepperButton > <NumberField.Increment /> > disabled and read-only states > passes disabled state to className when ',
  '<Collapsible.Root /> > state callbacks > passes state to className and style callbacks',
  '<Switch.Root /> prop: checkedChangeAction > keeps actionError in the render state until the next change starts',
  '<Button /> prop: clickAction > calls onActionError with the reason on a rejection and keeps actionError until the next click',
  '<Form /> prop: submitAction > calls onActionError with the reason on a rejection and keeps actionError until the next submit',
  '<Checkbox.Root /> prop: checkedChangeAction > keeps actionError in the render state until the next change starts',
  '<Toggle /> prop: pressedChangeAction > keeps actionError in the render state until the next change starts',
  '<ToggleGroup /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<CheckboxGroup /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<RadioGroup /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<Tabs.Root /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<SegmentGroup.Root /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<Rating.Root /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<Editable.Root /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
  '<TagsInput.Root /> prop: valueChangeAction > keeps actionError in the render state until the next change starts',
]

/**
 * The test exercises React itself: `React.Activity`'s hidden subtree, React DOM's warning for a
 * `NaN` attribute.
 */
export const reactOnly = [
  '<NumberField.ScrubArea /> > React.Activity > does not resume scrubbing when a hidden scrub area is revealed again',
  '<NumberField.Input /> > does not report a change when blurring a NaN value',
  '<OTPField.Root /> > Form > prop: autoSubmit > submits the hidden input form when the inputs are portaled',
  '<Tabs.Panel /> > Suspense integration > renders a panel that suspends when opened with the boundary outside the root',
  '<Tabs.Tab /> > prop: nativeButton > renders a react-router Link',
]

/**
 * A controlled key's attribute or property is its value from then on, with no controlled mode: a
 * root whose `on<Key>Change` listener does not write the value back still changes it, where the
 * five keep a controlled value until the author updates it.
 */
export const noControlledMode = [
  'Lightbox > slideshow > asks again for an item a controlled value did not take',
  '<ReasoningDisclosure /> > on a clock > prop: open > asks for each change and follows the app',
  '<Switch.Root /> prop: checkedChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Select.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Combobox.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Checkbox.Root /> prop: checkedChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Toggle /> prop: pressedChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<ToggleGroup /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<CheckboxGroup /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<RadioGroup /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Tabs.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Slider.Root /> range variables > stays with a controlled value whose owner drops the change',
  '<Slider.Root /> range variables > holds the kept value and its text on that focus when the change is refused',
  '<SegmentGroup.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Rating.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Editable.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<TagsInput.Root /> prop: valueChangeAction > shows the old controlled value after it settles when the action did not update the prop',
  '<Collapsible.Root /> > open state > does not change controlled open state without an external update',
  '<Collapsible.Panel /> > prop: hiddenUntilFound > re-collapses the panel when the open state never arrives',
  '<Collapsible.Panel /> > prop: hiddenUntilFound > re-collapses a keyframe panel when the open state never arrives',
  '<OTPField.Root /> > value handling > prop: onValueComplete > does not fire later for a stale controlled completion attempt',
  '<OTPField.Root /> > interactions > keyboard > does not move focus later for a stale controlled change',
  // The root takes the typed 5 as its value, so the blur has nothing to commit; a form reset puts a
  // control back to its default (`formResetCallback`), where the five's state stays.
  '<NumberField.Input /> > commits dirty text on blur after a cursor key when the controlled value does not mirror it',
  '<Switch.Root /> > Form > preserves Field validation props through canceled changes, submit, and reset',
  // A Tabs root is never controlled: it falls back to an enabled tab when its tab is disabled or removed
  '<Tabs.Root /> > disabled tabs > continues honoring an initially disabled explicit defaultValue after defaultValue changes',
  '<Tabs.Root /> > disabled tabs > does not set tabIndex=0 on disabled tabs when they are programmatically selected',
  '<Tabs.Root /> > prop: onValueChange > does not call onValueChange when a controlled selected tab becomes disabled',
  '<Tabs.Root /> > prop: onValueChange > keeps a roving focus entry point when a controlled selected tab is removed',
  '<Tabs.List /> > roving focus after tab removal > can fall back to a tab that is focusable when disabled',
  '<Tabs.List /> > roving focus after tab removal > keeps tracking a successor through subsequent removals',
  // The arrow key checks `c`, and the group's `value="b"` is not written again: once `c` leaves,
  // no radio is checked and the stop falls back to the first.
  '<RadioGroup /> > item removal > moves the tab stop to the checked radio when the highlighted radio is removed',
  '<TagsInput.Root /> prop: valueChangeAction, the typed text after a rollback > leaves a controlled text to the app',
]

/**
 * A boolean option is an attribute, present or absent: `false` and an unset option read the same,
 * so a warning about an explicit `false` (`keepMounted={false}`) has nothing to warn about.
 */
export const falseIsAbsent = [
  '<Collapsible.Panel /> > warns when hiddenUntilFound overrides keepMounted={false}',
  // `dirty={false}` and `touched={false}` are the absent attribute, so the Field's own state shows.
  '<Field.Root /> > prop: dirty > does not update controlled dirty state from user input',
  '<Field.Root /> > prop: touched > does not update controlled touched state on blur',
  // The `<form>`'s `noValidate={false}` is no attribute, which the Form reads as unset.
  '<Form /> > prop: noValidate > should enable native validation if set to false',
  // A panel's `hiddenUntilFound={false}` and `keepMounted={false}` read as unset, so the root's apply
  '<Accordion.Root /> > warns when hiddenUntilFound overrides keepMounted={false}',
  '<Accordion.Panel /> > warns when a panel enables hiddenUntilFound and disables keepMounted',
  '<Accordion.Panel /> > passes root hiddenUntilFound to closed panels and allows panel overrides',
]

/**
 * A Slider thumb's own `<input type="range">` is a child of `<hamur-slider-thumb>`: what an author
 * writes on the thumb stays on the thumb element, where the five forward it to the input. The
 * input's `aria-labelledby`, `aria-describedby`, `tabindex` and listeners are written on an
 * `<input>` the author puts inside the thumb, which the thumb takes as its input; there is no
 * `inputRef` (`thumb.querySelector('input')`). Its focus and blur bubble through the thumb as
 * `focusin` and `focusout`, those of a focus-visible restore included.
 */
export const thumbOwnInput = [
  '<Slider.Thumb /> > ARIA attributes > forwards aria-labelledby to the input',
  '<Slider.Thumb /> > ARIA attributes > forwards aria-describedby to the input',
  '<Slider.Thumb /> > events > focus and blur > does not emit extra blur and focus events when restoring focus-visible',
  '<Slider.Thumb /> > events > focus and blur > forwards focus and blur to the input so `currentTarget` is the input',
  '<Slider.Thumb /> > prop: tabIndex > can be removed from the tab sequence',
  '<Slider.Thumb /> > prop: inputRef > can focus the input element',
]

/**
 * The test renders parts through `ReactDOM.createPortal`, into a shadow root or another container.
 * A web part is where its markup is, and finds its root and its Field in its own tree: ids do not
 * cross a shadow boundary (rule 13).
 * The case of a whole Field and Slider in a shadow root is `test/slider.test.ts`.
 */
export const reactPortal = [
  '<Slider.Label /> > focuses the thumb in its shadow root when the outer document has a matching ID',
  '<Slider.Label /> > focuses a thumb in the light DOM from a label in a shadow root',
  // The portaled radio is outside its RadioGroup and Field in the document, so it joins neither.
  '<RadioGroup /> > Form > includes a context-portaled radio without native form association in onFormSubmit',
  // A checkbox or a Field portaled out of its group or Form joins neither: the submitted value
  // leaves it out, or the Form has no field.
  '<CheckboxGroup /> > Form values > includes a group fully portaled outside the form element',
  '<CheckboxGroup /> > Form values > includes a context-portaled checkbox without native form association',
  '<CheckboxGroup /> > Form values > includes a portaled checkbox explicitly associated with the Form',
  '<CheckboxGroup /> > Form > validates and focuses required portaled checkboxes within the form',
  '<RadioGroup /> > Form > includes a group fully portaled outside the form element in onFormSubmit',
  '<Form /> > keeps the registration-order focus fallback stable across disconnected trees',
]

/**
 * The test reads `event.nativeEvent` (React's synthetic event) in the form's `onSubmit`: a listener
 * on web gets the DOM event, which has none, so the spy throws before it reads the submitter.
 */
export const syntheticEvent = [
  '<Checkbox.Root /> > Form > submits the form when Enter is pressed while focused',
  '<Checkbox.Root /> > Form > submits to an external form with Enter when `form` is provided',
]

/**
 * The test reads the DOM synchronously, straight after `clock.tick` or a `ReactDOM.flushSync` in a
 * handler: React renders before either returns, and the elements render what changed in a
 * microtask, which the adapter has no synchronous flush for. Nor can the parent's render in an
 * element's event be flushed: a `disabled` it sets there arrives after a part's next microtask.
 */
export const synchronousRender = [
  '<Slider.Root /> range variables > does not focus the thumb again when the change disables it',
  '<Field.Root /> > prop: validateDebounceTime > should debounce validation',
  '<Field.Root /> > prop: validateDebounceTime > should debounce validation for radio groups',
  '<ScrollArea.Viewport /> > handles a user scroll callback unmounting the viewport',
  '<ScrollArea.Thumb /> > handles the scrollbar unmounting from a user pointer-move callback',
  '<ScrollArea.Thumb /> > handles the viewport unmounting from a user pointer-up callback',
]

/**
 * In a browser, the test's `src` (`avatar.png`) is not served, and its `window.Image` mock does not
 * reach the web Image part, which reads the author's `<img>`: the image errors where the mock loads
 * it. With the `src` answered by a one-pixel image, it passes.
 */
export const imageNotLoaded = [
  '<Avatar.Fallback /> > regression > keeps only one of image or fallback mounted when switching to image',
]

/**
 * The Avatar tests that replace `window.Image` with a probe: the web Image part reads the load and
 * error events of the author's `<img>`, makes no `new Image()` probe, and jsdom loads no image. In a
 * browser the images load and the same tests pass or are skipped upstream; listed in jsdom only.
 */
export const noImageProbe = [
  '<Avatar.Fallback /> > keeps fallback mounted and image unmounted while the image is loading',
  '<Avatar.Fallback /> > should not render the children if the image loaded',
  '<Avatar.Fallback /> > shows the fallback when a loaded image is unmounted',
  '<Avatar.Image /> > prop: onLoadingStatusChange > fires when the image loads',
  '<Avatar.Image /> > prop: onLoadingStatusChange > fires when the image errors',
  '<Avatar.Image /> > prop: onLoadingStatusChange > fires for cached image errors without emitting idle',
  '<Avatar.Image /> > prop: keepMounted > resets the status when the src prop changes',
  '<Avatar.Image /> > prop: keepMounted > resets the status when a rendered image changes source',
  '<Avatar.Image /> > prop: keepMounted > does not override source props in a render callback',
  '<Avatar.Image /> > prop: keepMounted > applies the source props after the ones configuring the request',
  '<Avatar.Image /> > prop: keepMounted > keeps the image mounted when it fails to load',
  '<Avatar.Image /> > prop: keepMounted > derives the status from the rendered element load event',
  '<Avatar.Image /> > prop: keepMounted > lets a user handler prevent the status update',
  '<Avatar.Image /> > prop: keepMounted > preserves an explicitly provided aria-hidden value',
]

/**
 * The parts' handlers run along the event's `composedPath()`, from the listener on the root node
 * (02 · Web Components, Events): an event whose path a test replaces reaches only the parts on
 * that path, where React derives `onPointerEnter` from the target and `relatedTarget`, and runs
 * the handlers of the target's ancestors only. A pointerdown dispatched on the scrollbar with the
 * thumb first in its replaced path runs the thumb's handler, whose `setPointerCapture` throws for a
 * pointer that is not active (a function jsdom does not have), an error no handler catches.
 */
export const composedPathRouting = [
  '<ScrollArea.Scrollbar /> > data-hovering attribute > adds [data-hovering] when the synthetic pointer target differs from the native path',
  '<ScrollArea.Scrollbar /> > track pointer down > ignores thumb clicks when the native path differs from the synthetic target',
]

/**
 * `absentPartKeepsElement` in the browser-only tests (`describe.skipIf(isJSDOM)`): the image after
 * its exit and the Field.Error before the Form's error are in the document, `hidden`.
 */
const absentPartKeepsElementInBrowser = [
  '<Avatar.Image /> > animations > applies data-ending-style before unmount',
  '<CheckboxGroup /> > Form > focuses the first checkbox when the field receives an error from Form',
]

/** The divergences of a jsdom run. */
export const jsdomDivergences = [
  ...noImageProbe,
  ...popupJsdomDivergences,
  ...dialogJsdomDivergences,
  ...listJsdomDivergences,
  ...menuJsdomDivergences,
  ...navigationJsdomDivergences,
  ...layoutJsdomDivergences,
  ...textJsdomDivergences,
  ...colorJsdomDivergences,
  ...collectionsJsdomDivergences,
  ...fieldsJsdomDivergences,
  ...calendarsJsdomDivergences,
  ...pickersJsdomDivergences,
  ...listsWave5JsdomDivergences,
  ...treesJsdomDivergences,
]

/** The divergences of a browser run. */
export const browserDivergences = [
  ...absentPartKeepsElementInBrowser,
  ...dialogBrowserDivergences,
  ...listBrowserDivergences,
  ...menuBrowserDivergences,
  ...utilitiesBrowserDivergences,
  ...navigationBrowserDivergences,
  ...layoutBrowserDivergences,
  ...textBrowserDivergences,
  ...colorBrowserDivergences,
  ...collectionsBrowserDivergences,
  ...fieldsBrowserDivergences,
  ...calendarsBrowserDivergences,
  ...pickersBrowserDivergences,
  ...listsWave5BrowserDivergences,
  ...logBrowserDivergences,
  ...searchHighlightBrowserDivergences,
  ...treesBrowserDivergences,
]

export const knownDivergences = [
  ...noRender,
  ...customElementRef,
  ...partWaitsForRoot,
  ...serverRendering,
  ...noChildrenFunction,
  ...authorListenersFirst,
  ...absentPartKeepsElement,
  ...inlineByDefault,
  ...dependsOnLaterWave,
  ...noHiddenInput,
  ...disabledIsOption,
  ...partOwnsRole,
  ...reactContext,
  ...noActionsRef,
  ...asyncFireEvent,
  ...syntheticPrevent,
  ...noStateCallback,
  ...reactOnly,
  ...thumbOwnInput,
  ...reactPortal,
  ...syntheticEvent,
  ...synchronousRender,
  ...imageNotLoaded,
  ...noControlledMode,
  ...falseIsAbsent,
  ...composedPathRouting,
  ...popupDivergences,
  ...dialogDivergences,
  ...listDivergences,
  ...menuDivergences,
  ...utilitiesDivergences,
  ...navigationDivergences,
  ...layoutDivergences,
  ...textDivergences,
  ...colorDivergences,
  ...collectionsDivergences,
  ...fieldsDivergences,
  ...calendarsDivergences,
  ...pickersDivergences,
  ...listsWave5Divergences,
  ...logDivergences,
  ...searchHighlightDivergences,
  ...cameraCaptureDivergences,
  ...swipeActionsDivergences,
  ...treesDivergences,
]

/**
 * Test files that cannot load on web (globs relative to `tests/ui-upstream/react`). DirectionProvider's
 * tests read the direction through React's `useDirection` hook; on web an element reads the
 * closest `<hamur-direction-provider>`, which no hook stands for.
 */
export const exclude = ['src/direction-provider/DirectionProvider.test.tsx']
