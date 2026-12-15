const MARK = /#hamur-style-([0-9a-f]+)/g

/** The one CSS rule that stands for the stylesheet `id` in a build that lists stylesheets and reads none. */
export function styleMark(id: string): string {
  const hex = [...new TextEncoder().encode(id)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
  return `#hamur-style-${hex}{order:0}`
}

/** The ids of the style marks in `css`, in order. */
export function markedStyles(css: string): string[] {
  const decoder = new TextDecoder()
  return [...css.matchAll(MARK)].map(([, hex]) =>
    decoder.decode(Uint8Array.from(hex!.match(/../g)!, (byte) => parseInt(byte, 16))),
  )
}
