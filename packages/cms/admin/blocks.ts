import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import type { CrdtDocument, CrdtStep, CrdtVersion } from "hamur/markdown/internal"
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
import { peerCarets } from "./carets.ts"
import type { DocumentControl, DocumentCopy } from "./form.ts"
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
  placeIn,
  retag,
  shownAt,
  split,
  textsOf,
  toggleList,
  toggleQuote,
  treeOf,
  writeChange,
  type Block,
  type Change,
  type Focus,
  type Keys,
} from "./document.ts"
import { bothSteps, isNow, isStep, ownBody, writtenBeside, type EditedBody } from "./edited.ts"
import {
  codeControl,
  entryForm,
  issuesAt,
  refusalLine,
  type Control,
  type EntryForm,
  type FormContext,
} from "./form.ts"
import { lockControl } from "./lock.ts"
import { imagePicker } from "./media-picker.ts"
import {
  linkAt,
  MARKS as MARK_TAGS,
  marked,
  marksAt,
  replaceRange,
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
import {
  addBlocks,
  blocksOf as bodyBlocks,
  bodyView,
  editText,
  isSameBody,
  leavesOf,
  lookOfText,
  mergeInto,
  nodesOf as storedNodes,
  spansOf,
  withNodesOf,
} from "../src/shared-body.ts"
import { memberSite } from "../src/typing-format.ts"
import { drawInline, placeOf, readInline, selectIn, selectionIn, type Drawn } from "./text.ts"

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
  /** The units of the document before its ends, which stay where they are as others type. */
  units?: [start: string, end: string]
}

/** One's own edits that are taken back at once, and where the caret was before them. */
interface Step {
  step: CrdtStep
  caret: Caret | undefined
}

/** A block as it is drawn. */
interface Shown {
  block: Block
  element: HTMLElement
  /** What holds the blocks in it. */
  inside?: HTMLElement
  /** What holds the text of it. */
  host?: HTMLElement
  /** Draws what differs of the block; `false` when its element has to be made anew. */
  update(one: Block, old: Block): boolean
}

const CHANGED_SINCE = "The text changed since this was opened; select the place again"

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

/** What a value of a form says, for a member to read. */
const shownValue = (value: unknown) =>
  typeof value === "string" ? value : value === undefined ? "nothing" : JSON.stringify(value)

/** Makes the children of `container` those of `wanted`, in order; one that has the focus is not taken out, which would blur it. */
function arrange(container: HTMLElement, wanted: readonly HTMLElement[]): void {
  const own = new Set<Node>(wanted)
  for (const child of [...container.childNodes]) if (!own.has(child)) child.remove()
  const { activeElement } = container.ownerDocument
  let next = container.firstChild
  for (const element of wanted) {
    if (element !== next && element.parentNode === container && element.contains(activeElement))
      while (next && next !== element) {
        const after: ChildNode | null = next.nextSibling
        next.remove()
        next = after
      }
    if (element === next) next = next.nextSibling
    else container.insertBefore(element, next)
  }
}

/** Puts `value` into a text field, whose caret stays in the text it was in. */
function setText(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const before = input.value
  if (before === value) return
  const isHere = input.ownerDocument.activeElement === input
  const [start, end] = [input.selectionStart ?? 0, input.selectionEnd ?? 0]
  input.value = value
  if (!isHere) return
  const least = Math.min(before.length, value.length)
  let same = 0
  while (same < least && before[same] === value[same]) same++
  let last = 0
  while (last < least - same && before.at(-1 - last) === value.at(-1 - last)) last++
  const moved = (at: number) =>
    at <= same ? at : at >= before.length - last ? at + value.length - before.length : value.length - last
  input.setSelectionRange(moved(start), moved(end))
}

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
 * CMS would not store, or the editor cannot show, is shown as JSON and kept. Its value is `undefined` when nothing is written. Every edit
 * goes through `body`, the document of `value` several may type in, or one of its own.
 */
export function blockEditor(ctx: FormContext, label: string, value: unknown, body?: EditedBody): DocumentControl {
  const problem = value === undefined || value === null ? undefined : documentProblem(value, [])
  const asCode = (reason: string): Control => {
    const control = codeControl(ctx, `cms-block-${++editors}`, value, `Not edited here: ${reason}`)
    control.element.setAttribute("role", "group")
    control.element.setAttribute("aria-label", label)
    return { ...control, refuse: refusalLine(ctx.doc, control.element) }
  }
  if (problem) return asCode(`${problem.path.length ? `${placeText(problem.path)}: ` : ""}${problem.message}`)
  try {
    return documentEditor(ctx, label, (value ?? undefined) as MdRoot | undefined, body)
  } catch (error) {
    return asCode(error instanceof Error ? error.message : String(error))
  }
}

function documentEditor(
  ctx: FormContext,
  label: string,
  value: MdRoot | undefined,
  shared: EditedBody | undefined,
): DocumentControl {
  const { doc } = ctx
  const components = (ctx.blocks ?? []).filter((one): one is AdminBlock & { props: string[] } => one.props !== null)
  const view = doc.defaultView!
  const known: Components = new Map(components.map((one) => [one.name, one]))
  const declared = new Map(components.map((one) => [one.name, one.props]))
  const drawn: Drawn = new WeakMap()
  /** The document the editor was given last; it is the value again while the body says the same. */
  let given = shared ? value : value && (openedNode(value, known) as MdRoot)
  let body = shared ?? ownBody(given)
  let keys: Keys = new Map()
  /** The changes of the body that are drawn: without those others made since a text is composed, or since a source was opened. */
  let version: CrdtVersion = body.document.version
  let root = treeOf(bodyView(body.document), declared, keys)
  let caret: Caret | undefined
  let current: number | undefined
  let pending: Mark[] | undefined
  let undone: Step[] = []
  let redone: Step[] = []
  let step: { key: string; at: number } | undefined
  /** The text or field an input method writes in, which nothing draws anew meanwhile. */
  let composing: HTMLElement | undefined
  /** The text drawn anew as it lost the focus, where the browser's selection is no more the caret. */
  let redrawn: HTMLElement | undefined
  /** What was asked for meanwhile. */
  let waiting: Array<() => void> = []
  /** A source that is open, told when its document is another one. */
  let sourceOpen: { renewed: () => void } | undefined
  let copies = 0
  /** The text whose edit on the page goes on, and the changes of others it knows. */
  let placed: { id: number; version: CrdtVersion; key: string } | undefined
  const elements = new Map<number, Shown>()
  /** What each text shows, as `lookOfText` says it. */
  const looks = new WeakMap<HTMLElement, string>()
  /** The form of each component, the props it was made from or gave last, as JSON, and its value then. */
  const forms = new Map<number, { control: EntryForm; props: string; last: string }>()
  /** What was put into the forms here, until somebody who did not know of it wrote another value there. */
  const mine = new Map<string, { id: number; of: string; name: string; value: unknown; end: number }>()
  const locks = new Map<number, { holder: string; sign: HTMLElement; unlock: () => void }>()
  let sent = root
  let refused: Array<Control["refuse"]> = []

  const surface = el(doc, "div", { class: "cms-blocks" })
  const panel = el(doc, "div", { class: "cms-panel" })
  panel.hidden = true
  const status = el(doc, "p", { class: "cms-hint", role: "status" })
  const element = el(doc, "div", { class: "cms-editor", role: "group", "aria-label": label })

  let past: { version: CrdtVersion; document: CrdtDocument } | undefined
  /** The body as it is drawn. */
  const shownBody = (): CrdtDocument => {
    if (isNow(body.document, version)) return body.document
    if (past?.version !== version) past = { version, document: body.document.fork("shown0", version) }
    return past.document
  }
  const look = () => (root = treeOf(bodyView(shownBody()), declared, keys, root))
  /** `known` with the changes made here since. */
  const withOwn = (known: CrdtVersion): CrdtVersion => {
    const { site, version: now } = body.document
    return { ...known, [site]: now[site] ?? 0 }
  }

  const isOwn = (target: EventTarget | null): target is HTMLElement =>
    (target as Element | null)?.closest?.(".cms-editor") === element
  const blockAt = (id: number | undefined) => (id === undefined ? undefined : pathTo(root, id).at(-1))
  /** The block an element stands in, in the form of which may be an editor of its own. */
  const holderOfElement = (target: Element | null): Block | undefined => {
    let holder = target?.closest<HTMLElement>("[data-block]")
    while (holder && holder.closest(".cms-editor") !== element)
      holder = holder.parentElement?.closest<HTMLElement>("[data-block]")
    return holder ? blockAt(Number(holder.dataset.block)) : undefined
  }
  const hostOf = (id: number) => elements.get(id)?.host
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
    caret = kept(next)
    current = next.id
  }
  /** `place` with the units of the document it is between. */
  function kept({ id, start, end }: Caret): Caret {
    const { of, text } = blockAt(id) ?? {}
    if (of === undefined || !text) return { id, start, end }
    const document = shownBody()
    const unitAt = (at: number) => document.anchor(of, placeIn(text, at))
    return { id, start, end, units: [unitAt(start), unitAt(end)] }
  }
  /** Where the units of `place` are now; none when their text is gone. */
  const found = (place: Caret): Caret | undefined => {
    const document = shownBody()
    const [start, end] = (place.units ?? []).map((unit) => document.place(unit))
    if (!start || !end) return place.units || !blockAt(place.id)?.inline ? undefined : { ...place, start: 0, end: 0 }
    const one = textsOf(root).find(({ of }) => of === start.id)
    if (!one) return undefined
    const at = shownAt(one.text!, start.offset)
    return { id: one.id, start: at, end: end.id === start.id ? Math.max(at, shownAt(one.text!, end.offset)) : at }
  }
  /** Keeps `place` while others type: gives where it is, none once a part of its text at an end of it is gone. */
  const held = ({ id, start, end }: Caret): (() => Caret | undefined) => {
    const { of, text } = blockAt(id) ?? {}
    if (of === undefined || !text || start === end) {
      const point = kept({ id, start, end })
      return () => found(point)
    }
    const document = shownBody()
    const units = [placeIn(text, start) + 1, placeIn(text, end)].map((at) => document.anchor(of, at))
    const width = document.place(units[0]!)!.offset - placeIn(text, start)
    return () => {
      const now = shownBody()
      const [first, last] = units.map((unit) => {
        const place = now.place(unit)
        return place && now.anchor(place.id, place.offset) === unit ? place : undefined
      })
      if (!first || !last || last.id !== first.id) return undefined
      const one = textsOf(root).find((each) => each.of === first.id)
      if (!one) return undefined
      return { id: one.id, start: shownAt(one.text!, first.offset - width), end: shownAt(one.text!, last.offset) }
    }
  }
  /** The text the caret was in last, when it is still there. */
  const selected = () => {
    readCaret()
    const one = caret && caret.id === current ? blockAt(caret.id) : undefined
    return one?.inline ? { one, inline: one.inline, ...caret! } : undefined
  }

  const record = (made: CrdtStep, before: Caret | undefined, key?: string) => {
    if (!isStep(made)) return
    const now = Date.now()
    const isOne = key !== undefined && step?.key === key && (now - step.at < TYPING_PAUSE || key.startsWith("copy:"))
    step = key === undefined ? undefined : { key, at: now }
    const last = undone.at(-1)
    if (isOne && last) undone = undone.with(-1, { ...last, step: bothSteps(last.step, made) })
    else undone = [...undone, { step: made, caret: before }].slice(-UNDO_MAX)
    redone = []
  }
  /** Runs an edit of the body as it is drawn, as a step to undo. */
  const edit = (run: Parameters<EditedBody["edit"]>[0], key?: string) =>
    record(
      drawnWith(() => body.edit(run, version)),
      caret,
      key,
    )
  /** Draws what `run` did to the body; what others did stays back while something holds it, until `catchUp`. */
  function drawnWith<T>(run: () => T): T {
    const isLate = !isNow(body.document, version)
    const made = run()
    version = isLate ? withOwn(version) : body.document.version
    look()
    return made
  }
  const newName = () => {
    const { site, version: now } = body.document
    return `${site}.${now[site] ?? 0}`
  }
  const commit = (change: Change, key?: string, at?: { id: number; at: number }) =>
    edit((draft) => {
      for (const [own, id] of writeChange(draft, root, change, newName(), at)) keys.set(own, id)
    }, key)

  /** Puts a change its element already shows into the document. */
  const amend = (id: number, run: (one: Block) => Block, key: string) => {
    const before = blockAt(id)
    if (!before) return
    commit({ root: change(root, id, (one) => [run(one)]) }, key)
    const now = blockAt(id)
    if (now?.of !== undefined)
      for (const name of new Set([...Object.keys(before.props), ...Object.keys(now.props)]))
        if (JSON.stringify(before.props[name]) !== JSON.stringify(now.props[name]))
          mine.set(`${now.of} ${name}`, {
            id,
            of: now.of,
            name,
            value: now.props[name],
            end: withOwn({})[body.document.site]!,
          })
    const shown = elements.get(id)
    if (shown && now) shown.block = now
    render()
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
    caret = kept({ id, start, end })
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

  const apply = (next: Change, key?: string) => {
    const { focus } = next
    const isChanged = next.root !== root
    if (isChanged) {
      commit(next, key)
      render()
    }
    pending = undefined
    if (focus) focusOn(focus)
    refresh()
    if (isChanged) announce()
  }

  const travel = (from: Step[], to: Step[], done: string) => {
    readForms()
    let back = from.pop()
    const take = () => back && drawnWith(() => body.undo(back!.step))
    let taken = take()
    // What others made of it since left nothing of this step to take back.
    while (taken && !isStep(taken)) {
      back = from.pop()
      taken = take()
    }
    if (!back || !taken) return refresh()
    to.push({ step: taken, caret })
    step = undefined
    pending = undefined
    closePanel()
    render()
    const place = back.caret && found(back.caret)
    if (place) select(place)
    else {
      const [first] = textsOf(root)
      if (first) focusOn({ id: first.id, at: 0 })
    }
    status.textContent = done
    refresh()
    announce()
  }
  /** Runs `act` now, or once the input method is done. */
  const afterInput = (act: () => void) => {
    if (composing) waiting.push(act)
    else act()
  }
  /** Ends what an input method writes, so its word is in the body before what a button does; the caret stays in the text. */
  const endInput = () => {
    const host = composing
    if (!host) return
    host.blur()
    // A browser may tell of the end only later, and then what was asked for waits for it.
    if (!composing && host.dataset.text !== undefined && caret) select(caret)
    else host.focus()
  }
  const undo = () => afterInput(() => travel(undone, redone, "Undone"))
  const redo = () => afterInput(() => travel(redone, undone, "Redone"))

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
      endInput()
      // The word that was just written may be the first there is to undo.
      afterInput(() => {
        if (native.getAttribute("aria-disabled") !== "true") run()
      })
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

  /** `run` with the place a panel was opened at, which others may have moved since; why not once it is gone. */
  const atPlace = (at: Caret, run: (now: Caret & { inline: MdNode[] }) => string | undefined) => {
    const place = held(at)
    return () => {
      const now = place()
      const inline = now && blockAt(now.id)?.inline
      return inline ? run({ ...now, inline }) : CHANGED_SINCE
    }
  }

  const openLink = () => {
    const text = selected()
    if (!text) return
    const link = linkAt(text.inline, text.end)
    const range = link && text.start === text.end ? { ...text, start: link.start, end: link.end } : text
    const at: Caret = { id: text.id, start: range.start, end: range.end }
    const url = field(doc, "URL", typeof link?.props.href === "string" ? link.props.href : "")
    const put = ({ id, start, end }: Caret, inline: MdNode[]): undefined => {
      apply({ root: change(root, id, (one) => [{ ...one, inline }]) })
      select({ id, start, end })
      return undefined
    }
    openPanel(
      "Link",
      at,
      [url.element],
      atPlace(at, (now) => {
        const href = url.input.value.trim()
        if (href === "" || !safeUrl(href)) return "Enter a path, or a URL of http, https, mailto, tel or sms"
        const mark: Mark = { tag: "a", props: { ...link?.props, href } }
        if (now.start !== now.end) return put(now, setMark(now.inline, now.start, now.end, mark, true))
        apply(insertInline(root, now.id, now.start, now.end, marked(href, [mark])))
        return undefined
      }),
      link && atPlace(at, (now) => put(now, setMark(now.inline, now.start, now.end, { tag: "a", props: {} }, false))),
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

  /** The form of an image or component in a text, the one at `start` of the text `id`. */
  const openInline = (id: number, start: number, node: MdElement) => {
    const at: Caret = { id, start, end: start + 1 }
    const place = held(at)
    const put = (next: MdNode[]): string | undefined => {
      const now = place()
      if (!now) return CHANGED_SINCE
      apply({
        root: change(root, now.id, (one) => [{ ...one, inline: replaceRange(one.inline!, now.start, now.end, next) }]),
        focus: { id: now.id, at: "end" },
      })
      return undefined
    }
    const [tag, props, ...children] = openedNode(node, known) as MdElement
    if (tag === "img") {
      const fields = imageFields(props)
      return openPanel(
        "Image",
        at,
        [fields.src.element, fields.alt.element, fields.title.element],
        () => {
          const src = fields.src.input.value.trim()
          if (!isImage(src)) return IMAGE_REFUSED
          const next = withProp({ ...props, src, alt: fields.alt.input.value }, "title", fields.title.input.value)
          return put([["img", next]])
        },
        () => put([]),
      )
    }
    const sources: NonNullable<FormContext["sources"]> = new Set()
    const form = entryForm({ ...ctx, sources }, known.get(tag)!.schema as JsonSchema, props)
    const take = () => {
      const refused = form.element.querySelector<HTMLElement>("[data-cms-refused]")
      if (refused) return refused.dataset.cmsRefused
      return form.element.isConnected ? put([[tag, form.value() as MdProps, ...children]]) : undefined
    }
    openPanel(
      componentName(tag),
      at,
      [form.element],
      () =>
        [...sources].every((source) => source.isRead())
          ? take()
          : Promise.all([...sources].map((source) => source.read())).then(take),
      () => put(textIn(children)),
    )
  }

  /** The props a new component starts with: what its form holds before anything is typed. */
  const newProps = (name: string): MdProps => {
    const schema = known.get(name)!.schema as JsonSchema
    return JSON.parse(JSON.stringify(entryForm(ctx, schema, (emptyOf(schema) ?? {}) as MdProps).value())) as MdProps
  }

  const draw = (one: Block): HTMLElement => {
    let shown = elements.get(one.id)
    if (shown?.block === one) return shown.element
    if (shown && !isLike(shown.block, one)) shown = undefined
    if (shown && !shown.update(one, shown.block)) shown = undefined
    if (!shown) {
      shown = { block: one, ...create(one) }
      shown.element.dataset.block = String(one.id)
      elements.set(one.id, shown)
    }
    shown.block = one
    if (shown.inside) arrange(shown.inside, (one.blocks ?? []).map(draw))
    return shown.element
  }
  /** Whether two blocks are drawn with the same kind of element. */
  const isLike = (a: Block, b: Block) =>
    (a.tag === b.tag || (a.inline !== undefined && b.inline !== undefined && !isCell(a) && !isCell(b))) &&
    (["inline", "kept", "code"] as const).every((name) => (a[name] === undefined) === (b[name] === undefined))

  const drawText = (host: HTMLElement, one: Block) => {
    const look = lookOfText(one.text ?? [])
    if (looks.get(host) === look && host.hasChildNodes()) return
    looks.set(host, look)
    drawInline(doc, host, one.inline!, drawn, opens)
  }
  const hostFor = (one: Block): HTMLElement => {
    const host = el(doc, "div", {
      class: `cms-text cms-text-${one.tag}`,
      role: "textbox",
      "aria-multiline": "true",
      contenteditable: "true",
      "data-text": String(one.id),
    })
    drawText(host, one)
    return host
  }

  /** What others put into the form of a block since its element was drawn; what is typed there is of the value before. */
  const textProp = (props: MdProps, name: string) => (typeof props[name] === "string" ? (props[name] as string) : "")
  const putProp = (input: HTMLInputElement, name: string, one: Block, old: Block) => {
    if (textProp(one.props, name) !== textProp(old.props, name)) setText(input, textProp(one.props, name))
  }

  const create = (one: Block): Omit<Shown, "block"> => {
    const { id, tag, props } = one
    const same = () => true
    if (one.inline) {
      const host = hostFor(one)
      const update = (next: Block, old: Block) => {
        if (next.tag !== old.tag) host.className = `cms-text cms-text-${next.tag}`
        drawText(host, next)
        return true
      }
      return { element: el(doc, isCell(one) ? tag : "div", {}, [host]), host, update }
    }
    if (one.kept !== undefined) {
      const element = el(
        doc,
        "div",
        { class: "cms-code", role: "group", tabindex: "0", "aria-label": `${keptName(one)}, edited in code` },
        [el(doc, "strong", {}, [keptName(one)]), el(doc, "pre", {}, [JSON.stringify(one.kept, null, 2)])],
      )
      return { element, update: (next, old) => JSON.stringify(next.kept) === JSON.stringify(old.kept) }
    }
    if (one.code !== undefined) {
      const language = field(doc, "Language", textProp(props, "language"))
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
      const element = el(doc, "fieldset", { class: "cms-group" }, [
        el(doc, "legend", {}, ["Code"]),
        language.element,
        area,
      ])
      const update = (next: Block, old: Block) => {
        if (next.code !== old.code) setText(area, next.code!)
        putProp(language.input, "language", next, old)
        return true
      }
      return { element, update }
    }
    if (tag === "img") {
      const { src, alt, title } = imageFields(props)
      const error = el(doc, "p", { class: "cms-error", role: "alert" })
      const check = () => {
        const url = src.input.value.trim()
        if (isImage(url) || url === blockAt(id)?.props.src) {
          error.textContent = ""
          delete src.input.dataset.cmsRefused
        } else {
          error.textContent = IMAGE_REFUSED
          src.input.dataset.cmsRefused = `Image URL: ${IMAGE_REFUSED}`
        }
        return url
      }
      src.input.addEventListener("input", () => {
        const url = check()
        if (isImage(url)) amend(id, (now) => ({ ...now, props: { ...now.props, src: url } }), `src:${id}`)
      })
      alt.input.addEventListener("input", () =>
        amend(id, (now) => ({ ...now, props: { ...now.props, alt: alt.input.value } }), `alt:${id}`),
      )
      title.input.addEventListener("input", () =>
        amend(id, (now) => ({ ...now, props: withProp(now.props, "title", title.input.value) }), `title:${id}`),
      )
      const element = el(doc, "fieldset", { class: "cms-group" }, [
        el(doc, "legend", {}, ["Image"]),
        src.element,
        error,
        alt.element,
        title.element,
      ])
      const update = (next: Block, old: Block) => {
        for (const [name, { input }] of Object.entries({ src, alt, title })) putProp(input, name, next, old)
        if (next.props.src !== old.props.src) check()
        return true
      }
      return { element, update }
    }
    if (tag === "hr") {
      const element = el(doc, "div", {
        class: "cms-break",
        role: "group",
        tabindex: "0",
        "aria-label": "Thematic break",
      })
      element.append(el(doc, "hr"))
      return { element, update: same }
    }
    if (tag === "table") {
      const cells = (what: "row" | "column", by: -1 | 1) => () => {
        readCaret()
        readForms()
        const now = blockAt(id)!
        const own = textsOf(now)
        const cell = own.find((each) => each.id === current) ?? own.at(-1)!
        apply(changeTable(root, cell.id, what, by))
      }
      const inside = el(doc, "table")
      const element = el(doc, "div", { class: "cms-table" }, [
        inside,
        el(doc, "div", { class: "cms-actions", role: "group", "aria-label": "Table" }, [
          button("Add row", cells("row", 1)),
          button("Remove row", cells("row", -1)),
          button("Add column", cells("column", 1)),
          button("Remove column", cells("column", -1)),
        ]),
      ])
      return { element, inside, update: same }
    }
    const isTask = ({ props }: Block) => typeof props.checked === "boolean"
    if (tag === "li" && isTask(one)) {
      const box = el(doc, "input", { type: "checkbox", "aria-label": "Done" }) as HTMLInputElement
      box.checked = props.checked as boolean
      box.addEventListener("change", () =>
        amend(id, (now) => ({ ...now, props: { ...now.props, checked: box.checked } }), `checked:${id}`),
      )
      const inside = el(doc, "div")
      const update = (next: Block) => {
        if (!isTask(next)) return false
        box.checked = next.props.checked as boolean
        return true
      }
      return { element: el(doc, "li", { class: "cms-task" }, [box, inside]), inside, update }
    }
    if (tag === "li") {
      const element = el(doc, "li")
      return { element, inside: element, update: (next) => !isTask(next) }
    }
    if (tag === "ol") {
      const startOf = ({ props }: Block) => String(props.start ?? 1)
      const element = el(doc, "ol", { start: startOf(one) })
      const update = (next: Block) => {
        element.setAttribute("start", startOf(next))
        return true
      }
      return { element, inside: element, update }
    }
    if (tag === "template") {
      const nameOf = ({ props }: Block) => `Slot ${JSON.stringify(props.slot ?? "default")}`
      const legend = el(doc, "legend", {}, [nameOf(one)])
      const inside = el(doc, "div", { class: "cms-slot" })
      const update = (next: Block) => {
        legend.textContent = nameOf(next)
        return true
      }
      return { element: el(doc, "fieldset", { class: "cms-group" }, [legend, inside]), inside, update }
    }
    if (isComponent(tag)) {
      const control = entryForm(ctx, known.get(tag)!.schema as JsonSchema, props)
      const form = { control, props: JSON.stringify(props), last: JSON.stringify(control.value()) }
      forms.set(id, form)
      const inside = el(doc, "div", {
        class: "cms-slot",
        role: "group",
        "aria-label": `Content of ${componentName(tag)}`,
      })
      const element = el(doc, "fieldset", { class: "cms-group cms-component" }, [
        el(doc, "legend", {}, [componentName(tag)]),
        control.element,
        inside,
      ])
      const update = (next: Block, old: Block) => {
        const now = JSON.stringify(next.props)
        if (form.props === now) return true
        unlock(id)
        for (const name of new Set([...Object.keys(old.props), ...Object.keys(next.props)]))
          if (JSON.stringify(old.props[name]) !== JSON.stringify(next.props[name])) control.put(name, next.props[name])
        form.props = now
        form.last = JSON.stringify(control.value())
        return true
      }
      return { element, inside, update }
    }
    const element = el(doc, tag)
    return { element, inside: element, update: same }
  }

  const keptName = ({ tag }: Block) => (isComponent(tag) ? componentName(tag) : tag === "html" ? "HTML" : tag)

  const nameText = (one: Block, name: string) => {
    const host = hostOf(one.id)
    if (host && host.getAttribute("aria-label") !== name) host.setAttribute("aria-label", name)
  }
  const nameTexts = (one: Block, place: string) => {
    if (one.inline) {
      const own = STYLES.find(([tag]) => tag === one.tag)?.[1] ?? ""
      nameText(one, one.tag === "p" && place !== "" ? place : own || place)
    } else if (one.tag === "table") {
      const rows = one.blocks!.flatMap((part) => part.blocks!)
      for (const [row, { blocks }] of rows.entries())
        for (const [column, cell] of blocks!.entries()) nameText(cell, `Row ${row + 1}, column ${column + 1}`)
    } else
      for (const child of one.blocks ?? [])
        nameTexts(child, one.tag === "li" ? "List item" : one.tag === "blockquote" ? "Quote" : isList(one) ? place : "")
  }

  function render(): void {
    arrange(surface, (root.blocks ?? []).map(draw))
    const left = new Set<number>()
    const index = (one: Block) => {
      left.add(one.id)
      one.blocks?.forEach(index)
    }
    index(root)
    for (const id of elements.keys()) if (!left.has(id)) elements.delete(id)
    for (const id of forms.keys()) if (!left.has(id)) forms.delete(id)
    nameTexts(root, "")
    showOthers()
  }

  const styles = el(
    doc,
    "select",
    { "aria-label": "Style" },
    STYLES.map(([tag, name]) => el(doc, "option", { value: tag }, [name!])),
  ) as HTMLSelectElement
  styles.addEventListener("change", () => {
    const { value } = styles
    afterInput(() => {
      const text = selected()
      if (text && !isCell(text.one)) apply(retag(root, text.id, value))
    })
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
      return openInline(text.id, text.start, node)
    }
    const fields = imageFields({})
    openPanel(
      "Image",
      text,
      [fields.src.element, fields.alt.element, fields.title.element],
      atPlace(text, ({ id, start, end }) => {
        const src = fields.src.input.value.trim()
        if (!isImage(src)) return IMAGE_REFUSED
        const props = withProp({ src, alt: fields.alt.input.value }, "title", fields.title.input.value)
        apply(insertInline(root, id, start, end, [["img", props]]))
        return undefined
      }),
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
    tellCaret()
  }

  /** Where the caret is, for the others: in a text, or in the form of a block. */
  function tellCaret(): void {
    // A place in a text that is drawn as it was is none in the body as it is.
    if (!isNow(body.document, version)) return
    const active = doc.activeElement
    if (!element.contains(active)) return body.caret(undefined)
    const one = holderOfElement(active)
    if (!active || one?.of === undefined) return
    const text = one.text ?? []
    if (one.inline) body.caret({ id: one.of, offset: placeIn(text, caret?.id === one.id ? caret.end : 0) })
    else if (one.code !== undefined && active.matches("textarea"))
      body.caret({ id: one.of, offset: (active as HTMLTextAreaElement).selectionEnd })
    else body.caret({ form: one.of })
  }
  element.addEventListener("focusout", () =>
    setTimeout(() => {
      if (!element.contains(doc.activeElement)) body.caret(undefined)
    }),
  )

  const blockOf = (of: string) => {
    const find = (one: Block): Block | undefined => {
      if (one.of === of && one !== root) return one
      for (const child of one.blocks ?? []) {
        const inside = find(child)
        if (inside) return inside
      }
      return undefined
    }
    return find(root)
  }
  const others = peerCarets(doc, surface, drawn)
  function unlock(id: number): void {
    const lock = locks.get(id)
    lock?.unlock()
    lock?.sign.remove()
    locks.delete(id)
  }
  /** The form another member has the caret in is read-only; of two in one form the lower name of a tab has it. */
  const lockForms = () => {
    const held = new Map<number, string>()
    const active = doc.activeElement
    for (const { from, name, caret: at } of body.peers) {
      if (!at || !("form" in at)) continue
      const one = blockOf(at.form)
      if (!one || (one.tag !== "img" && !forms.has(one.id) && one.code === undefined)) continue
      const isHere = element.contains(active) && holderOfElement(active) === one
      if (!(isHere && body.tab < from)) held.set(one.id, name)
    }
    for (const [id, { holder }] of locks) if (held.get(id) !== holder || !elements.has(id)) unlock(id)
    for (const [id, name] of held) {
      if (locks.has(id)) continue
      const one = blockAt(id)!
      const own = elements.get(id)!.element
      const control =
        forms.get(id)?.control.element ?? (one.code === undefined ? own : own.querySelector<HTMLElement>(".cms-field")!)
      const what = one.code !== undefined ? "Language" : one.tag === "img" ? "Image" : componentName(one.tag)
      const sign = el(doc, "p", { class: "cms-held", id: `cms-block-${++editors}` }, [
        `${what}: ${name} is editing this`,
      ])
      if (control === own) own.prepend(sign)
      else control.before(sign)
      locks.set(id, { holder: name, sign, unlock: lockControl(control, sign.id) })
    }
  }
  function showOthers(): void {
    const own = caret && hostOf(caret.id) === doc.activeElement ? blockAt(caret.id)?.of : undefined
    others.draw(
      body.peers.flatMap(({ from, name, caret: at }) => {
        const one = at && !("form" in at) ? blockOf(at.id) : undefined
        if (!one || !at || "form" in at) return []
        const host = hostOf(one.id) ?? elements.get(one.id)?.element.querySelector<HTMLElement>("textarea")
        if (!host) return []
        return [{ from, name, host, at: shownAt(one.text ?? [], at.offset), isHere: one.of === own }]
      }),
    )
    lockForms()
  }

  /** Says which values typed here another member wrote over without having seen them. */
  const noticeOthers = () => {
    if (!mine.size) return
    const changes = body.document.since()
    const { site } = body.document
    for (const [key, { id, of, name, value, end }] of mine) {
      const one = blockAt(id)
      if (!one || one.of !== of) {
        mine.delete(key)
        continue
      }
      if (JSON.stringify(one.props[name]) === JSON.stringify(value)) continue
      mine.delete(key)
      const beside = writtenBeside(changes, { id: of, key: `p.${name}` }, site, end)
      if (!beside) continue
      const from = memberSite(beside.s)?.tab
      const who = body.peers.find((peer) => peer.from === from)?.name ?? "Another member"
      const line = el(doc, "p", { class: "cms-replaced", role: "status" }, [
        `${who} changed this at the same moment. You wrote: ${shownValue(value)} `,
      ])
      const take = button("Use mine", () => {
        line.remove()
        const now = blockAt(id)
        if (!now) return
        const { [name]: _, ...rest } = now.props
        apply({
          root: change(root, id, (each) => [
            { ...each, props: (value === undefined ? rest : { ...rest, [name]: value }) as MdProps },
          ]),
        })
      })
      line.append(take)
      elements.get(id)?.element.prepend(line)
    }
  }

  const isBreaking = ({ tag }: Block) => tag === "p"

  const type = (host: HTMLElement) => {
    const id = Number(host.dataset.text)
    const one = blockAt(id)
    if (!one?.inline) return
    const inline = withBreaks(readInline(host, drawn), one.inline)
    const at = selectionIn(host, drawn)?.end
    commit(
      { root: change(root, id, (each) => [{ ...each, inline }]) },
      `type:${id}`,
      at === undefined ? undefined : { id, at },
    )
    looks.set(host, lookOfText(spansOf(inline)))
    // The end of a composition may come once the text lost the focus.
    readCaret(true)
    redraw()
  }

  /** Draws the body anew, with the caret where it was in the text. */
  function redraw(): void {
    const { activeElement } = doc
    const place = caret
    const own = hostAt(activeElement)
    // The empty text of a body or a slot without blocks is none of them, and goes when another member writes the first.
    const emptied =
      own && elements.get(Number(own.dataset.text))?.block.of === undefined
        ? own.closest("[data-block]")!.parentElement!
        : undefined
    const host = place && hostOf(place.id)
    const isHere = host !== undefined && host === activeElement
    const before = host && looks.get(host)
    const first = host?.firstChild
    render()
    const taken = emptied && !own!.isConnected ? emptied.querySelector<HTMLElement>("[data-text]") : undefined
    if (taken) return focusOn({ id: Number(taken.dataset.text), at: 0 })
    if (host && !isHere && looks.get(host) !== before) redrawn = host
    const now = place && found(place)
    if (!now) {
      if (place && !blockAt(place.id)) caret = undefined
      return
    }
    const next = hostOf(now.id)
    const isMoved = now.id !== place.id || now.start !== place.start || now.end !== place.end
    if (
      isHere &&
      next &&
      (isMoved || next.firstChild !== first || next !== doc.activeElement || looks.get(next) !== before)
    )
      select(now)
    else caret = kept(now)
    current = isHere ? now.id : current
  }
  /** Draws what others did since something held it back. */
  const catchUp = () => {
    if (composing || sourceOpen || isNow(body.document, version)) return
    readForms()
    version = body.document.version
    look()
    redraw()
    noticeOthers()
    refresh()
  }

  surface.addEventListener("compositionstart", ({ target }) => {
    composing = hostAt(target) ?? (isOwn(target) && target.matches("textarea, input") ? target : undefined)
  })
  surface.addEventListener("compositionend", () => {
    const host = composing
    composing = undefined
    if (host?.isConnected) {
      if (host.dataset.text !== undefined) type(host)
      // Its own event may come after this one, when `catchUp` has written over the last word.
      else host.dispatchEvent(new view.Event("input", { bubbles: true }))
      refresh()
    }
    catchUp()
    const acts = waiting
    waiting = []
    for (const act of acts) act()
  })

  surface.addEventListener("beforeinput", (event) => {
    const host = hostAt(event.target)
    if (!host) return
    const kindOf = event.inputType
    // What an input method wrote so far is taken before anything else is done to its text.
    if (host === composing && !/Composition/.test(kindOf) && kindOf !== "insertText") type(host)
    const text = selected()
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
    if (host && host !== composing) type(host)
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
    openInline(Number(host.dataset.text), placeOf(host, atom, drawn), node)
    return true
  }

  surface.addEventListener("click", (event) => {
    if (hostAt(event.target) && (event.target as Element).closest("a")) event.preventDefault()
    openAtom(event.target)
  })
  surface.addEventListener("focusin", (event) => {
    redrawn = undefined
    if (!isOwn(event.target)) return tellCaret()
    const id = Number(event.target.closest<HTMLElement>("[data-block]")?.dataset.block)
    if (id) current = id
    readCaret()
    refresh()
  })
  for (const name of ["keyup", "mouseup", "focusout"])
    surface.addEventListener(name, (event) => {
      const host = hostAt(event.target)
      if (!host) return
      if (name !== "focusout" || host !== redrawn) readCaret(name === "focusout")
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
    const { id } = holderOf(sent, ["children", index])
    const one = root.blocks!.find((each) => each.id === id)
    if (!one?.inline || one.bare) return undefined
    placed = { id, version, key: `copy:${++copies}` }
    return { id, inline: one.inline }
  }
  /** Puts what was typed on the page into the text as it was there, so what others typed in it meanwhile stays. */
  const putText = (id: number, inline: MdNode[]) => {
    readForms()
    const own = blockAt(id)
    if (!own?.inline || own.of === undefined) return
    if (placed?.id !== id) placed = { id, version, key: `copy:${++copies}` }
    const before = withOwn(placed.version)
    const then =
      isNow(body.document, before) && isNow(body.document, version)
        ? root
        : treeOf(bodyView(body.document.fork("shown0", before)), declared, new Map(keys))
    const text = textsOf(then).find((one) => one.of === own.of)
    if (!text) return
    const next = withBreaks(isBreaking(own) ? inline : onOneLine(inline), text.inline!)
    const made = drawnWith(() => body.edit((draft) => editText(draft, own.of!, text.text!, next), before))
    placed.version = withOwn(before)
    record(made, caret, placed.key)
    redraw()
    refresh()
    if (isStep(made)) announce()
  }

  /** Makes the body, as it is drawn, `value`: only what differs is written, or the whole where that gives another one. */
  const become = (value: MdRoot | undefined, key: string) => {
    const wanted = (value ? openedNode(value, known) : ["root", {}]) as MdRoot
    const name = newName()
    edit((draft) => mergeInto(draft, bodyView(shownBody()), wanted, name), key)
    const now = bodyView(shownBody())
    if (isSameBody(storedNodes(now)[0] as MdRoot, wanted)) return
    edit((draft) => {
      for (const id of new Set(leavesOf(now).flatMap((one) => (one.isMissing ? [] : one.id)))) draft.remove(id)
      addBlocks(draft, bodyBlocks(wanted.slice(2) as MdNode[]), { after: undefined, within: "", name: newName() })
    }, key)
  }
  const copy = (renewed: () => void): DocumentCopy => {
    readForms()
    const own = { renewed }
    sourceOpen = own
    const key = `copy:${++copies}`
    return {
      value: bodyNow,
      write: (value) => become(value, key),
      isBehind: () => !isNow(body.document, version),
      end: () => {
        if (sourceOpen !== own) return
        sourceOpen = undefined
        version = body.document.version
        look()
        redraw()
        refresh()
      },
    }
  }

  /** Goes on with `next`, the document of `value`; with `isKept` what is typed here and not in it goes into it. */
  const attach = (next: EditedBody, value: MdRoot | undefined, isKept: boolean) => {
    const before = root
    const typed = isKept ? bodyNow() : undefined
    const place = caret
    body = next
    given = value
    keys = new Map()
    start()
    // Where nothing differs each block keeps its id, so the text the caret is in stays as it is.
    const ids = new Map([...keys].map(([key, id]) => [id, key]))
    const pair = (old: Block, one: Block) => {
      const key = ids.get(one.id)
      if (key !== undefined && isLike(old, one)) keys.set(key, old.id)
      for (const [index, child] of (one.blocks ?? []).entries()) if (old.blocks?.[index]) pair(old.blocks[index], child)
    }
    pair(before, root)
    look()
    read = undefined
    if (isKept) become(typed, `copy:${++copies}`)
    const one = place && blockAt(place.id)
    caret = one?.inline ? kept({ id: one.id, start: place!.start, end: place!.end }) : undefined
    redraw()
    refresh()
    sourceOpen?.renewed()
  }
  /** Begins again with the body as it is: no step made before can be undone in it. */
  function start(): void {
    version = body.document.version
    undone = []
    redone = []
    step = undefined
    composing = undefined
    waiting = []
    placed = undefined
    mine.clear()
    look()
  }

  let read: { root: Block; value: MdRoot | undefined } | undefined
  /** The body as it is drawn. */
  function bodyNow(): MdRoot | undefined {
    if (read?.root === root) return read.value
    const ast = storedNodes(bodyView(shownBody()))[0] as MdRoot
    const value =
      given && isSameBody(ast, given)
        ? given
        : ast.length > 2
          ? withNodesOf(ast, (given?.slice(2) ?? []) as MdNode[])
          : undefined
    read = { root, value }
    return value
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
      focus: (index) => focusOn({ id: holderOf(sent, ["children", index]).id, at: "end" }),
      replace: (document) => {
        readForms()
        given = document && (openedNode(document, known) as MdRoot)
        become(document, `copy:${++copies}`)
        read = undefined
        redraw()
        refresh()
        announce()
      },
      copy,
      attach,
      changed: (isNew) => {
        if (!isNew) return catchUp()
        start()
        redraw()
        refresh()
        sourceOpen?.renewed()
      },
      moved: () => {
        if (!composing) showOthers()
      },
    },
    value: () => {
      readForms()
      sent = root
      return bodyNow()
    },
  }
}
