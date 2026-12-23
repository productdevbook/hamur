/** The divergences of SearchHighlight, by the reasons of `divergences.ts`. A name is a fragment of the full test name. */

/** A controlled key has no controlled mode (`noControlledMode`): an `index` the app does not write back still changes. */
const noControlledMode = [
  '<SearchHighlight /> > on a clock > stepping > keeps the index a controlling app does not change',
]

/** The adapter has no `renderToString` (`serverRendering`): the server markup is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = ['<SearchHighlight /> > server rendering > ']

export const searchHighlightDivergences: string[] = [...noControlledMode, ...serverRendering]

/** An element's children are markup (`noChildrenFunction`), so the fixture's Virtualizer renders no rows; without a layout this is skipped. */
export const searchHighlightBrowserDivergences: string[] = [
  '<SearchHighlight /> > scrolling > steps to a row of a Virtualizer that is not rendered, and back',
]
