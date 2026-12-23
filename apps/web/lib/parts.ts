import { attribute, escapeHtml } from "./html.ts"
import { icon } from "./icons.ts"

/** The attributes of an element: `true` stands for one without a value, `undefined` and `false` for none. */
export type Attributes = Record<string, string | boolean | undefined>

export const attributes = (list: Attributes = {}): string =>
  Object.entries(list)
    .map(([name, value]) => (value === true ? ` ${name}` : value ? attribute(name, value) : ""))
    .join("")

/** A key to press; `label` is HTML and `size` its height in pixels, else that of the style sheet. */
export const cap = (label: string, size: number | undefined, list?: Attributes): string =>
  `<button type="button" class="u-cap" data-wide${size ? ` style="--u:${size}px"` : ""}${attributes(list)}>${label}</button>`

/** Keys of which one is down. */
export const caps = (label: string, list: string[], more?: Attributes): string =>
  `<div class="sv-caps" role="group" aria-label="${escapeHtml(label)}"${attributes(more)}>${list.join("")}</div>`

/** The status of an answer, as a lamp. */
export const lamp = (status: number): string => `<b class="sv-lamp" data-s="${String(status)[0]}">${status}</b>`

export const copyButton = (list?: Attributes): string =>
  `<button type="button" class="u-copy" data-copy${attributes(list)}>Copy</button>`

/** A command in one line, with Copy. */
export const command = (text: string, list?: Attributes): string =>
  `<div class="u-cmd"><code${attributes(list)}>${escapeHtml(text).replace(/--\S+(?: \w+)?/g, "<span>$&</span>")}</code>${copyButton()}</div>`

export interface Step {
  /** HTML. */
  title: string
  /** HTML. */
  text: string
  /** HTML. */
  code: string
}

/** Numbered steps, one below the other, each with its file or command open. */
export const steps = (list: Step[], heading = "h3"): string =>
  `<ol class="sv-does">${list.map(({ title, text, code }) => `<li><div><${heading}>${title}</${heading}>${text}</div><div>${code}</div></li>`).join("")}</ol>`

/** A table that becomes a list on a narrow screen; the cells are HTML. */
export const dataTable = (columns: string[], rows: string[][], label: string): string =>
  `<table class="sv-table" aria-label="${escapeHtml(label)}"><thead><tr>${columns.map((column) => `<th scope="col">${column}</th>`).join("")}</tr></thead><tbody>${rows
    .map(
      ([first = "", ...rest]) =>
        `<tr><th scope="row">${first}</th>${rest.map((cell, at) => `<td data-l="${escapeHtml(columns[at + 1]!)}">${cell}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table>`

/** A large field with a magnifying glass. */
export const bigField = (label: string, placeholder: string, list?: Attributes): string =>
  `<label class="nf-field sv-big">${icon("search")}<input type="search" placeholder="${escapeHtml(placeholder)}" aria-label="${escapeHtml(label)}" autocomplete="off" autocapitalize="off" spellcheck="false"${attributes(list)}></label>`

export interface Seek {
  label: string
  placeholder: string
  /** Words to try, as keys. */
  tries: string[]
  /** What it finds: "page". */
  unit: string
  list?: Attributes
}

/** One large field on the wall; `seek.ts` writes what it finds into the element of `found`. */
export const seek = ({ label, placeholder, tries, unit, list }: Seek): string =>
  `<form data-seek="${unit}"${attributes(list)}>${bigField(label, placeholder, { "data-seek-field": true })}<div class="sv-caps sv-tries" role="group" aria-label="Try one">${tries.map((word) => cap(escapeHtml(word), 40, { "data-try": word, "aria-pressed": "false" })).join("")}</div></form>`

export const found = '<div class="sv-found" data-hits hidden></div>'
