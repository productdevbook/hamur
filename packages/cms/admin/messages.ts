import type { MdNode, MdRoot } from "hamur/markdown"

/** What "Edit in place" edits: the text of a field, or the inline nodes of a text of the body. */
export type PlacedValue = string | readonly MdNode[]

/** What the admin tells the page in its frame. `entry` is `<collection>/<id>`, as `data-hamur-edit` writes it before its `#`. */
export type AdminMessage =
  /** The entry that is open, and its body as it is stored, which the page shows; the answer to `ready`. */
  | { type: "hamur-cms:start"; entry: string; body?: MdRoot }
  /** A field of the entry as the form holds it now. */
  | { type: "hamur-cms:edit"; entry: string; field: string; value: unknown }
  /** The element of `field` is edited on the page, with `value` as what it starts with. */
  | { type: "hamur-cms:place"; entry: string; field: string; value: PlacedValue }
  /** The entry was stored. */
  | { type: "hamur-cms:saved"; entry: string }

/** What the page tells the admin around it. `field` is what `data-hamur-edit` writes after its `#`. */
export type PageMessage =
  | { type: "hamur-cms:ready" }
  /** The element of `field` was clicked; `isFixed` for one that holds no text, such as an image. */
  | { type: "hamur-cms:select"; entry: string; field: string; isFixed?: true }
  /** The element of `field` holds `value` after an edit on the page. */
  | { type: "hamur-cms:edited"; entry: string; field: string; value: PlacedValue }

/**
 * Runs `run` for each message of the preview that the window `from` gives sent, and drops every other: one of another origin, and one of
 * any other window of this origin, such as a frame inside the page. Returns what stops it.
 */
export function listen<M extends AdminMessage | PageMessage>(
  view: Window,
  from: () => unknown,
  run: (message: M) => void,
): () => void {
  const read = ({ data, origin, source }: MessageEvent) => {
    if (origin !== view.location.origin || !source || source !== from()) return
    if (typeof data?.type === "string" && data.type.startsWith("hamur-cms:")) run(data as M)
  }
  view.addEventListener("message", read)
  return () => view.removeEventListener("message", read)
}
