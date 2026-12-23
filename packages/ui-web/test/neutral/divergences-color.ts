/**
 * The divergences of Rating, RatingDisplay, AngleSlider, ImageCompare, ColorSwatch,
 * ColorSwatchPicker and ColorPicker (BN-705, the color lane), by the reasons of `divergences.ts`. A name is a fragment of
 * the full test name.
 */

/** A part has no `render` prop (`noRender` in `divergences.ts`). */
const noRender = ['<ColorSwatch /> > renders another element with render']

/** The element is the part's custom element, not the slot's tag (`customElementRef` in `divergences.ts`): the tests that read a `tagName` (`DIV`, `OUTPUT`). */
const customElementRef = [
  '<AngleSlider /> > markup > renders the root as a div with role group named by the Label',
  '<AngleSlider /> > markup > renders one range input inside the Thumb as the only slider, with no role on the Thumb',
  '<AngleSlider /> > markup > renders the Control and the Indicator with no role and no ARIA',
  '<AngleSlider /> > markup > renders each Marker as an aria-hidden div',
  '<AngleSlider /> > markup > renders the Value as an output for the input with aria-live off and the visible text',
  '<ImageCompare /> > markup > renders every part as a div and the Root with no role',
]

/** The test renders the Value's text from a children function (`noChildrenFunction` in `divergences.ts`): the part shows its default text unless the author wrote content. */
const noChildrenFunction = [
  '<Rating /> > hover preview > previews the step under the pointer when step is fractional',
  '<Rating /> > Value > passes the value and the preview to a children function',
  "<AngleSlider /> > text > passes the formatted value and the number to the Value's children",
  '<ColorPicker /> > Value > passes the value and the working color to a children function',
]

/** The adapter has no `renderToString` (`serverRendering` in `divergences.ts`): the server markup is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = ['<AngleSlider /> > server rendering > ']

/** A part has no `className` function of its state (`noStateCallback` in `divergences.ts`): its data attributes carry the state. */
const noStateCallback = [
  "<AngleSlider /> > state > passes value, dragging and disabled to each part's className",
  "<AngleSlider /> > state > passes active and filled to a Marker's className",
  '<AngleSlider /> > pointer > passes dragging to the className while dragging',
  '<ImageCompare /> > server rendering > ',
  '<ImageCompare /> > markup > gives every part the value, the orientation, dragging and disabled as its state',
]

/** A controlled key has no controlled mode (`noControlledMode` in `divergences.ts`): a `value` the author does not write back still changes. */
const noControlledMode = [
  '<Rating /> > the value > keeps a controlled value until the prop changes',
  '<AngleSlider /> > events > keeps a controlled value until the parent passes the new one',
  '<AngleSlider /> > events > asks again for a value the parent refused',
  '<AngleSlider /> > pointer > asks again on a second press for a value the parent refused',
  // The development warning checks a controlled value; the web `value` is the default.
  '<ColorPicker /> > the value > shows an unparsable controlled value as null and warns in development',
  '<ColorPicker.Trigger /> and the popup > opening and closing > can be controlled with open and onOpenChange',
  '<ImageCompare /> > value > follows a controlled value and keeps it when the parent does not take a change',
  '<ImageCompare /> > value > asks again for a value the parent refused',
]

/** A control has no hidden input (`noHiddenInput` in `divergences.ts`): there is no `inputRef` to focus. */
const noHiddenInput = [
  '<Rating /> > forms > hands focus from the hidden input to the checked star',
  '<ColorPicker /> in forms > submission > exposes the hidden input through inputRef',
]

/** The AngleSlider Thumb's input is its own child (`thumbOwnInput` in `divergences.ts`): there is no `inputRef`, and `tabIndex` and the listeners written on the Thumb stay on it. */
const thumbOwnInput = [
  '<AngleSlider /> > markup > forwards inputRef, tabIndex and the focus, blur and key handlers to the input',
  '<ImageCompare /> > markup > renders one range input inside the Handle as the only slider, with no aria on the Handle',
  '<ImageCompare /> > value text > names the input with aria-labelledby and describes it with aria-describedby of the Handle',
]

/** The author's listeners on the part's ancestors run before the part's handling (`authorListenersFirst` in `divergences.ts`): the input's `stopPropagation()` of an arrow, Home or End comes after a parent's `keydown` ran. */
const authorListenersFirst = [
  "<AngleSlider /> > keyboard > lets ArrowRight reach a parent's keydown: false",
  "<AngleSlider /> > keyboard > lets ArrowUp reach a parent's keydown: false",
  "<AngleSlider /> > keyboard > lets ArrowLeft reach a parent's keydown: false",
  "<AngleSlider /> > keyboard > lets ArrowDown reach a parent's keydown: false",
  "<AngleSlider /> > keyboard > lets Home reach a parent's keydown: false",
  "<AngleSlider /> > keyboard > lets End reach a parent's keydown: false",
]

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement` in `divergences.ts`): a Field.Error with no error is in the document, where the test expects none. */
const absentPartKeepsElement = [
  '<Rating /> > Field and Form integration > blocks a required submit without a value, focuses the first star, then submits once rated',
  '<Rating /> > Field and Form integration > passes the number or null to validate',
  '<ColorPicker /> in forms > Form > blocks a required submit for null, focuses the Area x input, then submits once set',
]

export const colorDivergences: string[] = [
  ...noRender,
  ...customElementRef,
  ...noChildrenFunction,
  ...serverRendering,
  ...noStateCallback,
  ...noControlledMode,
  ...noHiddenInput,
  ...thumbOwnInput,
  ...authorListenersFirst,
  ...absentPartKeepsElement,
]

export const colorBrowserDivergences: string[] = []

export const colorJsdomDivergences: string[] = []
