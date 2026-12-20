import { formFields, formHtml, formNode, type FormNode, type FormState } from "../form.ts"
import { collectionLabel } from "../label.ts"
import type { SiteCollection } from "./collections.ts"
import type { Noun } from "./visitor-post.ts"

/** The address a form posts to. */
export const formAction = (baseURL: string, form: string): string =>
  `${baseURL.replace(/\/+$/, "")}/api/_cms/forms/${encodeURIComponent(form)}`

/** The longest path a page remembers to lead back to. */
const BACK_MAX = 2000

/** `path` when it is one on this site, with its query: never another host's, and nothing a header or a link would read as more. */
export const backOf = (path: string | null | undefined): string | undefined =>
  path && path.length <= BACK_MAX && /^\/(?![/\\])[^\\\x00-\x20\x7f]*$/.test(path) ? path : undefined

/** A page of its own for a post without a script: no script, no style and nothing a cache keeps. */
export function page(status: number, title: string, body: FormNode[], back: string | undefined): Response {
  const nodes: FormNode[] = [
    ["h1", {}, title],
    ...body,
    ...(back === undefined ? [] : [["p", {}, ["a", { href: back }, "Back to the page"]] as FormNode]),
  ]
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${formHtml(["title", {}, title])}</head><body>${formHtml(["main", {}, ...nodes])}</body></html>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
        "content-security-policy": "default-src 'none'; img-src 'self'; form-action 'self'; base-uri 'none'",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex",
      },
    },
  )
}

export const thanksPage = (back: string | undefined, text = "Your message was sent."): Response =>
  page(200, "Thank you", [["p", {}, text]], back)

export const refusalPage = (
  status: number,
  message: string,
  back: string | undefined,
  noun: Noun = "message",
  more: FormNode[] = [],
): Response => page(status, `Your ${noun} was not sent`, [["p", { role: "alert" }, message], ...more], back)

/** The form again with what the visitor wrote and why it was refused. */
export function formPage(
  form: Pick<SiteCollection, "name" | "schema">,
  action: string,
  state: FormState,
  isOld: boolean,
  back: string | undefined,
): Response {
  const note = isOld
    ? "This form changed since you opened it. Check your message and send it again."
    : "Your message was not sent yet. Check the marked fields."
  return page(
    422,
    collectionLabel(form),
    [["p", { role: "alert" }, note], formNode({ form: form.name, action, fields: formFields(form.schema) }, state)!],
    back,
  )
}
