/** Makes a `tag` element with `props` (`className` for its utility classes) and appends `children`. */
export const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

export const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"

/** The utility class strings the panel's own views share, as on the design boards. */
export const UI = {
  button: `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 bg-transparent text-fg-2 ring-1 ring-inset ring-line-strong font-medium text-sm whitespace-nowrap cursor-pointer hover:bg-hover hover:text-fg disabled:opacity-40 disabled:cursor-default ${FOCUS}`,
  primary: `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 bg-fg text-app font-medium text-sm whitespace-nowrap cursor-pointer ${FOCUS}`,
  iconButton: `inline-flex items-center justify-center size-6 rounded-md border-0 bg-transparent text-fg-3 cursor-pointer hover:bg-hover hover:text-fg disabled:opacity-40 disabled:cursor-default ${FOCUS}`,
  field: `h-6 min-w-0 px-2 rounded-md border-0 bg-field ring-1 ring-inset ring-line text-xs text-fg placeholder:text-fg-4 ${FOCUS}`,
  strip: "flex-none flex items-center gap-2 h-9 px-3 border-b border-line",
  groupHead: "flex items-center gap-2 h-8 mt-1 px-4 bg-field text-xs",
  label: "pb-0.5 text-xs font-medium text-fg-3",
  row: "flex items-center gap-3 min-h-7 text-sm",
  rowKey: "flex-none w-24 text-fg-3",
  rowValue: "flex-1 flex items-center gap-2 min-w-0 text-fg",
  notice: "m-0 p-4 text-sm text-fg-3",
  error: "m-0 p-4 whitespace-pre-wrap font-mono text-xs text-red",
  th: "h-8 px-2.5 border-b border-line text-left text-xs font-medium text-fg-3 whitespace-nowrap",
  td: "h-9 px-2.5 align-middle",
  tr: "hover:bg-hover",
  textarea: `block w-full min-h-20 px-2 py-1.5 rounded-md border-0 bg-field ring-1 ring-inset ring-line font-mono text-xs text-fg placeholder:text-fg-4 ${FOCUS}`,
  pill: `inline-flex items-center gap-1.5 h-6 px-2 rounded-md border-0 font-medium text-xs whitespace-nowrap cursor-pointer ${FOCUS}`,
  chip: "inline-flex items-center justify-center h-5 px-1.5 rounded-full ring-1 ring-inset ring-line-strong font-mono text-2xs font-semibold text-fg-2",
  hint: "text-xs text-fg-3",
  fail: "text-xs text-red",
  item: "flex items-center gap-3 min-h-8 mx-1.5 px-2.5 rounded-md",
  listButton: `flex items-center gap-2 w-full min-h-7 px-2.5 py-1 border-0 rounded-md bg-transparent text-left text-xs font-mono cursor-pointer hover:bg-hover ${FOCUS}`,
} as const

/** A toggle button's classes: `on` marks the one that is selected. */
export const pill = (on: boolean): string =>
  `${UI.pill} ${on ? "bg-active text-fg" : "bg-transparent text-fg-3 hover:bg-hover hover:text-fg"}`

/** An underlined tab's classes: `on` marks the selected one. */
export const tab = (on: boolean): string =>
  `inline-flex items-center h-7 px-0.5 mr-3.5 border-0 border-b-2 bg-transparent text-sm cursor-pointer ${FOCUS} ${on ? "border-fg text-fg" : "border-transparent text-fg-3 hover:text-fg"}`

/** Colours a status line: red and `data-error` when it reports a failure, the muted hint colour otherwise. */
export function tone(node: HTMLElement, failed: boolean): void {
  node.className = `${failed ? UI.fail : UI.hint} empty:hidden`
  node.toggleAttribute("data-error", failed)
}
