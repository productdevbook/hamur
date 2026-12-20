import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import {
  allowedBlock,
  componentName,
  documentProblem,
  IMAGE_SCHEMES,
  isComponent,
  placeText,
  safeUrl,
} from "../src/body.ts"
import type { Issue } from "./api.ts"
import type { DocumentControl } from "./form.ts"
import { el } from "./dom.ts"
import {
  astOf,
  block,
  change,
  changeTable,
  holderOf,
  indent,
  insert,
  insertInline,
  insertNodes,
  INLINE,
  isCell,
  isList,
  join,
  move,
  newTable,
  outdent,
  paragraph,
  pathTo,
  remove,
  retag,
  rootOf,
  split,
  textsOf,
  toggleList,
  toggleQuote,
  type Block,
  type Change,
  type Focus,
} from "./document.ts"
import { codeControl, entryForm, issuesAt, refusalLine, type Control, type FormContext } from "./form.ts"
import { imagePicker } from "./media-picker.ts"
import {
  linkAt,
  MARKS as MARK_TAGS,
  marked,
  marksAt,
  replaceNode,
  setMark,
  slice,
  switched,
  toggleMark,
  widthOfNodes,
  withBreaks,
  type Mark,
} from "../src/inline.ts"
import { inlineOf, pastedBlocks, pastedText, withoutInline } from "../src/paste.ts"
import { emptyOf, takesProps, type JsonSchema } from "./schema.ts"
import type { AdminBlock } from "../src/server/admin/types.ts"
import { drawInline, readInline, selectIn, selectionIn, type Drawn } from "./text.ts"

/** The steps undo goes back, and the pause in typing that ends one. */
const UNDO_MAX = 200
const TYPING_PAUSE = 1000

const MARKS: ReadonlyArray<[tag: string, label: string, key: string, shift?: true]> = [
  ["strong", "Bold", "b"],
  ["em", "Italic", "i"],
  ["del", "Strikethrough", "x", true],
  ["code", "Code", "e"],
]
const STYLES = [["p", "Paragraph"], ...[1, 2, 3, 4, 5, 6].map((level) => [`h${level}`, `Heading ${level}`])]
const FORMATS: Readonly<Record<string, string>> = {
  formatBold: "strong",
  formatItalic: "em",
  formatStrikeThrough: "del",
}
const BACKWARD = new Set([
  "deleteContentBackward",
  "deleteWordBackward",
  "deleteSoftLineBackward",
  "deleteHardLineBackward",
])

interface Caret {
  id: number
  start: number
  end: number
}

let editors = 0

/** A field of a block or the panel: a label over an input. */
function field(doc: Document, label: string, value: string): { element: HTMLElement; input: HTMLInputElement } {
  const id = `cms-block-${++editors}`
  const input = el(doc, "input", { id, type: "text", value }) as HTMLInputElement
  return {
    element: el(doc, "div", { class: "cms-field" }, [
      el(doc, "label", { for: id }, [label]),
      el(doc, "hamur-input", {}, [input]),
    ]),
    input,
  }
}

/** An attribute an image or a code block has only when it is not empty. */
function withProp(props: MdProps, name: string, value: string): MdProps {
  const { [name]: _, ...rest } = props
  return value === "" ? rest : { ...rest, [name]: value }
}

/** What the content of a component leaves in a text once the component is taken away: its inline nodes, and the text of its blocks and slots. */
function textIn(nodes: readonly MdNode[]): MdNode[] {
  const out: MdNode[] = []
  let isApart = false
  for (const node of nodes) {
    const isInline = typeof node === "string" || INLINE.has(node[0]) || isComponent(node[0])
    const own = isInline
      ? [node]
      : node[0] === "template" || node[0] === "p"
        ? textIn(node.slice(2) as MdNode[])
        : inlineOf([node])
    if (!own.length) continue
    if (out.length && (isApart || !isInline)) out.push(" ")
    out.push(...own)
    isApart = !isInline
  }
  return out
}

/** Whether `nodes` hold an image or a component, which the browser copies as the label it is drawn with. */
const holdsAtom = (nodes: readonly MdNode[]): boolean =>
  nodes.some(
    (node) =>
      typeof node !== "string" && (MARK_TAGS.has(node[0]) ? holdsAtom(node.slice(2) as MdNode[]) : node[0] !== "br"),
  )

/** `nodes` for a text that takes no line break, a heading or a cell. */
const onOneLine = (nodes: readonly MdNode[]): MdNode[] =>
  nodes.map((node): MdNode => {
    if (typeof node === "string") return node
    if (node[0] === "br") return " "
    return MARK_TAGS.has(node[0]) ? [node[0], node[1], ...onOneLine(node.slice(2) as MdNode[])] : node
  })

/** The clipboard type of a copy with an image or a component: the key of `copied`, so nodes come from an editor of this page and no other site. */
const COPIED_TYPE = "application/x-hamur-cms"
let copied: { key: string; nodes: string } | undefined

type Components = ReadonlyMap<string, AdminBlock & { props: string[] }>

/** `node` with every component of `known` as `allowedBlock` leaves it, so a form holds what a save takes; the same node when nothing is left out. */
function openedNode(node: MdNode, known: Components): MdNode {
  if (typeof node === "string") return node
  const declared = known.get(node[0])?.props
  const allowed = declared ? allowedBlock(node, declared).node : node
  const [tag, props, ...children] = allowed
  const opened = children.map((child) => openedNode(child, known))
  if (allowed === node && opened.every((child, index) => child === children[index])) return node
  return [tag, props, ...opened]
}

interface TrustedTypes {
  createPolicy(name: string, rules: { createHTML(html: string): string }): { createHTML(html: string): string }
}
let policy: ReturnType<TrustedTypes["createPolicy"]> | undefined

/**
 * Pasted HTML as an inert document: it runs no script and loads nothing. `require-trusted-types-for` takes no plain string here, and
 * `hamur` is the policy every `trusted-types` list names; nothing else on the admin's pages makes it.
 */
function parsedPaste(view: Window & typeof globalThis, html: string): HTMLElement {
  policy ??= (view as { trustedTypes?: TrustedTypes }).trustedTypes?.createPolicy("hamur", {
    createHTML: (text) => text,
  })
  return new view.DOMParser().parseFromString(policy ? policy.createHTML(html) : html, "text/html").body
}

/**
 * The editor of a Markdown document, named `label`: each text is its own editable element, and every other block a form. A document the
 * CMS would not store, or the editor cannot show, is shown as JSON and kept. Its value is `undefined` when nothing is written.
 */
export function blockEditor(ctx: FormContext, label: string, value: unknown): DocumentControl {
  const problem = value === undefined || value === null ? undefined : documentProblem(value, [])
  const asCode = (reason: string): Control => {
    const control = codeControl(ctx, `cms-block-${++editors}`, value, `Not edited here: ${reason}`)
    control.element.setAttribute("role", "group")
    control.element.setAttribute("aria-label", label)
    return { ...control, refuse: refusalLine(ctx.doc, control.element) }
  }
  if (problem) return asCode(`${problem.path.length ? `${placeText(problem.path)}: ` : ""}${problem.message}`)
  try {
    return documentEditor(ctx, label, (value ?? undefined) as MdRoot | undefined)
  } catch (error) {
    return asCode(error instanceof Error ? error.message : String(error))
  }
}

function documentEditor(ctx: FormContext, label: string, value: MdRoot | undefined): DocumentControl {
  const { doc } = ctx
  const components = (ctx.blocks ?? []).filter((one): one is AdminBlock & { props: string[] } => one.props !== null)
  const view = doc.defaultView!
  const known: Components = new Map(components.map((one) => [one.name, one]))
  const drawn: Drawn = new WeakMap()
  const opened = value && (openedNode(value, known) as MdRoot)
  const first = rootOf(opened, new Set(known.keys()))
  let root = first
  let caret: Caret | undefined
  let current: number | undefined
  let pending: Mark[] | undefined
  let undone: Array<{ root: Block; caret: Caret | undefined }> = []
  let redone: typeof undone = []
  let step: { key: string; at: number } | undefined
  let elements = new Map<Block, HTMLElement>()
  /** The form of each component, the props it was made from or gave last, as JSON, and its value then. */
  const forms = new Map<number, { control: Control; props: string; last: string }>()
  /** The document the editor was given last, and the blocks it was read into. */
  let given = { root: first, value: opened }
  let sent = first
  let refused: Array<Control["refuse"]> = []

  const surface = el(doc, "div", { class: "cms-blocks" })
  const panel = el(doc, "div", { class: "cms-panel" })
  panel.hidden = true
  const status = el(doc, "p", { class: "cms-hint", role: "status" })
  const element = el(doc, "div", { class: "cms-editor", role: "group", "aria-label": label })

  const isOwn = (target: EventTarget | null): target is HTMLElement =>
    (target as Element | null)?.closest?.(".cms-editor") === element
  const blockAt = (id: number | undefined) => (id === undefined ? undefined : pathTo(root, id).at(-1))
  const hostOf = (id: number) => surface.querySelector<HTMLElement>(`[data-text="${id}"]`)
  const hostAt = (target: EventTarget | null) =>
    isOwn(target) ? (target.closest<HTMLElement>("[data-text]") ?? undefined) : undefined

  // A browser keeps the selection of a text when the focus moves to a block or a button; the caret is there only while the text has the focus.
  const readCaret = (isLeaving = false) => {
    const selection = view.getSelection()
    const hostOfEnd = (node: Node | null | undefined) =>
      hostAt(node?.nodeType === 3 ? node.parentElement : (node as Element | null))
    const host = hostOfEnd(selection?.anchorNode)
    // A selection across texts is of none of them, so no tool acts on the one before it.
    if (host !== hostOfEnd(selection?.focusNode)) {
      caret = undefined
      pending = undefined
      return
    }
    const at = host && selectionIn(host, drawn)
    if (!host || !at || !(isLeaving || host.contains(doc.activeElement))) return
    const next = { id: Number(host.dataset.text), ...at }
    if (caret?.id !== next.id || caret.start !== next.start || caret.end !== next.end) pending = undefined
    caret = next
    current = next.id
  }
  /** The text the caret was in last, when it is still there. */
  const selected = () => {
    readCaret()
    const one = caret && caret.id === current ? blockAt(caret.id) : undefined
    return one?.inline ? { one, inline: one.inline, ...caret! } : undefined
  }

  const record = (key?: string) => {
    const now = Date.now()
    const isSame = key !== undefined && step?.key === key && now - step.at < TYPING_PAUSE
    step = key === undefined ? undefined : { key, at: now }
    if (isSame) return
    undone = [...undone, { root, caret }].slice(-UNDO_MAX)
    redone = []
  }

  /** Puts a change its element already shows into the document. */
  const amend = (id: number, run: (one: Block) => Block, key: string) => {
    record(key)
    const before = pathTo(root, id)
    root = change(root, id, (one) => [run(one)])
    for (const [index, one] of pathTo(root, id).entries()) {
      const shown = elements.get(before[index]!)
      elements.delete(before[index]!)
      if (shown) elements.set(one, shown)
    }
  }

  /** Reads the forms of the components; true when one holds something else than before. */
  const readForms = (): boolean => {
    let found = false
    for (const [id, form] of forms) {
      const props = form.control.value() as MdProps
      const text = JSON.stringify(props)
      if (text === form.last) continue
      form.last = form.props = text
      amend(id, (one) => ({ ...one, props }), `form:${id}`)
      found = true
    }
    return found
  }

  const select = ({ id, start, end }: Caret) => {
    const host = hostOf(id)
    if (!host) return
    selectIn(host, start, end, drawn)
    caret = { id, start, end }
    current = id
  }
  const focusOn = ({ id, at }: Focus) => {
    const found = blockAt(id)
    if (!found) return
    const one = found.inline ? found : (textsOf(found).at(-1) ?? found)
    if (one.inline) {
      const offset = at === "end" ? widthOfNodes(one.inline) : at
      return select({ id: one.id, start: offset, end: offset })
    }
    const shown = surface.querySelector<HTMLElement>(`[data-block="${one.id}"]`)
    current = one.id
    ;(shown?.matches("[tabindex]") ? shown : shown?.querySelector<HTMLElement>("input, textarea, select"))?.focus()
  }

  const announce = () => element.dispatchEvent(new view.Event("input", { bubbles: true }))

  const apply = ({ root: next, focus }: Change, key?: string) => {
    const isChanged = next !== root
    if (isChanged) {
      record(key)
      root = next
      render()
    }
    pending = undefined
    if (focus) focusOn(focus)
    refresh()
    if (isChanged) announce()
  }

  const travel = (from: typeof undone, to: typeof undone, done: string) => {
    readForms()
    const back = from.pop()
    if (!back) return
    to.push({ root, caret })
    root = back.root
    step = undefined
    pending = undefined
    closePanel()
    render()
    if (back.caret && blockAt(back.caret.id)) select(back.caret)
    else {
      const [first] = textsOf(root)
      if (first) focusOn({ id: first.id, at: 0 })
    }
    status.textContent = done
    refresh()
    announce()
  }
  const undo = () => travel(undone, redone, "Undone")
  const redo = () => travel(redone, undone, "Redone")

  // The browser blurs an element that is drawn again, so a command names the place the caret goes to.
  const command = (run: (id: number) => Change | undefined) => () => {
    readCaret()
    readForms()
    const id = blockAt(current) ? current! : textsOf(root)[0]?.id
    const next = id === undefined ? undefined : run(id)
    if (next) apply(next)
  }
  const keepCaret = (id: number): Focus => ({ id, at: caret?.id === id ? caret.end : "end" })

  const toggle = (tag: string) => {
    const text = selected()
    if (!text) return
    if (text.start === text.end) {
      const next = switched(pending ?? marksAt(text.inline, text.start, text.end), tag)
      select(text)
      pending = next
      return refresh()
    }
    apply({
      root: change(root, text.id, (one) => [{ ...one, inline: toggleMark(text.inline, text.start, text.end, tag) }]),
    })
    select(text)
    refresh()
  }

  const closePanel = () => {
    panel.hidden = true
    panel.replaceChildren()
  }
  const button = (text: string, run: () => void, attributes: Record<string, string> = {}) => {
    const native = el(doc, "button", { type: "button", ...attributes }, [text]) as HTMLButtonElement
    // Pressed by mouse it would take the selection away from the text it acts on.
    native.addEventListener("mousedown", (event) => event.preventDefault())
    native.addEventListener("click", () => {
      if (native.getAttribute("aria-disabled") !== "true") run()
    })
    return native
  }

  /** Opens a form under the toolbar; `done` gives why it is not taken, or takes it. */
  const openPanel = (
    legend: string,
    at: Caret,
    fields: HTMLElement[],
    done: () => string | undefined | Promise<string | undefined>,
    removed?: () => string | undefined,
  ) => {
    const error = el(doc, "p", { class: "cms-error", role: "alert" })
    const close = () => {
      closePanel()
      select(at)
    }
    const finish = (run: typeof done) => () => {
      const end = (refused: string | undefined) => {
        if (refused === undefined) closePanel()
        else error.textContent = refused
      }
      const refused = run()
      if (refused instanceof Promise) void refused.then((late) => error.isConnected && end(late))
      else end(refused)
    }
    const take = finish(done)
    panel.replaceChildren(
      el(doc, "fieldset", { class: "cms-group" }, [
        el(doc, "legend", {}, [legend]),
        ...fields,
        error,
        el(doc, "div", { class: "cms-actions" }, [
          button("Apply", take),
          ...(removed ? [button("Remove", finish(removed))] : []),
          button("Cancel", close),
        ]),
      ]),
    )
    panel.onkeydown = (event) => {
      if (event.key === "Escape") close()
      else if (event.key !== "Enter" || (event.target as Element).tagName !== "INPUT") return
      else take()
      event.preventDefault()
      event.stopPropagation()
    }
    panel.hidden = false
    panel.querySelector<HTMLElement>("input, textarea, select, button")?.focus()
  }

  /** `run` while the text `id` is what it is now, since a panel keeps places in it; why not once it is another. */
  const whileSame = (id: number, run: () => string | undefined) => {
    const textNow = () => JSON.stringify(blockAt(id)?.inline)
    const before = textNow()
    return () => (textNow() === before ? run() : "The text changed since this was opened; select the place again")
  }

  const openLink = () => {
    const text = selected()
    if (!text) return
    const link = linkAt(text.inline, text.end)
    const range = link && text.start === text.end ? { ...text, start: link.start, end: link.end } : text
    const at: Caret = { id: text.id, start: range.start, end: range.end }
    const url = field(doc, "URL", typeof link?.props.href === "string" ? link.props.href : "")
    const put = (inline: MdNode[], end: number): undefined => {
      apply({ root: change(root, at.id, (one) => [{ ...one, inline }]) })
      select({ id: at.id, start: at.start, end })
      return undefined
    }
    openPanel(
      "Link",
      at,
      [url.element],
      whileSame(at.id, () => {
        const href = url.input.value.trim()
        if (href === "" || !safeUrl(href)) return "Enter a path, or a URL of http, https, mailto, tel or sms"
        const now = blockAt(at.id)?.inline ?? []
        const mark: Mark = { tag: "a", props: { ...link?.props, href } }
        if (at.start === at.end) {
          apply(insertInline(root, at.id, at.start, at.end, marked(href, [mark])))
        } else put(setMark(now, at.start, at.end, mark, true), at.end)
        return undefined
      }),
      link &&
        whileSame(at.id, () =>
          put(setMark(blockAt(at.id)?.inline ?? [], at.start, at.end, { tag: "a", props: {} }, false), at.end),
        ),
    )
  }

  const imageFields = (props: MdProps) => {
    const text = (name: string) => (typeof props[name] === "string" ? (props[name] as string) : "")
    const src = field(doc, "Image URL", text("src"))
    if (ctx.media)
      src.element.append(
        imagePicker(doc, ctx.media, (reference) => {
          src.input.value = reference
          src.input.dispatchEvent(new view.Event("input", { bubbles: true }))
        }),
      )
    return { src, alt: field(doc, "Alternative text", text("alt")), title: field(doc, "Title", text("title")) }
  }
  const IMAGE_REFUSED = "Enter a path, or a URL of http or https"
  const isImage = (src: string) => src !== "" && safeUrl(src, IMAGE_SCHEMES)

  const opens = (node: MdElement) => node[0] === "img" || known.has(node[0])

  /** The form of an image or component in a text. */
  const openInline = (id: number, node: MdElement) => {
    const inline = blockAt(id)?.inline
    if (!inline) return
    const at: Caret = { id, start: 0, end: 0 }
    const put = (next: MdNode[]): undefined => {
      apply({
        root: change(root, id, (one) => [{ ...one, inline: replaceNode(one.inline!, node, next) }]),
        focus: { id, at: "end" },
      })
      return undefined
    }
    const [tag, props, ...children] = node
    if (tag === "img") {
      const fields = imageFields(props)
      return openPanel(
        "Image",
        at,
        [fields.src.element, fields.alt.element, fields.title.element],
        whileSame(id, () => {
          const src = fields.src.input.value.trim()
          if (!isImage(src)) return IMAGE_REFUSED
          put([["img", withProp({ ...props, src, alt: fields.alt.input.value }, "title", fields.title.input.value)]])
          return undefined
        }),
        whileSame(id, () => put([])),
      )
    }
    const sources: NonNullable<FormContext["sources"]> = new Set()
    const form = entryForm({ ...ctx, sources }, known.get(tag)!.schema as JsonSchema, props)
    const take = whileSame(id, () => {
      const refused = form.element.querySelector<HTMLElement>("[data-cms-refused]")
      if (refused) return refused.dataset.cmsRefused
      return form.element.isConnected ? put([[tag, form.value() as MdProps, ...children]]) : undefined
    })
    openPanel(
      componentName(tag),
      at,
      [form.element],
      () =>
        [...sources].every((source) => source.isRead())
          ? take()
          : Promise.all([...sources].map((source) => source.read())).then(take),
      whileSame(id, () => put(textIn(children))),
    )
  }

  /** The props a new component starts with: what its form holds before anything is typed. */
  const newProps = (name: string): MdProps => {
    const schema = known.get(name)!.schema as JsonSchema
    return JSON.parse(JSON.stringify(entryForm(ctx, schema, (emptyOf(schema) ?? {}) as MdProps).value())) as MdProps
  }

  const draw = (one: Block, next: Map<Block, HTMLElement>): HTMLElement => {
    const shown = elements.get(one)
    const keep = (kept: Block) => {
      const own = elements.get(kept)
      if (own) next.set(kept, own)
      kept.blocks?.forEach(keep)
    }
    if (shown) {
      keep(one)
      return shown
    }
    const made = create(one, (children) => children.map((child) => draw(child, next)))
    made.dataset.block = String(one.id)
    next.set(one, made)
    return made
  }

  const hostFor = (one: Block): HTMLElement => {
    const host = el(doc, "div", {
      class: `cms-text cms-text-${one.tag}`,
      role: "textbox",
      "aria-multiline": "true",
      contenteditable: "true",
      "data-text": String(one.id),
    })
    drawInline(doc, host, one.inline!, drawn, opens)
    return host
  }

  const create = (one: Block, children: (blocks: Block[]) => HTMLElement[]): HTMLElement => {
    const { id, tag, props } = one
    if (one.inline) return isCell(one) ? el(doc, tag, {}, [hostFor(one)]) : el(doc, "div", {}, [hostFor(one)])
    if (one.kept !== undefined)
      return el(
        doc,
        "div",
        { class: "cms-code", role: "group", tabindex: "0", "aria-label": `${keptName(one)}, edited in code` },
        [el(doc, "strong", {}, [keptName(one)]), el(doc, "pre", {}, [JSON.stringify(one.kept, null, 2)])],
      )
    if (one.code !== undefined) {
      const language = field(doc, "Language", typeof props.language === "string" ? props.language : "")
      const area = el(doc, "textarea", { "aria-label": "Code", rows: "6", spellcheck: "false" }) as HTMLTextAreaElement
      area.value = one.code
      area.addEventListener("input", () => amend(id, (now) => ({ ...now, code: area.value }), `code:${id}`))
      language.input.addEventListener("input", () =>
        amend(
          id,
          ({ source: _, ...now }) => ({ ...now, props: withProp(now.props, "language", language.input.value.trim()) }),
          `language:${id}`,
        ),
      )
      return el(doc, "fieldset", { class: "cms-group" }, [el(doc, "legend", {}, ["Code"]), language.element, area])
    }
    if (tag === "img") {
      const { src, alt, title } = imageFields(props)
      const error = el(doc, "p", { class: "cms-error", role: "alert" })
      src.input.addEventListener("input", () => {
        const url = src.input.value.trim()
        if (isImage(url) || url === blockAt(id)?.props.src) {
          error.textContent = ""
          delete src.input.dataset.cmsRefused
        } else {
          error.textContent = IMAGE_REFUSED
          src.input.dataset.cmsRefused = `Image URL: ${IMAGE_REFUSED}`
        }
        if (isImage(url)) amend(id, (now) => ({ ...now, props: { ...now.props, src: url } }), `src:${id}`)
      })
      alt.input.addEventListener("input", () =>
        amend(id, (now) => ({ ...now, props: { ...now.props, alt: alt.input.value } }), `alt:${id}`),
      )
      title.input.addEventListener("input", () =>
        amend(id, (now) => ({ ...now, props: withProp(now.props, "title", title.input.value) }), `title:${id}`),
      )
      return el(doc, "fieldset", { class: "cms-group" }, [
        el(doc, "legend", {}, ["Image"]),
        src.element,
        error,
        alt.element,
        title.element,
      ])
    }
    if (tag === "hr")
      return el(doc, "div", { class: "cms-break", role: "group", tabindex: "0", "aria-label": "Thematic break" }, [
        el(doc, "hr"),
      ])
    const inside = children(one.blocks ?? [])
    if (tag === "table") {
      const cells = (what: "row" | "column", by: -1 | 1) => () => {
        readCaret()
        readForms()
        const now = blockAt(id)!
        const own = textsOf(now)
        const cell = own.find((each) => each.id === current) ?? own.at(-1)!
        apply(changeTable(root, cell.id, what, by))
      }
      return el(doc, "div", { class: "cms-table" }, [
        el(doc, "table", {}, inside),
        el(doc, "div", { class: "cms-actions", role: "group", "aria-label": "Table" }, [
          button("Add row", cells("row", 1)),
          button("Remove row", cells("row", -1)),
          button("Add column", cells("column", 1)),
          button("Remove column", cells("column", -1)),
        ]),
      ])
    }
    if (tag === "li" && typeof props.checked === "boolean") {
      const box = el(doc, "input", { type: "checkbox", "aria-label": "Done" }) as HTMLInputElement
      box.checked = props.checked
      box.addEventListener("change", () =>
        amend(id, (now) => ({ ...now, props: { ...now.props, checked: box.checked } }), `checked:${id}`),
      )
      return el(doc, "li", { class: "cms-task" }, [box, el(doc, "div", {}, inside)])
    }
    if (tag === "ol") return el(doc, "ol", { start: String(props.start ?? 1) }, inside)
    if (tag === "template")
      return el(doc, "fieldset", { class: "cms-group" }, [
        el(doc, "legend", {}, [`Slot ${JSON.stringify(props.slot ?? "default")}`]),
        ...inside,
      ])
    if (isComponent(tag)) {
      const given = JSON.stringify(props)
      // An edit in its content makes the block anew; its form stays, with a text in it that is not taken yet.
      let form = forms.get(id)
      if (form?.props !== given) {
        const control = entryForm(ctx, known.get(tag)!.schema as JsonSchema, props)
        form = { control, props: given, last: JSON.stringify(control.value()) }
        forms.set(id, form)
      }
      const { control } = form
      return el(doc, "fieldset", { class: "cms-group cms-component" }, [
        el(doc, "legend", {}, [componentName(tag)]),
        control.element,
        el(doc, "div", { class: "cms-slot", role: "group", "aria-label": `Content of ${componentName(tag)}` }, inside),
      ])
    }
    return el(doc, tag, {}, inside)
  }

  const keptName = ({ tag }: Block) => (isComponent(tag) ? componentName(tag) : tag === "html" ? "HTML" : tag)

  const nameTexts = (one: Block, place: string) => {
    if (one.inline) {
      const own = STYLES.find(([tag]) => tag === one.tag)?.[1] ?? ""
      hostOf(one.id)?.setAttribute("aria-label", one.tag === "p" && place !== "" ? place : own || place)
    } else if (one.tag === "table") {
      const rows = one.blocks!.flatMap((part) => part.blocks!)
      for (const [row, { blocks }] of rows.entries())
        for (const [column, cell] of blocks!.entries())
          hostOf(cell.id)?.setAttribute("aria-label", `Row ${row + 1}, column ${column + 1}`)
    } else
      for (const child of one.blocks ?? [])
        nameTexts(child, one.tag === "li" ? "List item" : one.tag === "blockquote" ? "Quote" : isList(one) ? place : "")
  }

  function render(): void {
    const next = new Map<Block, HTMLElement>()
    surface.replaceChildren(...(root.blocks ?? []).map((one) => draw(one, next)))
    elements = next
    const left = new Set([...next.keys()].map(({ id }) => id))
    for (const id of forms.keys()) if (!left.has(id)) forms.delete(id)
    nameTexts(root, "")
  }

  const styles = el(
    doc,
    "select",
    { "aria-label": "Style" },
    STYLES.map(([tag, name]) => el(doc, "option", { value: tag }, [name!])),
  ) as HTMLSelectElement
  styles.addEventListener("change", () => {
    const text = selected()
    if (text && !isCell(text.one)) apply(retag(root, text.id, styles.value))
  })

  const marks = MARKS.map(([tag, name, key, shift]) => ({
    tag,
    native: button(name, () => toggle(tag), {
      "aria-pressed": "false",
      "aria-keyshortcuts": shift ? `Control+Shift+${key.toUpperCase()}` : `Control+${key.toUpperCase()}`,
    }),
  }))
  const link = button("Link", openLink, { "aria-pressed": "false", "aria-keyshortcuts": "Control+K" })
  const inList = (id: number, run: (item: number) => Change) => {
    const item = pathTo(root, id).findLast((one) => one.tag === "li")
    return item && run(item.id)
  }
  const bullets = button(
    "Bulleted list",
    command((id) => toggleList(root, id, "ul")),
    { "aria-pressed": "false" },
  )
  const numbers = button(
    "Numbered list",
    command((id) => toggleList(root, id, "ol")),
    { "aria-pressed": "false" },
  )
  const tasks = button(
    "Task list",
    command((id) => toggleList(root, id, "ul", false)),
    { "aria-pressed": "false" },
  )
  const quote = button(
    "Quote",
    command((id) => toggleQuote(root, id)),
    { "aria-pressed": "false" },
  )
  const doIndent = command((id) => inList(id, (item) => indent(root, item, keepCaret(id))))
  const doOutdent = command((id) => inList(id, (item) => outdent(root, item, keepCaret(id))))
  const moveBy = (by: -1 | 1) => command((id) => move(root, id, by, keepCaret(id)))
  const arrows: Record<string, () => void> = {
    ArrowUp: moveBy(-1),
    ArrowDown: moveBy(1),
    ArrowRight: doIndent,
    ArrowLeft: doOutdent,
  }
  const doRemove = command((id) => remove(root, id))
  const undoButton = button("Undo", undo, { "aria-keyshortcuts": "Control+Z" })
  const redoButton = button("Redo", redo, { "aria-keyshortcuts": "Control+Shift+Z" })

  const insertable = components.filter(({ schema }) => takesProps(schema as JsonSchema, ctx.extensions?.fields))
  const kinds: Array<[string, string, () => Block]> = [
    ["text", "Paragraph", () => paragraph()],
    ["pre", "Code", () => block("pre", {}, { code: "" })],
    ["table", "Table", newTable],
    ["img", "Image", () => block("img", { src: "", alt: "" })],
    ["hr", "Thematic break", () => block("hr")],
    ...insertable.map(({ name }): [string, string, () => Block] => [
      `component:${name}`,
      componentName(name),
      () => block(name, newProps(name), { blocks: [] }),
    ]),
  ]
  const kind = el(
    doc,
    "select",
    { "aria-label": "Block to insert" },
    kinds.map(([value, name]) => el(doc, "option", { value }, [name])),
  ) as HTMLSelectElement
  const insertBlock = button("Insert block", () => {
    readCaret()
    readForms()
    const [, , make] = kinds.find(([value]) => value === kind.value)!
    apply(insert(root, current, [make()]))
  })
  const isInline = () => kind.value === "img" || kind.value.startsWith("component:")
  const insertText = button("Insert in text", () => {
    const text = selected()
    if (!text) return
    if (kind.value !== "img") {
      const name = kind.value.slice("component:".length)
      const node: MdElement = [name, newProps(name), ...slice(text.inline, text.start, text.end)]
      apply(insertInline(root, text.id, text.start, text.end, [node]))
      return openInline(text.id, node)
    }
    const fields = imageFields({})
    const insertImage = () => {
      const src = fields.src.input.value.trim()
      if (!isImage(src)) return IMAGE_REFUSED
      const props = withProp({ src, alt: fields.alt.input.value }, "title", fields.title.input.value)
      apply(insertInline(root, text.id, text.start, text.end, [["img", props]]))
      return undefined
    }
    openPanel(
      "Image",
      text,
      [fields.src.element, fields.alt.element, fields.title.element],
      whileSame(text.id, insertImage),
    )
  })
  kind.addEventListener("change", () => refresh())

  const toolbarAttributes = {
    class: "cms-toolbar",
    role: "toolbar",
    "aria-label": `Formatting of ${label}`,
    "aria-keyshortcuts": "Alt+F10",
  }
  const toolbar = el(doc, "div", toolbarAttributes, [
    styles,
    ...marks.map(({ native }) => native),
    link,
    bullets,
    numbers,
    tasks,
    quote,
    button("Indent", doIndent, { "aria-keyshortcuts": "Alt+Shift+ArrowRight" }),
    button("Outdent", doOutdent, { "aria-keyshortcuts": "Alt+Shift+ArrowLeft" }),
    button("Move up", moveBy(-1), { "aria-keyshortcuts": "Alt+Shift+ArrowUp" }),
    button("Move down", moveBy(1), { "aria-keyshortcuts": "Alt+Shift+ArrowDown" }),
    button("Remove block", doRemove),
    undoButton,
    redoButton,
    kind,
    insertBlock,
    insertText,
  ])
  const tools = [...toolbar.children] as HTMLElement[]
  const rove = (to: HTMLElement) => {
    for (const tool of tools) tool.tabIndex = tool === to ? 0 : -1
  }
  rove(tools[0]!)
  toolbar.addEventListener("focusin", (event) => rove(event.target as HTMLElement))
  toolbar.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault()
      const text = selected()
      const id = blockAt(current)?.id ?? textsOf(root)[0]?.id
      if (text) select(text)
      else if (id !== undefined) focusOn({ id, at: "end" })
      return
    }
    const at = tools.indexOf(event.target as HTMLElement)
    const places: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tools.length - 1 }
    const to = places[event.key]
    if (to === undefined || at === -1 || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    tools[(to + tools.length) % tools.length]!.focus()
  })

  /** Shows in the toolbar what the caret stands in. */
  function refresh(): void {
    const path = blockAt(current) ? pathTo(root, current!) : []
    const one = path.at(-1)
    const text = one?.inline && caret?.id === one.id ? caret : undefined
    const on = text ? (pending ?? marksAt(one!.inline!, text.start, text.end)) : []
    for (const { tag, native } of marks)
      native.setAttribute("aria-pressed", String(on.some((mark) => mark.tag === tag)))
    link.setAttribute("aria-pressed", String(text !== undefined && linkAt(one!.inline!, text.end) !== undefined))
    const item = path.findLastIndex((each) => each.tag === "li")
    const list = path[item - 1]
    const isTask = typeof path[item]?.props.checked === "boolean"
    bullets.setAttribute("aria-pressed", String(list?.tag === "ul" && !isTask))
    numbers.setAttribute("aria-pressed", String(list?.tag === "ol" && !isTask))
    tasks.setAttribute("aria-pressed", String(isTask))
    quote.setAttribute("aria-pressed", String(path.some((each) => each.tag === "blockquote")))
    undoButton.setAttribute("aria-disabled", String(!undone.length))
    redoButton.setAttribute("aria-disabled", String(!redone.length))
    insertText.setAttribute("aria-disabled", String(!isInline()))
    if (one?.inline && !isCell(one)) styles.value = one.tag
  }

  const isBreaking = ({ tag }: Block) => tag === "p"

  const type = (host: HTMLElement) => {
    const id = Number(host.dataset.text)
    amend(id, (one) => ({ ...one, inline: withBreaks(readInline(host, drawn), one.inline!) }), `type:${id}`)
    const one = blockAt(id)!
    if (!one.inline!.length && !host.hasChildNodes()) drawInline(doc, host, [], drawn, opens)
    readCaret()
  }

  surface.addEventListener("beforeinput", (event) => {
    if (!hostAt(event.target)) return
    const text = selected()
    const kindOf = event.inputType
    const handled = (run?: () => void) => {
      event.preventDefault()
      run?.()
    }
    if (kindOf === "historyUndo") return handled(undo)
    if (kindOf === "historyRedo") return handled(redo)
    if (kindOf.startsWith("format")) return handled(() => FORMATS[kindOf] !== undefined && toggle(FORMATS[kindOf]))
    if (
      [
        "insertFromDrop",
        "insertFromPaste",
        "insertLink",
        "insertHorizontalRule",
        "insertOrderedList",
        "insertUnorderedList",
      ].includes(kindOf)
    )
      return handled()
    if (!text) return
    const { id, start, end } = text
    if (kindOf === "insertParagraph" || (kindOf === "insertLineBreak" && !isBreaking(text.one)))
      return handled(() => apply(split(root, id, start, end)))
    if (kindOf === "insertLineBreak") return handled(() => apply(insertInline(root, id, start, end, [["br", {}]])))
    if (BACKWARD.has(kindOf) && start === 0 && end === 0) return handled(() => apply(join(root, id)))
    if (kindOf === "insertText" && pending && event.data !== null) {
      const typed = marked(event.data, pending)
      return handled(() => apply(insertInline(root, id, start, end, typed), `type:${id}`))
    }
  })

  element.addEventListener("input", (event) => {
    // A select fires this before its change, whose listener reads the choice that `refresh` would put back.
    if (toolbar.contains(event.target as Node)) return
    const host = hostAt(event.target)
    if (host) type(host)
    readForms()
    refresh()
  })
  for (const name of ["change", "click"])
    element.addEventListener(name, () => {
      if (readForms()) refresh()
    })
  // A switch's change does not bubble, and its own listener runs after this one.
  element.addEventListener(
    "checkedchange",
    () =>
      setTimeout(() => {
        if (!readForms()) return
        refresh()
        announce()
      }),
    true,
  )

  const openAtom = (target: EventTarget | null): boolean => {
    const atom = isOwn(target) ? target.closest<HTMLElement>(".cms-atom") : null
    const node = atom && drawn.get(atom)
    const host = hostAt(atom)
    if (!node || !host || !opens(node)) return false
    openInline(Number(host.dataset.text), node)
    return true
  }

  surface.addEventListener("click", (event) => {
    if (hostAt(event.target) && (event.target as Element).closest("a")) event.preventDefault()
    openAtom(event.target)
  })
  surface.addEventListener("focusin", (event) => {
    if (!isOwn(event.target)) return
    const id = Number(event.target.closest<HTMLElement>("[data-block]")?.dataset.block)
    if (id) current = id
    readCaret()
    refresh()
  })
  for (const name of ["keyup", "mouseup", "focusout"])
    surface.addEventListener(name, (event) => {
      if (!hostAt(event.target)) return
      readCaret(name === "focusout")
      refresh()
    })
  surface.addEventListener("drop", (event) => {
    if (hostAt(event.target)) event.preventDefault()
  })
  for (const name of ["copy", "cut"] as const)
    surface.addEventListener(name, (event) => {
      const text = hostAt(event.target) && selected()
      if (!text || text.start === text.end || !event.clipboardData) return
      const nodes = slice(text.inline, text.start, text.end)
      if (!holdsAtom(nodes)) return
      event.preventDefault()
      const selection = view.getSelection()!
      const shown = el(doc, "div", {}, [selection.getRangeAt(0).cloneContents()])
      copied = { key: String(Math.random()), nodes: JSON.stringify(nodes) }
      event.clipboardData.setData(COPIED_TYPE, copied.key)
      event.clipboardData.setData("text/html", shown.innerHTML)
      event.clipboardData.setData("text/plain", selection.toString())
      if (name === "cut") apply(insertInline(root, text.id, text.start, text.end, []))
    })
  surface.addEventListener("paste", (event) => {
    if (!hostAt(event.target)) return
    event.preventDefault()
    const text = selected()
    if (!text || !event.clipboardData) return
    const { id, start, end } = text
    const put = (next: Change) => {
      const problem = documentProblem(astOf(next.root), [])
      status.textContent = problem ? `Not pasted. ${problem.message}` : ""
      if (!problem) apply(next)
    }
    if (copied && event.clipboardData.getData(COPIED_TYPE) === copied.key) {
      const own = JSON.parse(copied.nodes) as MdNode[]
      return put(insertInline(root, id, start, end, isBreaking(text.one) ? own : onOneLine(own)))
    }
    const plain = event.clipboardData.getData("text/plain")
    let nodes: MdNode[]
    try {
      const html = event.clipboardData.getData("text/html")
      nodes = html === "" ? pastedText(plain) : pastedBlocks(parsedPaste(view, withoutInline(html)))
    } catch {
      nodes = pastedText(plain)
    }
    const [only] = nodes
    if (only === undefined) return
    if (nodes.length === 1 && (only as MdElement)[0] === "p")
      return put(insertInline(root, id, start, end, isCell(text.one) ? inlineOf(nodes) : (only.slice(2) as MdNode[])))
    if (text.one.tag !== "p") return put(insertInline(root, id, start, end, inlineOf(nodes)))
    const parent = pathTo(root, id).at(-2)
    const isItemText = parent?.tag === "li" && parent.blocks![0] === text.one
    const isItems = nodes.length === 1 && ["ul", "ol"].includes((only as MdElement)[0])
    if (!isItemText || isItems) return put(insertNodes(root, id, start, end, nodes))
    if (!nodes.every((node) => (node as MdElement)[0] === "p"))
      return put(insertInline(root, id, start, end, inlineOf(nodes)))
    const items = nodes.map((node): MdElement => ["li", {}, ...(node.slice(2) as MdNode[])])
    put(insertNodes(root, id, start, end, [["ul", {}, ...items]]))
  })

  /** The place left or right of the edge of `id`, in the text beside it. */
  const beside = (id: number, by: -1 | 1): Focus | undefined => {
    const texts = textsOf(root)
    const next = texts[texts.findIndex((one) => one.id === id) + by]
    return next && { id: next.id, at: by === 1 ? 0 : "end" }
  }
  const isOnEdge = (host: HTMLElement, text: NonNullable<ReturnType<typeof selected>>, by: -1 | 1): boolean => {
    const line = view.getSelection()!.getRangeAt(0).getBoundingClientRect()
    if (line.height === 0) return by === -1 ? text.start === 0 : text.end === widthOfNodes(text.inline)
    const box = host.getBoundingClientRect()
    return by === -1 ? line.top - box.top < line.height : box.bottom - line.bottom < line.height
  }

  element.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || !isOwn(event.target)) return
    const run = (act: () => void) => {
      event.preventDefault()
      act()
    }
    const { key, shiftKey, altKey } = event
    const isInput = event.target.matches("input, textarea, select")
    const letter = key.toLowerCase()
    if ((event.ctrlKey || event.metaKey) && !altKey) {
      if (isInput) return
      if (letter === "z") return run(shiftKey ? redo : undo)
      if (letter === "y") return run(redo)
      if (!hostAt(event.target)) return
      if (letter === "k" && !shiftKey) return run(openLink)
      const mark = MARKS.find(([, , own, shift]) => own === letter && (shift ?? false) === shiftKey)
      if (mark) return run(() => toggle(mark[0]))
      return
    }
    if (toolbar.contains(event.target) || panel.contains(event.target)) return
    // Shift+Tab goes through every text before this one, and the tools act on the last one that had the focus.
    if (altKey && key === "F10") return run(() => tools.find((tool) => tool.tabIndex === 0)!.focus())
    if (altKey && shiftKey) {
      const act = arrows[key]
      if (act) run(act)
      return
    }
    if (altKey) return
    if ((key === "Enter" || key === " ") && event.target.matches(".cms-atom"))
      return run(() => void openAtom(event.target))
    if (event.target.matches("[data-block][tabindex]") && (key === "Delete" || key === "Backspace"))
      return run(doRemove)
    const host = hostAt(event.target)
    const text = host && selected()
    if (!host || !text || text.start !== text.end || shiftKey) return
    const { id, start } = text
    const isEnd = start === widthOfNodes(text.inline)
    if (key === "Backspace" && start === 0) return run(() => apply(join(root, id)))
    if (key === "Delete" && isEnd) {
      const parent = pathTo(root, id).at(-2)!
      const next = parent.blocks![parent.blocks!.indexOf(text.one) + 1]
      return run(() => {
        if (next?.inline && next.tag === "p" && !isCell(text.one)) apply(join(root, next.id))
      })
    }
    const by = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1
    const leaves =
      key === "ArrowLeft"
        ? start === 0
        : key === "ArrowRight"
          ? isEnd
          : (key === "ArrowUp" || key === "ArrowDown") && isOnEdge(host, text, by)
    const to = leaves ? beside(id, by) : undefined
    if (to) run(() => (focusOn(to), refresh()))
  })

  const refuse = (issues: readonly Issue[]) => {
    for (const line of refused) line([])
    for (const { control } of forms.values()) control.refuse([])
    const found = new Map<number, Issue[]>()
    for (const { message, path } of issues) {
      const holder = holderOf(sent, path)
      found.set(holder.id, [...(found.get(holder.id) ?? []), { message, path: holder.path }])
    }
    refused = [...found].map(([id, own]) => {
      const form = forms.get(id)
      form?.control.refuse(issuesAt(own, "props"))
      const line = refusalLine(doc, surface.querySelector<HTMLElement>(`[data-block="${id}"]`) ?? element)
      line(
        own
          .filter(({ path }) => !form || path[0] !== "props")
          .map(({ message, path }) => {
            const props = path.lastIndexOf("props")
            return { message, path: props === -1 ? [] : path.slice(props + 1) }
          }),
      )
      return line
    })
  }

  const textAt = (index: number) => {
    const { id } = holderOf(root, ["children", index])
    const one = root.blocks!.find((each) => each.id === id)
    return one?.inline && !one.bare ? { id, inline: one.inline } : undefined
  }
  const putText = (id: number, inline: MdNode[]) => {
    readForms()
    const own = blockAt(id)
    if (!own?.inline) return
    const next = withBreaks(isBreaking(own) ? inline : onOneLine(inline), own.inline)
    apply({ root: change(root, id, (one) => [{ ...one, inline: next }]) }, `type:${id}`)
  }

  render()
  refresh()
  element.append(toolbar, panel, surface, status)
  return {
    element,
    refuse,
    texts: {
      at: textAt,
      put: putText,
      focus: (index) => focusOn({ id: holderOf(root, ["children", index]).id, at: "end" }),
      replace: (document) => {
        readForms()
        const value = document && (openedNode(document, known) as MdRoot)
        given = { root: rootOf(value, new Set(known.keys())), value }
        apply({ root: given.root })
      },
    },
    value: () => {
      readForms()
      sent = root
      if (root === given.root && given.value) return given.value
      const ast = astOf(root)
      return ast.length > 2 ? ast : undefined
    },
  }
}
