type HeaderWrites = Pick<Headers, "set" | "append" | "delete">

/** Where the headers of an event whose page has reads hold the `set`, `append` and `delete` of the document itself. */
export const HEADER_WRITES: unique symbol = Symbol.for("hamur.header-writes")

/** The writes of the document itself, which no guard of the page's reads takes for one of a read. */
export const documentHeaders = (headers: Headers): HeaderWrites =>
  (headers as Headers & { [HEADER_WRITES]?: HeaderWrites })[HEADER_WRITES] ?? headers
