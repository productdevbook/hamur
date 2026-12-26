import {
  EMPTY_TOKEN_FIELD_VALUE,
  REASONS,
  TOKEN_FIELD_CLIPBOARD_TYPE,
  closeTokenFieldHistory,
  createChangeEventDetails,
  createTokenFieldHistory,
  createTokenFieldToken,
  foldTokenFieldValue,
  getMentionInputTriggerError,
  getTokenFieldDeletion,
  getTokenFieldDeletionType,
  getTokenFieldFormValue,
  getTokenFieldHistoryAction,
  getTokenFieldInputAria,
  getTokenFieldInsertion,
  getTokenFieldLabels,
  getTokenFieldLength,
  getTokenFieldMovedToken,
  getTokenFieldQuery,
  getTokenFieldRun,
  getTokenFieldTriggerText,
  hasTokenFieldStructure,
  isComposingKeyEvent,
  isSameTokenFieldSegment,
  isSameTokenFieldValue,
  isTokenFieldToken,
  mapTokenFieldSelection,
  moveTokenFieldHistory,
  normalizeMentionInputTriggers,
  normalizeTokenFieldText,
  normalizeTokenFieldValue,
  parseTokenField,
  recordTokenFieldHistory,
  replaceTokenFieldRange,
  serializeTokenField,
  sliceTokenField,
  stringifyAsLabel,
  tokenizeTokenFieldText,
  warnControlledSwitch,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  MentionInputNormalizedTrigger,
  TokenFieldActions,
  TokenFieldChangeReason,
  TokenFieldEditKind,
  TokenFieldHistory,
  TokenFieldInsertEventDetails,
  TokenFieldLabels,
  TokenFieldQuery,
  TokenFieldRootState,
  TokenFieldSegment,
  TokenFieldSelection,
  TokenFieldSubmitEventDetails,
  TokenFieldToken,
  TokenFieldTokenInit,
  TokenFieldTriggerProp,
  TokenFieldValue,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { autocompleteKind, autocompleteTags } from './autocomplete'
import { comboboxApi, comboboxSlots, comboboxState, comboboxUses } from './combobox-primitive'
import type { ComboboxKind, ComboboxView } from './combobox-primitive'
import { FormReset } from './form-reset'
import { LiveStatus } from './live-status'
import { mentionInputTree } from './mention-input'
import type { ComboboxRuntime } from './popups/comboboxRuntime'
import type { TextControlAnchor } from './popups/textControlAnchor'
import { Timeout } from './popups/timeout'
import { isScrollableX, isScrollableY } from './scrollable'
import {
  SuggestionController,
  createSuggestionStore,
  followSuggestionPopup,
  getSuggestionKindAria,
  suggestionKeyGate,
  suggestionSharedOptions,
} from './text-suggestions'
import type { SuggestionEdit, SuggestionParams } from './text-suggestions'

/** The class and the `data-*` attributes an app gives a token's element. */
export interface TokenFieldTokenProps {
  className?: string | undefined
  class?: string | undefined
  [attribute: `data-${string}`]: string | number | boolean | undefined
}

type GetTokenProps = (token: TokenFieldToken) => TokenFieldTokenProps | undefined

// A zero-width space where the caret needs text to stand in: before a token that starts the field or
// a line, between two tokens, and on a last line that is empty.
const GUARD = '\u200b'

type Piece =
  | { type: 'text'; text: string }
  | { type: 'guard' }
  | { type: 'token'; token: TokenFieldToken }

/** The nodes the Input holds for a value. */
function getPieces(value: TokenFieldValue): Piece[] {
  const pieces: Piece[] = []
  let guard = value.some(isTokenFieldToken)
  for (const segment of value) {
    if (segment.type === 'token') {
      if (guard) pieces.push({ type: 'guard' })
      pieces.push({ type: 'token', token: segment })
      guard = true
    } else {
      pieces.push(segment)
      guard = segment.text.endsWith('\n')
    }
  }
  if (guard) pieces.push({ type: 'guard' })
  return pieces
}

const DATA_ATTRIBUTE = /^data-[\w.-]+$/

function getTokenAttributes(token: TokenFieldToken, getTokenProps: GetTokenProps | undefined) {
  const { className, class: classes, ...given } = getTokenProps?.(token) ?? {}
  const attributes: Record<string, string> = {}
  for (const [name, value] of Object.entries(given)) {
    if (DATA_ATTRIBUTE.test(name) && value !== undefined) attributes[name] = String(value)
  }
  const joined = [className, classes].filter(Boolean).join(' ')
  if (joined) attributes.class = joined
  if (token.kind !== undefined) attributes['data-kind'] = token.kind
  return { ...attributes, 'data-token': '', contenteditable: 'false' }
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHTML = (text: string) => text.replace(/[&<>"]/g, (char) => ENTITIES[char])
const TOKEN_STYLE = 'user-select:all;-webkit-user-select:all'

/**
 * The content of the Input as HTML, every text escaped: what a renderer emits once, on the server or
 * in its first render, and never patches. The controller takes the nodes over when the Input binds.
 */
export function getTokenFieldHTML(value: TokenFieldValue, getTokenProps?: GetTokenProps) {
  return getPieces(normalizeTokenFieldValue(value))
    .map((piece) => {
      if (piece.type === 'guard') return GUARD
      if (piece.type === 'text') return escapeHTML(piece.text)
      const attributes = Object.entries({
        ...getTokenAttributes(piece.token, getTokenProps),
        style: TOKEN_STYLE,
      })
      const markup = attributes.map(([name, text]) => ` ${escapeHTML(name)}="${escapeHTML(text)}"`)
      return `<span${markup.join('')}>${escapeHTML(piece.token.text)}</span>`
    })
    .join('')
}

interface TextNodePlace {
  node: Text
  start: number
  /** The position in the value of each offset of the node. */
  positions: number[]
}
interface TokenNodePlace {
  node: HTMLElement
  start: number
}
interface Layout {
  value: TokenFieldValue
  length: number
  places: (TextNodePlace | TokenNodePlace)[]
}

const hasText = (node: Node, text: string) =>
  node.textContent === text && node.childNodes.length === (text ? 1 : 0)

const isTextPlace = (place: TextNodePlace | TokenNodePlace): place is TextNodePlace =>
  'positions' in place

/** The Input's DOM as a value and back: it reads what the browser wrote and writes what the value says. */
class TokenFieldContent {
  private readonly guards = new WeakSet<Node>()
  private readonly tokens = new WeakMap<Node, TokenFieldToken>()
  private readonly applied = new WeakMap<Element, string[]>()

  constructor(
    readonly host: HTMLElement,
    private readonly getTokenProps: () => GetTokenProps | undefined,
  ) {}

  read(): Layout {
    const places: Layout['places'] = []
    const segments: TokenFieldSegment[] = []
    let position = 0
    let run: Text[] = []
    const endRun = () => {
      const kept = run.map((node) => {
        const flags = Array.from({ length: node.data.length }, () => true)
        const guard = this.guards.has(node) ? node.data.indexOf(GUARD) : -1
        if (guard >= 0) flags[guard] = false
        return flags
      })
      // A guard the browser moved into its own text node is at an end of the run.
      const offsets = run.flatMap((node, index) =>
        kept[index].map((_, offset) => [index, offset] as const),
      )
      for (const ordered of [offsets, [...offsets].reverse()]) {
        for (const [index, offset] of ordered) {
          if (run[index].data[offset] !== GUARD) break
          kept[index][offset] = false
        }
      }
      run.forEach((node, index) => {
        const start = position
        const positions = [position]
        let text = ''
        kept[index].forEach((keep, offset) => {
          if (keep) {
            text += node.data[offset]
            position += 1
          }
          positions.push(position)
        })
        places.push({ node, start, positions })
        segments.push({ type: 'text', text })
      })
      run = []
    }
    const walk = (parent: Node) => {
      for (const child of Array.from(parent.childNodes)) {
        const token = this.tokens.get(child)
        if (token) {
          endRun()
          places.push({ node: child as HTMLElement, start: position })
          segments.push(token)
          position += 1
        } else if (child.nodeType === 3) {
          run.push(child as Text)
        } else {
          walk(child)
        }
      }
    }
    walk(this.host)
    endRun()
    return { value: normalizeTokenFieldValue(segments), length: position, places }
  }

  /** The position of a DOM point, or `null` outside the Input. */
  toPosition(layout: Layout, node: Node | null, offset: number, end = false): number | null {
    if (!node || !this.host.contains(node)) return null
    for (const place of layout.places) {
      if (isTextPlace(place)) {
        if (place.node === node) return place.positions[Math.min(offset, place.node.data.length)]
      } else if (place.node.contains(node)) {
        return place.start + (end && offset > 0 ? 1 : 0)
      }
    }
    const next = node.childNodes[offset]
    const following = layout.places.find((place) =>
      next
        ? next.contains(place.node) ||
          Boolean(next.compareDocumentPosition(place.node) & Node.DOCUMENT_POSITION_FOLLOWING)
        : !node.contains(place.node) &&
          Boolean(node.compareDocumentPosition(place.node) & Node.DOCUMENT_POSITION_FOLLOWING),
    )
    return following ? following.start : layout.length
  }

  /** The DOM point of a position: in the last text that reaches it, past a guard. */
  toPoint(layout: Layout, position: number): [node: Node, offset: number] {
    const text = layout.places
      .filter(isTextPlace)
      .filter((place) => place.start <= position && place.positions.at(-1)! >= position)
      .at(-1)
    if (text) {
      const { positions } = text
      const offset =
        position === text.start ? positions.lastIndexOf(position) : positions.indexOf(position)
      const typed = positions.at(-1)! > text.start
      return [text.node, position === text.start && typed ? this.skipGuard(text) : offset]
    }
    const place = layout.places.find((each) => each.start >= position)
    const children = Array.from(this.host.childNodes)
    return [this.host, place ? children.indexOf(place.node as ChildNode) : children.length]
  }

  private skipGuard({ node, positions }: TextNodePlace) {
    return node.data[0] === GUARD && positions[1] === positions[0] ? 1 : 0
  }

  /** Whether a point stands in a guard with nothing typed into it. */
  isGuard(node: Node | null) {
    return node !== null && this.guards.has(node) && (node as Text).data === GUARD
  }

  /** The nodes of the field: a renderer's comments (Svelte's hydration markers) stay as they are. */
  private children() {
    return Array.from(this.host.childNodes).filter(({ nodeType }) => nodeType !== 8)
  }

  /** Whether the nodes are the ones the value gives; an empty field may hold the browser's `<br>`. */
  isClean(value: TokenFieldValue) {
    const pieces = getPieces(value)
    const children = this.children()
    if (pieces.length === 0) {
      return children.length === 0 || (children.length === 1 && children[0].nodeName === 'BR')
    }
    return (
      pieces.length === children.length &&
      pieces.every((piece, index) => this.matches(piece, children[index]))
    )
  }

  private matches(piece: Piece, node: Node) {
    if (piece.type === 'guard') return this.isGuard(node)
    if (piece.type === 'text') {
      return node.nodeType === 3 && !this.guards.has(node) && (node as Text).data === piece.text
    }
    const token = this.tokens.get(node)
    return (
      token !== undefined &&
      isSameTokenFieldSegment(token, piece.token) &&
      hasText(node, piece.token.text)
    )
  }

  /** Takes over the nodes a renderer emitted (`getTokenFieldHTML`), then writes what differs. */
  adopt(value: TokenFieldValue) {
    const elements: HTMLElement[] = []
    for (const child of this.children()) {
      if (child.nodeType === 1) elements.push(child as HTMLElement)
      else if ((child as Text).data === GUARD) this.guards.add(child)
    }
    const tokens = value.filter(isTokenFieldToken)
    if (tokens.length === elements.length) {
      tokens.forEach((token, index) => {
        const element = elements[index]
        if (!element.hasAttribute('data-token') || element.textContent !== token.text) return
        this.tokens.set(element, token)
        this.applyProps(element, token)
      })
    }
    this.write(value)
  }

  /** Changes only the nodes between the ones that stay. */
  write(value: TokenFieldValue) {
    if (this.isClean(value)) return
    const pieces = getPieces(value)
    const children = this.children()
    let start = 0
    while (
      start < pieces.length &&
      start < children.length &&
      this.matches(pieces[start], children[start])
    ) {
      start += 1
    }
    let end = 0
    while (
      end < pieces.length - start &&
      end < children.length - start &&
      this.matches(pieces.at(-1 - end)!, children.at(-1 - end)!)
    ) {
      end += 1
    }
    const changed = pieces.slice(start, pieces.length - end)
    const old = children.slice(start, children.length - end)
    const [piece] = changed
    const [node] = old
    if (changed.length === 1 && piece.type === 'text' && node?.nodeType === 3) {
      this.guards.delete(node)
      writeText(node as Text, piece.text)
      for (const rest of old.slice(1)) rest.remove()
      return
    }
    for (const rest of old) rest.remove()
    const before = children[children.length - end] ?? null
    for (const each of changed) this.host.insertBefore(this.create(each), before)
  }

  private create(piece: Piece): Node {
    const doc = ownerDocument(this.host)
    if (piece.type === 'text') return doc.createTextNode(piece.text)
    if (piece.type === 'guard') {
      const guard = doc.createTextNode(GUARD)
      this.guards.add(guard)
      return guard
    }
    const element = doc.createElement('span')
    element.textContent = piece.token.text
    this.tokens.set(element, piece.token)
    this.applyProps(element, piece.token)
    return element
  }

  private applyProps(element: HTMLElement, token: TokenFieldToken) {
    const attributes: Record<string, string> = getTokenAttributes(token, this.getTokenProps())
    for (const name of this.applied.get(element) ?? []) {
      if (!(name in attributes)) element.removeAttribute(name)
    }
    for (const [name, value] of Object.entries(attributes)) {
      if (element.getAttribute(name) !== value) element.setAttribute(name, value)
    }
    this.applied.set(element, Object.keys(attributes))
    element.style.setProperty('-webkit-user-select', 'all')
    element.style.setProperty('user-select', 'all')
  }

  private each(visit: (element: HTMLElement, token: TokenFieldToken, start: number) => void) {
    for (const { node, start } of this.read().places) {
      const token = this.tokens.get(node)
      if (token) visit(node as HTMLElement, token, start)
    }
  }

  refreshTokens() {
    this.each((element, token) => this.applyProps(element, token))
  }

  /** Marks the tokens inside a selection. */
  select(start: number, end: number) {
    this.each((element, _, position) => {
      element.toggleAttribute('data-selected', position >= start && position < end)
    })
  }
}

function writeText(node: Text, next: string) {
  const { data } = node
  const shorter = Math.min(data.length, next.length)
  let before = 0
  while (before < shorter && data[before] === next[before]) before += 1
  let after = 0
  while (after < shorter - before && data.at(-1 - after) === next.at(-1 - after)) after += 1
  node.replaceData(before, data.length - before - after, next.slice(before, next.length - after))
}

export interface TokenFieldControllerParams extends SuggestionParams {
  /** The value the app or the component's own state holds. */
  value: TokenFieldValue
  defaultValue: TokenFieldValue
  /** `null`: the run of text at the caret is the query. */
  triggers: readonly MentionInputNormalizedTrigger[] | null
  invalidTriggers: readonly string[]
  multiline: boolean
  suggestions: boolean
  insertSuffix: string
  locale: Intl.LocalesArgument
  labels: TokenFieldLabels
  getToken: (item: any, trigger: string) => TokenFieldTokenInit | string
  tokenize: ((text: string) => TokenFieldValue | null | undefined) | undefined
  getTokenProps: GetTokenProps | undefined
  /** The value changed: the app's `onValueChange` and the uncontrolled state. */
  setValue: (
    value: TokenFieldValue,
    eventDetails: ChangeEventDetails<TokenFieldChangeReason>,
  ) => void
  setFocused: (focused: boolean) => void
  setComposing: (composing: boolean) => void
  /** The `contenteditable` value the engine takes, once the Input is bound. */
  setEditable: (mode: string | null) => void
  onSubmit:
    | ((value: TokenFieldValue, eventDetails: TokenFieldSubmitEventDetails) => void)
    | undefined
  onItemInsert: ((item: any, eventDetails: TokenFieldInsertEventDetails) => void) | undefined
}

interface Edit {
  value: TokenFieldValue
  selection: TokenFieldSelection
  /** `null`: a step of the history itself, which `history` is. */
  kind: TokenFieldEditKind | null
  /** What the edit is added to, when not the history as it is. */
  history?: TokenFieldHistory | undefined
  reason: TokenFieldChangeReason
  event?: Event | undefined
  suggestions?: SuggestionEdit | undefined
}

const NO_INPUT_MESSAGE =
  'Base UI: TokenField.Root has no TokenField.Input. The tokens have no field to be typed into. ' +
  'Render one TokenField.Input inside TokenField.Root.'
const TWO_INPUTS_MESSAGE =
  'Base UI: TokenField.Root has more than one TokenField.Input. Only the first is edited, so the ' +
  'others stay empty. Render one TokenField.Input per TokenField.Root.'
const NO_NAME_MESSAGE =
  'Base UI: TokenField.Input has no accessible name. A screen reader announces the field without ' +
  'saying what it is for. Label it with Field.Label, aria-label or aria-labelledby.'

// The app's answer to a change renders before the field takes back what it did not accept.
const CONTROLLED_DELAY = 20

// Part of a composition: the browser edits, and the component reads what it wrote.
const COMPOSITION_INPUTS = new Set([
  'insertCompositionText',
  'insertFromComposition',
  'deleteCompositionText',
  'deleteByComposition',
])

const caretAt = (position: number): TokenFieldSelection => ({ anchor: position, focus: position })
const startOf = (selection: TokenFieldSelection) => Math.min(selection.anchor, selection.focus)
const endOf = (selection: TokenFieldSelection) => Math.max(selection.anchor, selection.focus)
const isCaret = (selection: TokenFieldSelection) => selection.anchor === selection.focus
const isSameSelection = (a: TokenFieldSelection | null, b: TokenFieldSelection | null) =>
  a === b || (a !== null && b !== null && a.anchor === b.anchor && a.focus === b.focus)

/** `plaintext-only` where the engine has it: it refuses rich content and formatting by itself. */
function getEditableMode(element: HTMLElement) {
  const probe = ownerDocument(element).createElement('div')
  probe.setAttribute('contenteditable', 'plaintext-only')
  return probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'
}

/**
 * The Token Field: the value, the caret and the history of an editing host whose children it owns.
 * The browser types and deletes plain text and the controller reads it back; an edit that touches a
 * token or a line break, a paste, a drop, a cut and the history are its own. During a composition it
 * writes nothing.
 */
export class TokenFieldController {
  readonly suggestions: SuggestionController<TokenFieldControllerParams>
  readonly tokenStatus = new LiveStatus()

  private content: TokenFieldContent | null = null
  private inputCount = 0
  private abort: AbortController | null = null
  private checked = false
  private formInput: HTMLTextAreaElement | HTMLInputElement | null = null

  private value: TokenFieldValue
  private selection: TokenFieldSelection
  private history: TokenFieldHistory
  /** The value of the last render, and the history before and after each change it has yet to answer. */
  private given: TokenFieldValue
  private pending: TokenFieldHistory[] = []
  private committing = false
  private composing = false
  /** What a composition wrote and the app canceled, and the caret before it. */
  private refused: { value: TokenFieldValue; selection: TokenFieldSelection } | null = null
  /** Whether a key or a press moved the caret since the focus: only then is a token said. */
  private navigating = false
  private shiftKey = false
  private dragging: TokenFieldSelection | null = null
  private caretBefore: TokenFieldSelection | null = null
  private lastTokenProps: GetTokenProps | undefined
  private readonly revertTimeout = new Timeout()
  private readonly submitTimeout = new Timeout()
  private readonly nameTimeout = new Timeout()
  private readonly formReset = new FormReset((event) => this.handleReset(event))

  constructor(private readonly getParams: () => TokenFieldControllerParams) {
    this.value = normalizeTokenFieldValue(getParams().value)
    this.given = this.value
    this.selection = caretAt(getTokenFieldLength(this.value))
    this.history = createTokenFieldHistory({ value: this.value, selection: this.selection })
    this.suggestions = new SuggestionController(getParams, {
      element: () => this.content?.host ?? null,
      query: () =>
        this.getParams().suggestions
          ? getTokenFieldQuery({
              value: this.value,
              selection: this.selection,
              triggers: this.getParams().triggers,
            })
          : null,
      editable: () => this.isEnabled() && this.getParams().suggestions,
    })
  }

  readonly actions: Omit<TokenFieldActions, 'unmount'> = {
    insertToken: (token) => this.insert([createTokenFieldToken(token)]),
    insertText: (text) => this.insert([{ type: 'text', text }]),
    insertTrigger: (trigger) => this.insertTrigger(trigger),
    clear: () => {
      if (!this.canEdit() || this.value.length === 0) return
      this.replace(0, getTokenFieldLength(this.value), [], REASONS.imperativeAction)
    },
    undo: () => this.canEdit() && this.moveHistory('undo', REASONS.imperativeAction),
    redo: () => this.canEdit() && this.moveHistory('redo', REASONS.imperativeAction),
    close: () => this.suggestions.setOpen(false, REASONS.imperativeAction),
  }

  /** Registers an Input and takes its children over; the first one is edited. Returns its cleanup. */
  registerInput(element: HTMLElement) {
    this.inputCount += 1
    if (this.content) {
      return () => {
        this.inputCount -= 1
      }
    }
    const content = new TokenFieldContent(element, () => this.getParams().getTokenProps)
    this.content = content
    this.lastTokenProps = this.getParams().getTokenProps
    content.adopt(this.value)
    this.getParams().setEditable(getEditableMode(element))
    const abort = new AbortController()
    this.abort = abort
    const { signal } = abort
    element.addEventListener('beforeinput', (event) => this.handleBeforeInput(event), { signal })
    ownerDocument(element).addEventListener(
      'selectionchange',
      (event) => this.handleSelectionChange(event),
      { signal },
    )
    return () => {
      this.inputCount -= 1
      if (this.content !== content) return
      abort.abort()
      this.abort = null
      this.content = null
      this.dragging = null
      this.caretBefore = null
      this.revertTimeout.clear()
      this.submitTimeout.clear()
      if (!this.composing) return
      this.endComposition()
      this.suggestions.handleCompositionEnd()
    }
  }

  /** The hidden control of the form, whose `form` the field submits and resets with. */
  setFormInput(element: HTMLTextAreaElement | HTMLInputElement | null) {
    this.formInput = element
    this.formReset.sync(element)
  }

  dispose() {
    this.suggestions.dispose()
    this.abort?.abort()
    this.abort = null
    this.formReset.dispose()
    this.revertTimeout.clear()
    this.submitTimeout.clear()
    this.nameTimeout.clear()
  }

  /** The dev checks, once per Root after it mounted. */
  check() {
    if (this.checked || process.env.NODE_ENV === 'production') return
    this.checked = true
    if (this.inputCount === 0) console.error(NO_INPUT_MESSAGE)
    else if (this.inputCount > 1) console.error(TWO_INPUTS_MESSAGE)
    for (const char of this.getParams().invalidTriggers) {
      console.error(getMentionInputTriggerError(char, 'TokenField'))
    }
    // A Field.Label names the Input a render later.
    this.nameTimeout.start(0, () => {
      const host = this.content?.host
      if (
        host &&
        !['aria-label', 'aria-labelledby', 'title'].some((name) => host.hasAttribute(name))
      ) {
        console.warn(NO_NAME_MESSAGE)
      }
    })
  }

  getSelection() {
    return this.selection
  }

  isItemDisabled(index: number) {
    return this.suggestions.isItemDisabled(index)
  }

  private canEdit() {
    const { disabled, readOnly } = this.getParams()
    return this.isEnabled() && !disabled && !readOnly
  }

  /** Whether there is an Input, not `disabled` by its own prop. */
  private isEnabled() {
    return this.content !== null && this.content.host.getAttribute('aria-disabled') !== 'true'
  }

  private isFocused() {
    const host = this.content?.host
    return host !== undefined && activeElement(ownerDocument(host)) === host
  }

  // -------------------------------------------------------------------------------------------
  // The selection
  // -------------------------------------------------------------------------------------------

  private getDOMSelection() {
    const { host } = this.content!
    const selection = ownerDocument(host).getSelection()
    const root = host.getRootNode() as ShadowRoot & { getSelection?: () => Selection | null }
    if (!selection || root.nodeType !== 11) return selection
    const own = root.getSelection?.()
    if (own) return own
    const range = (
      selection as unknown as {
        getComposedRanges?: (options: object) => StaticRange[]
        direction?: string
      }
    ).getComposedRanges?.({ shadowRoots: [root] })[0]
    if (!range) return selection
    const start = { anchorNode: range.startContainer, anchorOffset: range.startOffset }
    const end = { focusNode: range.endContainer, focusOffset: range.endOffset }
    return (selection as unknown as { direction?: string }).direction === 'backward'
      ? {
          anchorNode: range.endContainer,
          anchorOffset: range.endOffset,
          focusNode: range.startContainer,
          focusOffset: range.startOffset,
        }
      : { ...start, ...end }
  }

  private readSelection(layout = this.content!.read()): TokenFieldSelection | null {
    const content = this.content!
    const dom = this.getDOMSelection()
    if (!dom?.anchorNode || !dom.focusNode) return null
    const at = (node: Node, offset: number, end: boolean) =>
      content.toPosition(layout, node, offset, end)
    const collapsed = dom.anchorNode === dom.focusNode && dom.anchorOffset === dom.focusOffset
    const order = dom.anchorNode.compareDocumentPosition(dom.focusNode)
    const backward =
      dom.anchorNode === dom.focusNode
        ? dom.focusOffset < dom.anchorOffset
        : Boolean(order & Node.DOCUMENT_POSITION_PRECEDING)
    const anchor = at(dom.anchorNode, dom.anchorOffset, collapsed || backward)
    const focus = at(dom.focusNode, dom.focusOffset, collapsed || !backward)
    return anchor === null || focus === null ? null : { anchor, focus }
  }

  private writeSelection(selection: TokenFieldSelection) {
    const content = this.content!
    const dom = ownerDocument(content.host).getSelection()
    if (!dom) return
    const layout = content.read()
    const anchor = content.toPoint(layout, selection.anchor)
    const focus = isCaret(selection) ? anchor : content.toPoint(layout, selection.focus)
    const current = this.getDOMSelection()
    if (
      current?.anchorNode === anchor[0] &&
      current.anchorOffset === anchor[1] &&
      current.focusNode === focus[0] &&
      current.focusOffset === focus[1]
    ) {
      return
    }
    dom.setBaseAndExtent(...anchor, ...focus)
  }

  private syncSelection() {
    const next = this.readSelection()
    if (next) this.selection = next
    return this.selection
  }

  handleSelectionChange(event: Event) {
    const { content } = this
    if (!content || this.committing || !this.isFocused()) return
    const layout = content.read()
    const next = this.readSelection(layout)
    if (!next) return
    const previous = this.selection
    this.selection = next
    if (this.composing) return
    const dom = this.getDOMSelection()
    // A caret between two nodes has no text to compose in or to step from.
    if (isCaret(next) && dom?.focusNode?.nodeType !== 3 && layout.places.length > 0) {
      this.writeSelection(next)
    }
    content.select(startOf(next), endOf(next))
    if (!isSameSelection(previous, next)) {
      this.history = closeTokenFieldHistory(this.history)
      const token = this.navigating ? getTokenFieldMovedToken(this.value, previous, next) : null
      if (token) this.tokenStatus.announce(this.getParams().labels.token(token.text))
    }
    this.suggestions.handleSelectionChange(event)
  }

  /** The rectangle of the character at a position, for the popup; the Input's own without one. */
  createAnchor(position: number): TextControlAnchor {
    const { host } = this.content!
    return {
      contextElement: host,
      getBoundingClientRect: () => {
        const box = host.getBoundingClientRect()
        const rect = this.content && this.getRect(position)
        if (!rect) return box
        const Rect = (ownerWindow(host) as unknown as typeof globalThis).DOMRect
        const top = Math.max(box.top, Math.min(rect.top, box.bottom - rect.height))
        return new Rect(rect.left, top, rect.width, rect.height)
      },
    }
  }

  private getRect(position: number, collapsed = false): DOMRect | null {
    const content = this.content!
    const layout = content.read()
    const [node, offset] = content.toPoint(layout, position)
    const range = ownerDocument(content.host).createRange()
    if (typeof range.getClientRects !== 'function') return null
    range.setStart(node, offset)
    const size = node.nodeType === 3 ? (node as Text).data.length : 0
    if (!collapsed && offset < size) range.setEnd(node, offset + 1)
    let rect = Array.from(range.getClientRects()).at(collapsed ? -1 : 0)
    if (!rect?.height && offset > 0 && node.nodeType === 3) {
      range.setStart(node, offset - 1)
      range.setEnd(node, offset)
      const last = Array.from(range.getClientRects()).at(-1)
      const Rect = (ownerWindow(content.host) as unknown as typeof globalThis).DOMRect
      rect = last && new Rect(last.right, last.top, 0, last.height)
    }
    return rect?.height ? rect : null
  }

  // A cancelled edit takes the browser's scroll to the caret with it.
  private scrollToCaret() {
    const host = this.content?.host
    let rect = host && this.getRect(this.selection.focus, true)
    if (!host || !rect) return
    for (let element: HTMLElement | null = host; element; element = element.parentElement) {
      const vertical = isScrollableY(element)
      const horizontal = isScrollableX(element)
      if (!vertical && !horizontal) continue
      const box = element.getBoundingClientRect()
      const top = box.top + element.clientTop
      const left = box.left + element.clientLeft
      const y = vertical ? getOverflow(rect.top, rect.bottom, top, top + element.clientHeight) : 0
      const x = horizontal
        ? getOverflow(rect.left, rect.right, left, left + element.clientWidth)
        : 0
      if (y || x) {
        element.scrollTop += y
        element.scrollLeft += x
        rect = this.getRect(this.selection.focus, true) ?? rect
      }
    }
    const win = ownerWindow(host)
    const y = getOverflow(rect.top, rect.bottom, 0, win.innerHeight)
    if (y) win.scrollBy({ top: y, behavior: 'instant' })
  }

  // -------------------------------------------------------------------------------------------
  // The value
  // -------------------------------------------------------------------------------------------

  /** Reports an edit, then keeps it: a canceled one leaves the content as it was before it. */
  private commit(edit: Edit) {
    const { content } = this
    if (!content) return false
    const previous = this.value
    const before = this.refused?.selection ?? this.caretBefore ?? this.selection
    const base = edit.history ?? this.history
    const history =
      edit.kind === null
        ? base
        : recordTokenFieldHistory(base, {
            kind: edit.kind,
            before: edit.history ? base.present.selection : before,
            after: { value: edit.value, selection: edit.selection },
            time: edit.event?.timeStamp ?? performance.now(),
          })
    this.caretBefore = null
    if (!isSameTokenFieldValue(previous, edit.value)) {
      const details = createChangeEventDetails(edit.reason, edit.event)
      this.committing = true
      this.value = edit.value
      this.selection = edit.selection
      try {
        this.getParams().setValue(edit.value, details)
      } finally {
        this.committing = false
      }
      if (details.isCanceled) {
        this.value = previous
        this.selection = before
        if (this.composing) this.refused = { value: edit.value, selection: before }
        this.paint()
        return false
      }
      if (this.pending.length === 0) this.pending.push(this.history)
      this.pending.push(history)
      this.revertTimeout.clear()
    }
    this.refused = null
    this.history = history
    this.selection = edit.selection
    this.paint()
    this.suggestions.handleTextChange(edit.event, edit.suggestions ?? null)
    this.sync()
    return true
  }

  /** Writes the value and the caret into the Input, unless a composition is running. */
  private paint() {
    const { content } = this
    if (!content || this.composing) return
    const clean = content.isClean(this.value)
    if (!clean) content.write(this.value)
    if (this.isFocused() && (!clean || !isSameSelection(this.readSelection(), this.selection))) {
      this.writeSelection(this.selection)
    }
    content.select(startOf(this.selection), endOf(this.selection))
  }

  /**
   * After a render: the value the app gave, the tokens' props, and a popup `disabled` closes.
   * `late`: the app had its time to answer the last change.
   */
  sync(late = false) {
    // Vue binds the control before it puts it into the form.
    this.formReset.sync(this.formInput)
    const params = this.getParams()
    if (this.lastTokenProps !== params.getTokenProps && !this.composing) {
      this.lastTokenProps = params.getTokenProps
      this.content?.refreshTokens()
    }
    this.suggestions.sync()
    if (this.committing || this.composing) return
    const given = normalizeTokenFieldValue(params.value)
    const unchanged = isSameTokenFieldValue(given, this.given)
    this.given = given
    if (isSameTokenFieldValue(given, this.value)) {
      this.settlePending()
      return
    }
    // The app still holds a value from before the last change: it may be about to render the new one.
    const [known] = this.pending.filter(({ present }) =>
      isSameTokenFieldValue(given, present.value),
    )
    if (!late && this.pending.length > 0 && (unchanged || known)) {
      if (!this.revertTimeout.isStarted()) {
        this.revertTimeout.start(CONTROLLED_DELAY, () => this.sync(true))
      }
      return
    }
    this.settlePending()
    this.selection = mapTokenFieldSelection(this.value, given, this.selection)
    this.value = given
    this.history = known
      ? closeTokenFieldHistory(known)
      : createTokenFieldHistory({ value: given, selection: this.selection })
    this.paint()
  }

  private settlePending() {
    this.pending = []
    this.revertTimeout.clear()
  }

  private replace(
    start: number,
    end: number,
    insert: TokenFieldValue,
    reason: TokenFieldChangeReason,
    event?: Event,
    suggestions?: SuggestionEdit,
    kind: TokenFieldEditKind = 'step',
  ) {
    const next = replaceTokenFieldRange(this.value, start, end, insert)
    const done = this.commit({
      value: next.value,
      selection: caretAt(next.caret),
      kind,
      reason,
      event,
      suggestions,
    })
    if (done) this.scrollToCaret()
    return done
  }

  private insert(segments: TokenFieldValue, edit?: SuggestionEdit) {
    if (!this.canEdit()) return
    this.focus()
    const insert = foldTokenFieldValue(
      normalizeTokenFieldValue(segments),
      this.getParams().multiline,
    )
    this.replace(
      startOf(this.selection),
      endOf(this.selection),
      insert,
      REASONS.imperativeAction,
      undefined,
      edit ?? { reason: REASONS.imperativeAction, open: false },
    )
  }

  /** Focuses the Input with the caret where it was, at the end before the first focus. */
  focus() {
    if (this.isFocused()) return
    const { selection } = this
    this.content?.host.focus()
    this.selection = selection
    this.writeSelection(selection)
  }

  private insertTrigger(trigger?: string) {
    const { triggers } = this.getParams()
    const char = trigger ?? triggers?.[0]?.char
    if (!this.canEdit() || !triggers || char === undefined) return
    this.focus()
    const text = getTokenFieldTriggerText({
      value: this.value,
      position: startOf(this.selection),
      trigger: char,
      triggers,
    })
    this.insert([{ type: 'text', text }], { reason: REASONS.imperativeAction, open: true })
  }

  /** Replaces the query with the item's token, or its text. */
  insertItem(item: any, event?: Event) {
    const query = this.suggestions.getQuery()
    if (!this.canEdit() || !query) return
    const params = this.getParams()
    const given = params.getToken(item, query.trigger)
    const segments = foldTokenFieldValue(
      getTokenFieldInsertion({
        value: this.value,
        end: query.end,
        item: given,
        suffix: params.insertSuffix,
      }),
      params.multiline,
    )
    const details = createChangeEventDetails(REASONS.itemPress, event, undefined, {
      trigger: query.trigger,
      start: query.start,
      end: query.end,
      segments,
    }) as unknown as TokenFieldInsertEventDetails
    params.onItemInsert?.(item, details)
    if (details.isCanceled) {
      this.suggestions.dismissInsertion(query, event)
      return
    }
    this.endComposition()
    this.suggestions.endQuery(query)
    const done = this.replace(query.start, query.end, segments, REASONS.itemPress, event, {
      reason: REASONS.itemPress,
      open: false,
    })
    if (done) {
      this.suggestions.announceInsertion(typeof given === 'string' ? given : given.text)
    }
  }

  private moveHistory(direction: 'undo' | 'redo', reason: SuggestionEdit['reason'], event?: Event) {
    const history = moveTokenFieldHistory(this.history, direction)
    if (!history) return
    const suggestions = { reason, open: false }
    if (this.commit({ ...history.present, kind: null, history, reason, event, suggestions })) {
      this.scrollToCaret()
    }
  }

  private handleReset(event: Event) {
    const params = this.getParams()
    const value = normalizeTokenFieldValue(params.defaultValue)
    const details = createChangeEventDetails(REASONS.none, event)
    this.endComposition()
    if (!isSameTokenFieldValue(value, this.value)) params.setValue(value, details)
    if (!details.isCanceled) {
      this.settlePending()
      this.sync()
      if (isSameTokenFieldValue(value, this.value)) {
        this.history = createTokenFieldHistory({ value: this.value, selection: this.selection })
      }
    }
    this.paint()
    this.suggestions.reset(event)
  }

  // -------------------------------------------------------------------------------------------
  // The Input's events
  // -------------------------------------------------------------------------------------------

  handleFocus() {
    this.navigating = false
    this.getParams().setFocused(true)
  }

  handleBlur(event: FocusEvent) {
    this.navigating = false
    this.getParams().setFocused(false)
    this.suggestions.handleBlur(event)
  }

  handlePointerDown() {
    this.navigating = true
  }

  handleKeyDown(event: KeyboardEvent) {
    this.shiftKey = event.shiftKey
    this.navigating = true
    if (event.defaultPrevented || this.composing || isComposingKeyEvent(event) || !this.content) {
      return
    }
    const action = getTokenFieldHistoryAction(event, platform.os.apple)
    if (action) {
      event.preventDefault()
      if (this.canEdit()) this.moveHistory(action, REASONS.inputChange, event)
      return
    }
    if (this.getParams().grid && this.suggestions.isOpen()) return
    this.stepOverGuard(event)
  }

  // A guard is a caret stop of its own, which would take a second press.
  private stepOverGuard(event: KeyboardEvent) {
    const { content } = this
    const forward = event.key === 'ArrowRight'
    if (
      !content ||
      (!forward && event.key !== 'ArrowLeft') ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return
    }
    const dom = ownerDocument(content.host).getSelection()
    const point = this.getDOMSelection()
    if (!dom || !point || typeof dom.modify !== 'function' || !content.isGuard(point.focusNode)) {
      return
    }
    const start = this.readSelection()
    if (!start || (!isCaret(start) && !event.shiftKey)) return
    event.preventDefault()
    for (let steps = 0; steps < 3; steps += 1) {
      dom.modify(event.shiftKey ? 'extend' : 'move', forward ? 'right' : 'left', 'character')
      if (this.readSelection()?.focus !== start.focus) return
    }
  }

  private handleBeforeInput(event: InputEvent) {
    const { inputType: type } = event
    if (event.defaultPrevented || !this.content) return
    if (!this.canEdit()) {
      event.preventDefault()
      return
    }
    if (type === 'historyUndo' || type === 'historyRedo') {
      event.preventDefault()
      this.moveHistory(type === 'historyUndo' ? 'undo' : 'redo', REASONS.inputChange, event)
      return
    }
    const selection = this.syncSelection()
    this.caretBefore = selection
    if (this.composing || event.isComposing || COMPOSITION_INPUTS.has(type) || !event.cancelable) {
      return
    }
    if (type === 'insertLineBreak' || type === 'insertParagraph') {
      event.preventDefault()
      this.handleEnter(event)
      return
    }
    if (type === 'insertText' || type === 'insertReplacementText') {
      this.handleInsertText(event, selection)
      return
    }
    if (type.startsWith('delete')) {
      this.handleDelete(event, selection)
      return
    }
    if (type.startsWith('format') || type.startsWith('insertFrom')) {
      event.preventDefault()
      if (event.dataTransfer && type !== 'insertFromDrop') {
        this.insertData(event.dataTransfer, startOf(selection), endOf(selection), event)
      }
    }
  }

  private getTargetRange(event: InputEvent) {
    const [range] = event.getTargetRanges?.() ?? []
    if (!range) return null
    const content = this.content!
    const layout = content.read()
    const start = content.toPosition(layout, range.startContainer, range.startOffset)
    const end = content.toPosition(layout, range.endContainer, range.endOffset, true)
    return start === null || end === null ? null : { start, end }
  }

  /** Whether the browser may replace a range by itself: plain text, in a run that keeps its shape. */
  private isPlain(start: number, end: number, data: string) {
    if (data.includes('\n') || hasTokenFieldStructure(this.value, start, end)) return false
    if (data !== '') return true
    const run = getTokenFieldRun(this.value, end)
    const left = run.text.slice(0, start - run.start) + run.text.slice(end - run.start)
    return left === '' ? this.value.length === 1 : !left.endsWith('\n')
  }

  private handleInsertText(event: InputEvent, selection: TokenFieldSelection) {
    const target = (event.inputType === 'insertReplacementText' && this.getTargetRange(event)) || {
      start: startOf(selection),
      end: endOf(selection),
    }
    const data = event.data ?? event.dataTransfer?.getData('text/plain') ?? ''
    if (data !== '' && this.isPlain(target.start, target.end, data)) return
    event.preventDefault()
    const text = normalizeTokenFieldText(data, this.getParams().multiline)
    this.replace(target.start, target.end, [{ type: 'text', text }], REASONS.inputChange, event)
  }

  private handleDelete(event: InputEvent, selection: TokenFieldSelection) {
    const type = getTokenFieldDeletionType(event.inputType)
    let range = { start: startOf(selection), end: endOf(selection) }
    if (range.start === range.end) {
      const target = this.getTargetRange(event)
      if (target && target.start < target.end && this.isPlain(target.start, target.end, '')) return
      if (type) {
        range =
          (type.soft && this.getSoftLine(type.backward)) ||
          getTokenFieldDeletion({
            value: this.value,
            position: range.start,
            unit: type.unit,
            backward: type.backward,
            locale: this.getParams().locale,
          })
      } else if (target) {
        range = target
      }
    }
    if (range.start < range.end && this.isPlain(range.start, range.end, '')) {
      return
    }
    event.preventDefault()
    if (range.start < range.end) this.remove(range.start, range.end, event)
  }

  private remove(start: number, end: number, event: Event) {
    const removed = sliceTokenField(this.value, start, end).filter(isTokenFieldToken)
    if (this.replace(start, end, [], REASONS.inputChange, event)) this.announceRemoved(removed)
  }

  private announceRemoved(removed: TokenFieldValue) {
    if (removed.length === 0) return
    const text = removed.map((token) => token.text).join(', ')
    this.suggestions.liveStatus.announce(this.getParams().labels.removed(text))
  }

  /** The caret to the edge of the line as it wraps, which only the browser knows. */
  private getSoftLine(backward: boolean) {
    const { host } = this.content!
    const dom = ownerDocument(host).getSelection()
    if (typeof dom?.modify !== 'function') return null
    const { selection } = this
    dom.modify('extend', backward ? 'backward' : 'forward', 'lineboundary')
    const line = this.readSelection()
    this.writeSelection(selection)
    return line && !isCaret(line) ? { start: startOf(line), end: endOf(line) } : null
  }

  private handleEnter(event: InputEvent) {
    const { multiline, onSubmit } = this.getParams()
    if (multiline && (!onSubmit || this.shiftKey)) {
      this.replace(
        startOf(this.selection),
        endOf(this.selection),
        [{ type: 'text', text: '\n' }],
        REASONS.inputChange,
        event,
      )
      return
    }
    this.submit(event)
  }

  /** Submits once the app answered the last change: it may refuse it. */
  private submit(event: InputEvent) {
    if (this.pending.length > 0) {
      this.submitTimeout.start(CONTROLLED_DELAY, () => this.submit(event))
      return
    }
    const { onSubmit } = this.getParams()
    if (onSubmit) onSubmit(this.value, createChangeEventDetails(REASONS.keyboard, event))
    else submitForm(this.formInput?.form ?? null)
  }

  /** The browser's edit, read back from the nodes. */
  handleInput(event: Event) {
    const { content } = this
    if (!content) return
    const { inputType = '' } = event as InputEvent
    const layout = content.read()
    const { multiline, tokenize } = this.getParams()
    const read = foldTokenFieldValue(layout.value, multiline)
    const selection = this.readSelection(layout) ?? this.selection
    const before = this.caretBefore ?? this.selection
    if (isSameTokenFieldValue(read, this.value)) {
      this.caretBefore = null
      if (this.composing) return
      // An edit that could not be cancelled took the guard beside a token instead of the token.
      const type = getTokenFieldDeletionType(inputType)
      const took = type && isCaret(before) && !content.isClean(this.value)
      this.selection = took ? before : selection
      this.paint()
      if (took && this.canEdit()) {
        const { start, end } = getTokenFieldDeletion({
          value: this.value,
          position: before.focus,
          unit: type.unit,
          backward: type.backward,
          locale: this.getParams().locale,
        })
        if (start < end) this.remove(start, end, event)
      }
      return
    }
    const kind: TokenFieldEditKind = this.composing
      ? 'compose'
      : inputType === 'insertText'
        ? 'insert'
        : inputType.startsWith('delete')
          ? 'delete'
          : 'step'
    const removed =
      kind === 'delete'
        ? this.value.filter(
            (each) =>
              isTokenFieldToken(each) &&
              !read.some((other) => isSameTokenFieldSegment(each, other)),
          )
        : []
    const typed = (event as InputEvent).data
    if (kind === 'insert' && typed && /^\s$/u.test(typed) && isCaret(selection)) {
      const end = selection.focus - typed.length
      const run = getTokenFieldRun(read, end)
      const text = run.text.slice(0, end - run.start)
      const segments = tokenizeTokenFieldText(text, tokenize)
      if (segments) {
        const next = replaceTokenFieldRange(read, run.start, end, segments)
        this.commit({
          history: recordTokenFieldHistory(this.history, {
            kind,
            before,
            after: { value: read, selection },
            time: event.timeStamp,
          }),
          value: next.value,
          selection: caretAt(next.caret + typed.length),
          kind: 'step',
          reason: REASONS.inputChange,
          event,
        })
        return
      }
    }
    if (this.commit({ value: read, selection, kind, reason: REASONS.inputChange, event })) {
      this.announceRemoved(removed)
    }
  }

  handleCompositionStart() {
    this.composing = true
    this.caretBefore = this.syncSelection()
    this.getParams().setComposing(true)
    this.suggestions.handleCompositionStart()
  }

  handleCompositionEnd(event: Event) {
    if (!this.composing) return
    const { content, refused } = this
    this.endComposition()
    if (content) {
      const layout = content.read()
      // Firefox sends the last `input` after this event: other content is still to be read.
      if (isSameTokenFieldValue(layout.value, this.value)) {
        this.selection = this.readSelection(layout) ?? this.selection
        this.paint()
      } else if (refused && isSameTokenFieldValue(layout.value, refused.value)) {
        this.paint()
      }
    }
    this.suggestions.handleCompositionEnd(event)
    this.sync()
  }

  private endComposition() {
    if (!this.composing) return
    this.composing = false
    this.selection = this.refused?.selection ?? this.selection
    this.refused = null
    this.history = closeTokenFieldHistory(this.history)
    this.getParams().setComposing(false)
  }

  // -------------------------------------------------------------------------------------------
  // The clipboard and the drag
  // -------------------------------------------------------------------------------------------

  private writeData(data: DataTransfer | null, selection: TokenFieldSelection) {
    if (!data) return
    const { text, segments } = serializeTokenField(
      sliceTokenField(this.value, startOf(selection), endOf(selection)),
    )
    data.setData('text/plain', text)
    if (segments !== null) data.setData(TOKEN_FIELD_CLIPBOARD_TYPE, segments)
  }

  private insertData(data: DataTransfer, start: number, end: number, event: Event) {
    const { multiline, tokenize } = this.getParams()
    const own = parseTokenField(data.getData(TOKEN_FIELD_CLIPBOARD_TYPE))
    const text = normalizeTokenFieldText(data.getData('text/plain'), multiline)
    const segments = own ??
      tokenizeTokenFieldText(text, tokenize) ?? [{ type: 'text' as const, text }]
    const insert = normalizeTokenFieldValue(foldTokenFieldValue(segments, multiline))
    if (insert.length > 0) this.replace(start, end, insert, REASONS.inputPaste, event)
  }

  handleCopy(event: ClipboardEvent) {
    if (event.defaultPrevented || !this.content) return
    const selection = this.readSelection()
    if (!selection || isCaret(selection)) return
    event.preventDefault()
    this.writeData(event.clipboardData, selection)
    if (event.type === 'cut' && this.canEdit()) {
      this.selection = selection
      this.remove(startOf(selection), endOf(selection), event)
    }
  }

  handlePaste(event: ClipboardEvent) {
    if (event.defaultPrevented || !this.content) return
    event.preventDefault()
    if (!this.canEdit() || this.composing || !event.clipboardData) return
    const selection = this.syncSelection()
    this.insertData(event.clipboardData, startOf(selection), endOf(selection), event)
  }

  handleDragStart(event: DragEvent) {
    const selection = this.content && this.readSelection()
    if (event.defaultPrevented || !selection || isCaret(selection)) return
    this.dragging = selection
    this.writeData(event.dataTransfer, selection)
  }

  handleDragEnd() {
    this.dragging = null
  }

  handleDrop(event: DragEvent) {
    if (event.defaultPrevented || !this.content) return
    event.preventDefault()
    const { dragging } = this
    this.dragging = null
    const data = event.dataTransfer
    const position = this.getPositionAt(event.clientX, event.clientY)
    if (!this.canEdit() || !data || position === null || data.files?.length) return
    this.focus()
    if (!dragging || data.dropEffect === 'copy') {
      this.insertData(data, position, position, event)
      return
    }
    const start = startOf(dragging)
    const end = endOf(dragging)
    if (position >= start && position <= end) return
    const moved = sliceTokenField(this.value, start, end)
    const rest = replaceTokenFieldRange(this.value, start, end, []).value
    const at = position > end ? position - (end - start) : position
    const next = replaceTokenFieldRange(rest, at, at, moved)
    this.commit({
      value: next.value,
      selection: { anchor: at, focus: next.caret },
      kind: 'step',
      reason: REASONS.inputChange,
      event,
    })
  }

  private getPositionAt(x: number, y: number) {
    const content = this.content!
    const doc = ownerDocument(content.host) as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null
    }
    const caret = doc.caretPositionFromPoint?.(x, y)
    const range = caret ? null : doc.caretRangeFromPoint?.(x, y)
    const node = caret?.offsetNode ?? range?.startContainer ?? null
    const offset = caret?.offset ?? range?.startOffset ?? 0
    return content.toPosition(content.read(), node, offset, true)
  }
}

function getOverflow(start: number, end: number, from: number, to: number) {
  if (start < from) return start - from
  return end > to ? Math.min(end - to, start - from) : 0
}

/** What Enter does in a text `input`: it presses the form's submit button, or submits without one. */
function submitForm(form: HTMLFormElement | null) {
  if (!form) return
  const button = Array.from(form.elements).find(
    (element): element is HTMLButtonElement => (element as HTMLButtonElement).type === 'submit',
  )
  if (!button) form.requestSubmit()
  else if (!button.disabled) button.click()
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

type Flags = Record<string, any>

const tokenFieldOptions = /* @__PURE__ */ defineOptions({
  ...suggestionSharedOptions,
  /** The segments. Use when controlled; uncontrolled from `defaultValue`, read once. */
  value: /* @__PURE__ */ opt.value<TokenFieldValue | undefined>(),
  defaultValue: /* @__PURE__ */ opt.value<TokenFieldValue | undefined>(),
  onValueChange:
    /* @__PURE__ */ opt.callback<
      (value: TokenFieldValue, details: ChangeEventDetails<TokenFieldChangeReason>) => void
    >(),
  multiline: /* @__PURE__ */ opt.boolean({ default: false }),
  placeholder: /* @__PURE__ */ opt.string(),
  trigger: /* @__PURE__ */ opt.value<TokenFieldTriggerProp>({ default: '@' }),
  itemToToken:
    /* @__PURE__ */ opt.callback<(item: any, trigger: string) => TokenFieldTokenInit | string>(),
  insertSuffix: /* @__PURE__ */ opt.string({ default: ' ' }),
  tokenize: /* @__PURE__ */ opt.callback<(text: string) => TokenFieldValue | null | undefined>(),
  getTokenProps: /* @__PURE__ */ opt.callback<GetTokenProps>(),
  getFormValue: /* @__PURE__ */ opt.callback<(value: TokenFieldValue) => string>(),
  autoHighlight: /* @__PURE__ */ opt.boolean({ default: true }),
  keepHighlight: /* @__PURE__ */ opt.boolean({ default: false }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  labels: /* @__PURE__ */ opt.value<Partial<TokenFieldLabels> | undefined>(),
  onQueryChange:
    /* @__PURE__ */ opt.callback<
      (query: TokenFieldQuery | null, details: ChangeEventDetails<TokenFieldChangeReason>) => void
    >(),
  onItemInsert:
    /* @__PURE__ */ opt.callback<(item: any, details: TokenFieldInsertEventDetails) => void>(),
  onSubmit:
    /* @__PURE__ */ opt.callback<
      (value: TokenFieldValue, details: TokenFieldSubmitEventDetails) => void
    >(),
})

/** The state as the attributes read it: the Combobox's, with the segments and the query. */
export interface TokenFieldView extends ComboboxView {
  /** The segments while uncontrolled. */
  readonly ownValue: TokenFieldValue
  readonly query: TokenFieldQuery | null
  /** The text the list filters by. */
  readonly filterText: string
  readonly inputFocused: boolean
  readonly composing: boolean
  /** The `contenteditable` value of this engine, `null` until the Input is bound. */
  readonly editable: string | null
  readonly box: { instance?: AnyInstance }
}

const controllers = new WeakMap<AnyInstance, TokenFieldController>()

const disabledOf = (state: TokenFieldView, options: Flags, props?: Flags) =>
  Boolean(state.field?.disabled || options.disabled || props?.disabled)
const suggestionsOf = (options: Flags) =>
  options.items !== undefined || options.filteredItems !== undefined

/** The segments: `value`, else the uncontrolled ones. */
export const getTokenFieldValue = (state: TokenFieldView, options: Flags): TokenFieldValue =>
  options.value ?? state.ownValue
const formValueOf = (state: TokenFieldView, options: Flags) =>
  getTokenFieldFormValue(getTokenFieldValue(state, options), options.getFormValue)

/** The Root's state, which every part's state carries under its own. */
export const getTokenFieldRootState = (
  state: TokenFieldView,
  options: Flags,
): TokenFieldRootState => {
  const value = getTokenFieldValue(state, options)
  return {
    value,
    query: state.query,
    trigger: state.query?.trigger || null,
    open: Boolean(state.open),
    empty: getTokenFieldLength(value) === 0,
    focused: state.inputFocused,
    composing: state.composing,
    disabled: disabledOf(state, options),
    readOnly: Boolean(options.readOnly),
    required: Boolean(options.required),
  }
}

const memoBy = <K, V>(make: (key: K) => V) => {
  let last: [K, V] | undefined
  return (key: K) => {
    if (!last || !Object.is(last[0], key)) last = [key, make(key)]
    return last[1]
  }
}

/**
 * TokenField's kind of combobox: no selection, the form's text is the Field's value, the list
 * filters by the query at the caret (`detached`), the popup anchors to its first character, and a
 * press inserts the item through the controller.
 */
export const tokenFieldKind: ComboboxKind = {
  ...autocompleteKind,
  input: (state, options) => formValueOf(state as TokenFieldView, options),
  aria: (state, options) => {
    const { instance } = (state as TokenFieldView).box
    const controller = () => (instance ? controllers.get(instance) : undefined)
    return {
      ...getSuggestionKindAria(options, controller),
      createCaretAnchor: (_, offset) => controller()!.createAnchor(offset),
    }
  },
  changeInput: () => {},
  itemHighlighted: undefined,
  setup: (kernel, runtime) => {
    const { instance } = kernel
    const view = () => instance.state as unknown as TokenFieldView
    const triggersOf = memoBy((trigger: TokenFieldTriggerProp) =>
      trigger === null ? null : normalizeMentionInputTriggers(trigger),
    )
    const labelsOf = memoBy((labels: Partial<TokenFieldLabels> | undefined) =>
      getTokenFieldLabels(labels),
    )
    const store = createSuggestionStore(instance)
    const controller = new TokenFieldController(() => {
      const current = instance.options as Flags
      const normalized = triggersOf(current.trigger)
      return {
        value: getTokenFieldValue(view(), current),
        defaultValue: current.defaultValue ?? EMPTY_TOKEN_FIELD_VALUE,
        triggers: normalized && normalized.triggers,
        invalidTriggers: normalized?.invalid ?? [],
        multiline: current.multiline,
        suggestions: suggestionsOf(current),
        disabled: disabledOf(view(), current),
        readOnly: current.readOnly,
        autoHighlight: current.autoHighlight,
        grid: current.grid,
        insertSuffix: current.insertSuffix,
        locale: current.locale,
        labels: labelsOf(current.labels),
        store,
        getToken: (item, trigger) =>
          current.itemToToken
            ? current.itemToToken(item, trigger)
            : { text: stringifyAsLabel(item, current.itemToStringValue), value: item },
        tokenize: current.tokenize,
        getTokenProps: current.getTokenProps,
        setValue: (next, details) => {
          current.onValueChange?.(next, details)
          if (details.isCanceled || current.value !== undefined) return
          kernel.set('ownValue', next)
          instance.settle()
        },
        setQuery: (query) => kernel.set('query', query),
        setFilterText: (text) => kernel.set('filterText', text),
        setFocused: (focused) => kernel.set('inputFocused', focused),
        setComposing: (composing) => kernel.set('composing', composing),
        setEditable: (mode) => kernel.set('editable', mode),
        onQueryChange: current.onQueryChange,
        onItemInsert: current.onItemInsert,
        onSubmit: current.onSubmit,
      }
    })
    controllers.set(instance, controller)
    Object.assign(runtime, { editActions: controller.actions })
    view().box.instance = instance
    // The store reads the instance's api, which is still being made: the controller follows the
    // state from the first commit on.
    let ready = false
    const stopOpen = followSuggestionPopup(instance, controller.suggestions, () => ready)
    const stopValue = instance.watch((tracker) => {
      const read = instance.view(tracker)
      const state = read.state as unknown as TokenFieldView
      const options = read.options as Flags
      void disabledOf(state, options)
      void options.readOnly
      void options.getTokenProps
      void getTokenFieldValue(state, options)
      if (ready) controller.sync()
    })
    // The actions of `actionsRef` once the runtime wrote its own.
    const stopActions = instance.watch((tracker) => {
      const ref = (instance.view(tracker).options as Flags).actionsRef as
        | { current: Record<string, unknown> | null }
        | undefined
      runtime.afterEffects(() => {
        if (ref?.current) ref.current = { ...ref.current, ...controller.actions }
      })
    })
    let wasControlled = (instance.options as Flags).value !== undefined
    let switched = false
    const stopSwitch =
      process.env.NODE_ENV !== 'production'
        ? instance.watch((tracker) => {
            const controlled = (instance.view(tracker).options as Flags).value !== undefined
            if (controlled !== wasControlled && !switched) {
              switched = true
              warnControlledSwitch('TokenField', 'value', wasControlled)
            }
            wasControlled = controlled
          })
        : undefined
    runtime.afterEffects(() => {
      ready = true
      controller.check()
      controller.sync()
      controller.suggestions.syncList(view().open, view().flatFilteredValues)
    })
    return () => {
      stopOpen()
      stopValue()
      stopActions()
      stopSwitch?.()
      controller.dispose()
      if (controllers.get(instance) === controller) controllers.delete(instance)
    }
  },
  detached: (state) => {
    const view = state as TokenFieldView
    return { query: view.filterText, caretAnchor: view.query?.start }
  },
}

type Part = { api: unknown; el: Element; props: Record<string, any>; state: any; options: any }
// The api makes the controller: read it first.
const controllerOf = (part: Part) =>
  part.api ? controllers.get((part.state as TokenFieldView).box.instance as AnyInstance) : undefined
const runtimeOf = (part: Part) => part.api as ComboboxRuntime

const tokenFieldKeys = {
  name: 'tokenFieldKeys',
  slots: {
    input: {
      on: {
        keydown: (event: Event, part: Part) =>
          controllerOf(part)?.handleKeyDown(event as KeyboardEvent),
      },
    },
  },
}
const tokenFieldGate = /* @__PURE__ */ suggestionKeyGate(
  'tokenFieldGate',
  (part) => controllerOf(part as Part)?.suggestions,
)

const flag = (value: unknown) => (value ? '' : undefined)
const bool = (value: unknown) => (value ? 'true' : undefined)
const none = () => undefined
const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const withRootState =
  (own: ((state: any, options: any, props: any) => object) | undefined) =>
  (state: TokenFieldView, options: Flags, props: Flags) => ({
    ...getTokenFieldRootState(state, options),
    ...own?.(state, options, props),
  })
const inputAria = (key: string) => (state: TokenFieldView, options: Flags) =>
  getTokenFieldInputAria({
    multiline: Boolean(options.multiline),
    suggestions: suggestionsOf(options),
    open: Boolean(state.open),
    listId: state.listId,
    placeholder: options.placeholder,
  })[key] as string | undefined
const heard =
  (handle: (controller: TokenFieldController, event: any) => void) =>
  (event: Event, part: Part) => {
    const controller = controllerOf(part)
    if (controller) handle(controller, event)
  }
const liveRegion = (
  live: 'polite' | 'assertive',
  statusOf: (controller: TokenFieldController) => {
    setStatusElement(el: HTMLElement | null): void
  },
) => ({
  attrs: {
    ...(live === 'polite' ? { role: 'status' } : {}),
    'aria-live': live,
    'aria-atomic': 'true',
    style: statusStyle,
  },
  bind: (el: Element, part: Part) => {
    const controller = controllerOf(part)
    if (!controller) return undefined
    statusOf(controller).setStatusElement(el as HTMLElement)
    return () => statusOf(controller).setStatusElement(null)
  },
})

function tokenFieldSlots(slot: (def: any) => any) {
  const base = comboboxSlots((def: any) => def, tokenFieldKind) as Record<string, any>
  const { input, hiddenInput } = base
  const slots: Record<string, any> = {}
  for (const [name, def] of Object.entries(base)) {
    slots[name] = slot({ ...def, state: withRootState(def.state) })
  }
  slots.input = slot({
    ...input,
    attrs: {
      ...input.attrs,
      role: inputAria('role'),
      'aria-multiline': inputAria('aria-multiline'),
      'aria-placeholder': inputAria('aria-placeholder'),
      'aria-expanded': inputAria('aria-expanded'),
      'aria-haspopup': inputAria('aria-haspopup'),
      'aria-controls': inputAria('aria-controls'),
      'aria-autocomplete': inputAria('aria-autocomplete'),
      'aria-disabled': (state: TokenFieldView, options: Flags, props: Flags) =>
        bool(disabledOf(state, options, props)),
      contenteditable: (state: TokenFieldView, options: Flags, props: Flags) =>
        state.editable === null
          ? undefined
          : disabledOf(state, options, props) || options.readOnly
            ? 'false'
            : state.editable,
      tabindex: (state: TokenFieldView, options: Flags, props: Flags) =>
        disabledOf(state, options, props) ? undefined : '0',
      style: 'white-space:pre-wrap',
      autocomplete: none,
      spellcheck: none,
      autocorrect: none,
      autocapitalize: none,
      value: none,
      disabled: none,
      readonly: none,
      required: none,
      form: none,
      name: none,
      'data-empty': (state: TokenFieldView, options: Flags) =>
        flag(getTokenFieldLength(getTokenFieldValue(state, options)) === 0),
      'data-multiline': (_: TokenFieldView, options: Flags) => flag(options.multiline),
      'data-placeholder': (_: TokenFieldView, options: Flags) => options.placeholder,
      'data-readonly': (_: TokenFieldView, options: Flags) => flag(options.readOnly),
      'data-focused': (state: TokenFieldView) => flag(state.inputFocused),
      'data-trigger': (state: TokenFieldView) => state.query?.trigger || undefined,
      'data-list-empty': (state: TokenFieldView) => flag(state.empty),
    },
    on: {
      ...input.on,
      focus(_: Event, part: Part) {
        fieldOf(part)?.setFocused(true)
        controllerOf(part)?.handleFocus()
      },
      blur(event: FocusEvent, part: Part) {
        const field = fieldOf(part)
        field?.setTouched(true)
        field?.setFocused(false)
        if (field?.validationMode === 'onBlur') {
          field.validation.commit(formValueOf(part.state, part.options))
        }
        controllerOf(part)?.handleBlur(event)
      },
      pointerdown(event: Event, part: Part) {
        controllerOf(part)?.handlePointerDown()
        input.on.pointerdown(event, part)
      },
      compositionstart: heard((controller) => controller.handleCompositionStart()),
      compositionend: heard((controller, event) => controller.handleCompositionEnd(event)),
      input: heard((controller, event) => controller.handleInput(event)),
      change: () => {},
      copy: heard((controller, event) => controller.handleCopy(event)),
      cut: heard((controller, event) => controller.handleCopy(event)),
      paste: heard((controller, event) => controller.handlePaste(event)),
      dragstart: heard((controller, event) => controller.handleDragStart(event)),
      dragend: heard((controller) => controller.handleDragEnd()),
      drop: heard((controller, event) => controller.handleDrop(event)),
    },
    bind(el: Element, part: Part) {
      const unregister = controllerOf(part)?.registerInput(el as HTMLElement)
      const unbind = runtimeOf(part).bindDetachedInput(el as HTMLTextAreaElement)
      return () => {
        unbind()
        unregister?.()
      }
    },
    state: (state: TokenFieldView, options: Flags, props: Flags) => ({
      ...withRootState(input.state)(state, options, props),
      popupSide: state.popupSide,
      listEmpty: Boolean(state.empty),
      multiline: Boolean(options.multiline),
    }),
  })
  slots.hiddenInput = slot({
    attrs: {
      ...hiddenInput.attrs,
      id: none,
      name: (_: TokenFieldView, options: Flags) => options.name,
      autocomplete: 'off',
      value: formValueOf,
      required: (_: TokenFieldView, options: Flags) => flag(options.required),
    },
    on: {
      focus: heard((controller) => controller.focus()),
    },
    bind: (el: Element, part: Part) => {
      const controller = controllerOf(part)
      controller?.setFormInput(el as HTMLTextAreaElement)
      return () => controller?.setFormInput(null)
    },
    state: withRootState(undefined),
  })
  slots.status = slot(liveRegion('polite', (controller) => controller.suggestions))
  slots.tokenStatus = slot(liveRegion('assertive', (controller) => controller.tokenStatus))
  return slots
}

type FieldScope = {
  setFocused(focused: boolean): void
  setTouched(touched: boolean): void
  validationMode: string
  validation: { commit(value: unknown): void }
}
const fieldOf = (part: Part) =>
  (part.api as unknown as { fieldScope(): unknown }).fieldScope() as FieldScope | undefined

/**
 * TokenField as a primitive: Autocomplete's runtime and parts on an editing host the Token Field
 * owns (`tokenFieldKind`), with `TokenFieldController` beside the Combobox's runtime (made with the
 * api, so never on a server). The `input` slot is the editing host, whose children a renderer emits
 * once (`getTokenFieldHTML`) and never patches; `hiddenInput` is the form's control, a `<textarea>`
 * so that line breaks reach the form; `status` and `tokenStatus` are the live regions, which the
 * renderer renders after the Root's children. Every part's state carries the Root's.
 */
export const tokenFieldPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'token-field',
  options: tokenFieldOptions,
  uses: [tokenFieldKeys, tokenFieldGate, .../* @__PURE__ */ comboboxUses(tokenFieldKind)],
  state: (options: Flags) => ({
    ...comboboxState(options),
    ownValue: (options.defaultValue as TokenFieldValue | undefined) ?? EMPTY_TOKEN_FIELD_VALUE,
    query: null as TokenFieldQuery | null,
    filterText: '',
    inputFocused: false,
    composing: false,
    editable: null as string | null,
    box: {} as { instance?: AnyInstance },
  }),
  api: /* @__PURE__ */ comboboxApi(tokenFieldKind),
  slots: (slot) => tokenFieldSlots(slot) as never,
})

const { value: _value, ...comboboxPartTags } = autocompleteTags

/** The element each part renders as: Autocomplete's, but its `value` (no slot here). */
export const tokenFieldTags = {
  ...comboboxPartTags,
  input: 'div',
  hiddenInput: 'textarea',
  tokenStatus: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tokenFieldSamples = {
  name: [undefined, 'message'],
  placeholder: [undefined, 'Write a message'],
  trigger: [undefined, ['@', '#'], null],
  defaultValue: [
    undefined,
    [
      { type: 'text', text: 'Ask ' },
      { type: 'token', text: '@Alice', kind: 'person', value: 'alice' },
    ],
  ],
}

export const tokenFieldTree: PartTree = {
  ...mentionInputTree,
  component: 'TokenField',
  root: {
    ...mentionInputTree.root,
    children: [
      { part: 'Input', props: { 'aria-label': 'Message' } },
      ...mentionInputTree.root.children!.slice(1),
    ],
  },
}
