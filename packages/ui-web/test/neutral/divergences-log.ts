/** The divergences of Log and MessageThread, by the reasons of `divergences.ts`. A name is a fragment of the full test name. */

/** The element is the part's custom element, not the slot's tag (`customElementRef`). */
const customElementRef = [
  '<Log /> > markup > renders divs and a button',
  '<MessageThread /> > markup > renders a named log of articles, a heading for the day and a hidden Status',
]

/** A part has no `render` prop (`noRender`): the author puts the element inside the part. */
const noRender = ['<Log /> > markup > renders Content and Items as the elements render gives']

/** A part has no `className` function of its state (`noStateCallback`): its data attributes carry the state. */
const noStateCallback = ['<Log /> > markup > hands each part its state']

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): JumpToEnd while the log follows, Branches for one branch. */
const absentPartKeepsElement = [
  '<Log /> > <Log.JumpToEnd /> > is absent while following and says where it goes while released',
  '<MessageThread /> > <MessageThread.Branches /> > is a named group with the place shown, and nothing for one branch',
]

/** A controlled key has no controlled mode (`noControlledMode`): a `following` the app does not write back still changes. */
const noControlledMode = [
  '<Log /> > <Log.JumpToEnd /> > waits for a controlled following, and moves focus when it answers',
]

/** The adapter has no `renderToString` (`serverRendering`): the server markup is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = ['<Log /> > server rendering > ', '<MessageThread /> > server rendering > ']

export const logDivergences: string[] = [
  ...customElementRef,
  ...noRender,
  ...noStateCallback,
  ...absentPartKeepsElement,
  ...noControlledMode,
  ...serverRendering,
]

/** An element's children are markup (`noChildrenFunction`), so the fixture's Virtualizer renders no rows; without a layout these are skipped. */
export const logBrowserDivergences: string[] = [
  '<Log /> > with a Virtualizer > follows appends and a shrinking Viewport',
  '<Log /> > with a Virtualizer > counts what arrives while released without moving, and jumps to the end',
  '<Log /> > with a Virtualizer > keeps the place on a prepend and says nothing of it or of rows mounted by scrolling',
  '<MessageThread /> > with a Virtualizer > ',
]
