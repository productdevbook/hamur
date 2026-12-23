/** A note beside the text. */
export default function ProseBlockquote({ children = "" }: { children?: string }): string {
  return `<blockquote class="u-callout"><div>${children}</div></blockquote>`
}
