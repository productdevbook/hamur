/** Each table in a box that scrolls sideways. */
export default function ProseTable({ children = "" }: { children?: string }): string {
  return `<div class="ds-table" tabindex="0"><table>${children}</table></div>`
}
