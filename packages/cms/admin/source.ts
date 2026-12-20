import type { MdRoot } from "hamur/markdown"
import type { Answer } from "./api.ts"
import { blockEditor } from "./blocks.ts"
import { button, el } from "./dom.ts"
import { refusalLine, type DocumentControl, type FormContext } from "./form.ts"
import { markedSource, mergedDocument, sourceOf } from "./merge.ts"

/** The pause in typing after which the source is read, so the live preview follows it. */
const TYPING_PAUSE = 400
const EMPTY: MdRoot = ["root", {}]
const READ_ONLY = "Read-only: Markdown is edited where the site's server runs on Bun"

/** A source that is open: what it was written from, and the document its last text that was read is. */
interface Source {
  text: string
  stored: MdRoot | undefined
  /** The `markedSource` of `stored` read back, which tells the nodes nobody edited. */
  back?: MdRoot
  read: string
  document: MdRoot | undefined
}

/**
 * The editor of a Markdown document, with "Markdown", which shows its source in place of its blocks. Its value is what the source was when it
 * was last read; a text that is refused stays, says why, and keeps the entry from a save and the blocks from coming back.
 */
export function documentEditor(ctx: FormContext, label: string, value: unknown): DocumentControl {
  const control = blockEditor(ctx, label, value)
  const { texts } = control
  if (!texts) return control
  const { doc, readMarkdown } = ctx
  const view = doc.defaultView!
  const area = el(doc, "textarea", {
    class: "cms-source",
    "aria-label": `${label} as Markdown`,
    rows: "20",
    spellcheck: "false",
    ...(readMarkdown ? {} : { readonly: "" }),
  }) as HTMLTextAreaElement
  const panel = el(doc, "div", {}, [area, ...(readMarkdown ? [] : [el(doc, "p", { class: "cms-hint" }, [READ_ONLY])])])
  const status = el(doc, "p", { class: "cms-hint", role: "status" })
  const line = refusalLine(doc, panel, area)
  let source: Source | undefined

  const complain = (message?: string) => {
    if (message === undefined) delete area.dataset.cmsRefused
    else area.dataset.cmsRefused = `${label}: ${message}`
    line(message === undefined ? [] : [{ message, path: [] }])
  }
  const take = (own: Source, text: string, document: MdRoot | undefined) => {
    own.read = text
    own.document = document
    complain()
    element.dispatchEvent(new view.Event("input", { bubbles: true }))
  }

  const nodesOf = async (own: Source, text: string): Promise<Answer<{ body: MdRoot }>> => {
    const next = await readMarkdown!(text)
    if (!next.ok || own.back) return next
    if (own.stored) {
      const back = await readMarkdown!(markedSource(own.stored))
      if (!back.ok)
        return {
          ...back,
          message: `The document as it was does not read back, so an edit would change it: ${back.message}`,
        }
      own.back = back.data.body
    } else own.back = EMPTY
    return next
  }
  const readNow = async () => {
    const own = source
    while (own && own === source && own.read !== area.value) {
      const text = area.value
      if (text === own.text) {
        take(own, text, own.stored)
        continue
      }
      const answer = await nodesOf(own, text)
      if (own !== source) return
      if (answer.ok) {
        const document = mergedDocument(own.stored ?? EMPTY, own.back!, answer.data.body)
        take(own, text, document.length > 2 ? document : undefined)
      } else if (area.value === text) return complain(answer.message)
    }
    if (own && own === source) complain()
  }
  let reading: Promise<void> | undefined
  const read = () => (reading ??= readNow().finally(() => (reading = undefined)))

  let pause: ReturnType<typeof setTimeout> | undefined
  area.addEventListener("input", () => {
    clearTimeout(pause)
    pause = setTimeout(read, TYPING_PAUSE)
  })

  const show = () => {
    const stored = control.value() as MdRoot | undefined
    let text: string
    try {
      text = stored ? sourceOf(stored) : ""
    } catch (error) {
      status.textContent = `This has no Markdown: ${error instanceof Error ? error.message : String(error)}`
      return
    }
    area.value = text
    source = { text: area.value, stored, read: area.value, document: stored }
    complain()
    host.replaceChildren(panel)
    toggle.native.setAttribute("aria-pressed", "true")
  }
  const hide = async () => {
    clearTimeout(pause)
    await read()
    if (!source) return
    if (source.read !== area.value) return area.focus()
    const { document, stored } = source
    source = undefined
    host.replaceChildren(control.element)
    toggle.native.setAttribute("aria-pressed", "false")
    if (document !== stored) texts.replace(document)
  }
  const turn = async () => {
    status.textContent = ""
    if (source) return hide()
    // A block may hold a document of its own, whose source may be open.
    await Promise.all([...(ctx.sources ?? [])].map((other) => other.read()))
    const refused = control.element.querySelector<HTMLElement>("[data-cms-refused]")
    if (!refused) return source ? undefined : show()
    status.textContent = refused.dataset.cmsRefused!
    refused.focus()
  }
  const toggle = button(doc, "Markdown", () => void turn(), { "aria-pressed": "false" })
  const host = el(doc, "div", {}, [control.element])
  const element = el(doc, "div", { class: "cms-document" }, [
    el(doc, "div", { class: "cms-actions" }, [toggle.element, status]),
    host,
  ])
  ctx.sources?.add({
    read,
    isRead: () =>
      !element.isConnected || !source || (source.read === area.value && area.dataset.cmsRefused === undefined),
  })

  return {
    element,
    value: () => (source ? source.document : control.value()),
    refuse: (issues) => {
      if (!source) control.refuse(issues)
      else if (area.dataset.cmsRefused === undefined) line(issues.map(({ message }) => ({ message, path: [] })))
    },
    texts: {
      at: (index) => (source ? undefined : texts.at(index)),
      // An edit in place that began before the source was opened ends in it, unless the source was edited since.
      put: (id, inline) => {
        if (source && area.value !== source.text) return
        texts.put(id, inline)
        if (!source) return
        show()
        element.dispatchEvent(new view.Event("input", { bubbles: true }))
      },
      focus: (index) => (source ? area.focus() : texts.focus(index)),
      replace: (document) => {
        texts.replace(document)
        if (!source) return
        source = undefined
        host.replaceChildren(control.element)
        toggle.native.setAttribute("aria-pressed", "false")
        show()
      },
    },
  }
}
