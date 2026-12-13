/** An html island: the string it renders on the server and the function that makes it live in the browser, which may return its cleanup. */
export interface HtmlIsland<P extends object = Record<string, unknown>> {
  render(props: P): string
  hydrate(el: Element, props: P): void | (() => void)
  /** Gives the live island new props when a swap keeps it; without it the island's HTML is written again from `render` and `hydrate` runs anew. */
  update?(el: Element, props: P): void
}

/** The default export of a file under `app/islands/`. */
export function defineIsland<P extends object>(island: HtmlIsland<P>): HtmlIsland<P> {
  return island
}
