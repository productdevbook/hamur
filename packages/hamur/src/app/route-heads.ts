import type { Head, HeadEntry, HeadInput } from "./head.ts"

const routeHeads = new WeakMap<object, HeadEntry[]>()

/** Replaces the route's head entries of the screen in `head` with `inputs`; with none it only removes them. True when any entry was removed or pushed, so the caller applies the head. */
export function setRouteHeads(head: Partial<Head> | undefined, inputs: HeadInput[]): boolean {
  if (!head) return false
  const previous = routeHeads.get(head) ?? []
  for (const entry of previous) entry.dispose()
  routeHeads.delete(head)
  if (head.push && inputs.length)
    routeHeads.set(
      head,
      inputs.map((input) => head.push!(input, { layer: "route" })),
    )
  return previous.length > 0 || inputs.length > 0
}

const filesHeads = new WeakMap<object, { entry: HeadEntry; text: string }>()

/** The one `"files"` entry of the screen in `head`, the image tags of the page; true when the document needs `apply()`. */
export function setFilesHead(head: Partial<Head> | undefined, input: HeadInput | undefined): boolean {
  if (!head?.push) return false
  const known = filesHeads.get(head)
  if (!input) {
    if (!known) return false
    known.entry.dispose()
    filesHeads.delete(head)
    return true
  }
  const text = JSON.stringify(input)
  if (!known) {
    filesHeads.set(head, { entry: head.push(input, { layer: "files" }), text })
    return true
  }
  if (known.text === text) return false
  known.entry.patch(input)
  known.text = text
  return true
}
