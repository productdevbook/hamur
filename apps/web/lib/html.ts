const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

export const escapeHtml = (value: string): string => value.replace(/[&<>"]/g, (char) => ESCAPES[char]!)

/** Text whose `backticks` are code. */
export const inlineCode = (value: string): string => escapeHtml(value).replace(/`([^`]+)`/g, "<code>$1</code>")

export const attribute = (name: string, value: string | undefined): string =>
  value === undefined ? "" : ` ${name}="${escapeHtml(value)}"`

export const count = (n: number, noun: string): string => `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`
