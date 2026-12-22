/** One read of a page or a layout as the build read it, plain data so a route manifest file carries it. */
export interface ReadRecord {
  /** The id of its handler; absent for a function of `app/`. */
  h?: string
  /** Its input, each value of the URL as `{ "~p": name }` (a param) or `{ "~s": name }` (a query key). */
  i?: unknown
  lazy?: true
  /** What runs it is in the module that declares it: a function of `app/`, or a handler whose stub has middleware. */
  code?: true
  /** The handler has `prerender`. */
  prerender?: true
}

/** What of a page file decides the input or the moment of a read: it exports `search`, or sets `meta.params` or `meta.middleware`. */
export type ReadWait = "search" | "params" | "middleware"

/** The literal values of a page's `meta` and folder configs a read needs before the page's module is loaded; an absent key is not known. */
export interface KnownMeta {
  layout?: string | false
  staleTime?: number
  gcTime?: number
}
