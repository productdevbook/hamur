/** The divergences of SwipeActions, by the reasons of `divergences.ts`. A name is a fragment of the full test name. */

/** The element is the part's custom element, not the slot's tag (`customElementRef`). */
const customElementRef = [
  '<SwipeActions /> > markup > renders buttons for the actions and adds no role to the row',
]

/** A controlled key has no controlled mode (`noControlledMode`): an `openSide` the app does not write back still changes. */
const noControlledMode = [
  '<SwipeActions /> > prop: openSide > follows the app and reports a swipe without applying it',
  '<SwipeActions /> > prop: openSide > takes focus past the actions the app keeps covered: it keeps openSide',
]

/** The parts' handlers run from the listener on the root node (`composedPathRouting`), after the listeners of an element around the row: a stopped Escape has reached them. */
const composedPathRouting = [
  '<SwipeActions /> > focus and dismissal > closes on Escape inside, keeps the key, and moves focus to the Trigger',
]

/** The adapter has no `renderToString` (`serverRendering`): the server markup is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = ['<SwipeActions /> > server rendering > ']

export const swipeActionsDivergences: string[] = [
  ...customElementRef,
  ...noControlledMode,
  ...composedPathRouting,
  ...serverRendering,
]
