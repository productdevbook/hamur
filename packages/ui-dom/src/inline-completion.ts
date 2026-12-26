import {
  INLINE_COMPLETION_CARET_HEIGHT,
  INLINE_COMPLETION_CARET_X,
  INLINE_COMPLETION_CARET_Y,
  INLINE_COMPLETION_DEFAULTS,
  REASONS,
  canRequestInlineCompletion,
  canShowInlineCompletion,
  createChangeEventDetails,
  createInlineCompletionAcceptDetails,
  fitInlineCompletion,
  getInlineCompletionAnnouncement,
  getInlineCompletionKeyAction,
  getInlineCompletionLabels,
  getInlineCompletionRest,
  getInlineCompletionWord,
  isComposingKeyEvent,
  isInlineCompletionTyping,
  toNativeEvent,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type {
  HotkeyKeyEvent,
  InlineCompletionAcceptEventDetails,
  InlineCompletionAcceptReason,
  InlineCompletionDismissEventDetails,
  InlineCompletionDismissReason,
  InlineCompletionFieldFacts,
  InlineCompletionLabels,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, linked, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Linked,
  PartContext,
  PartTree,
  Primitive,
  PrimitiveOptions,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { FormReset } from './form-reset'
import { insertText } from './insert-text'
import { LiveStatus } from './live-status'
import { getTextControlBox, measureTextControlRange } from './popups/textControlAnchor'
import type { TextControlElement } from './popups/textControlAnchor'
import { Timeout } from './popups/timeout'
import { getOrCreate } from './root-input'
import { TEXT_STYLE_PROPERTIES, copyStyle } from './text-style'
import { textareaAutosizePrimitive } from './textarea-autosize'
import type { TextareaAutosizeController } from './textarea-autosize'

export interface InlineCompletionActions {
  accept(unit?: InlineCompletionUnit): void
  dismiss(): void
  request(): void
}

type ActionsRef =
  | ((actions: InlineCompletionActions | null) => void)
  | { current: InlineCompletionActions | null }
  | null
  | undefined

const inlineCompletionOptions = /* @__PURE__ */ defineOptions({
  suggestion: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: [
      REASONS.none,
      REASONS.inputChange,
      REASONS.keyboard,
      REASONS.acceptPress,
      REASONS.escapeKey,
      REASONS.focusOut,
      REASONS.formReset,
      REASONS.formSubmit,
      REASONS.imperativeAction,
    ],
    doc: 'The text offered after the caret, to stream it or to ask for it on your own schedule. It is shown\nonly while the caret is at the end of the focused field and no input method composes.',
  }),
  suggestionAction: /* @__PURE__ */ opt.value<InlineCompletionSuggestionAction>({
    doc: 'A function that returns the text to offer after `request.value`, or a promise of it. It runs once\ntyping has paused for `delay`, with a `signal` that is aborted when the text or the caret changes.\nA failure shows nothing.',
  }),
  delay: /* @__PURE__ */ opt.number({
    default: INLINE_COMPLETION_DEFAULTS.delay,
    doc: 'How long typing pauses before a suggestion is asked for, in milliseconds.',
  }),
  minLength: /* @__PURE__ */ opt.number({
    default: INLINE_COMPLETION_DEFAULTS.minLength,
    doc: 'The length of the text from which a suggestion is asked for.',
  }),
  announceDelay: /* @__PURE__ */ opt.number({
    default: INLINE_COMPLETION_DEFAULTS.announceDelay,
    doc: 'How long a suggestion stands before screen readers hear it, in milliseconds.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether suggestions are off. The field keeps working.',
  }),
  onAccept: /* @__PURE__ */ opt.callback<
    (text: string, details: InlineCompletionAcceptEventDetails) => void
  >({
    doc: 'Callback fired before accepted text is inserted, with `details.unit` `all` or `word`. Call\n`details.cancel()` to insert nothing.',
  }),
  onDismiss: /* @__PURE__ */ opt.callback<(details: InlineCompletionDismissEventDetails) => void>({
    doc: 'Callback fired when the suggestion is dismissed with Escape or `actionsRef.current.dismiss()`.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<InlineCompletionLabels>>({
    doc: 'The texts, in English by default: the name of the Accept (`accept`), the description of the field\n(`keyHint`) and the announcements (`suggestion`, `accepted`). An empty one is left out.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `accept(unit)`, `dismiss()` and `request()`.',
  }),
})

type RootOptions = ResolvedOptions<typeof inlineCompletionOptions>

export interface InlineCompletionView {
  readonly suggestion: string
  readonly shown: string
  readonly pending: boolean
  readonly acceptText: boolean
}

const on = (flag: unknown) => (flag ? '' : undefined)
const shownOf = (state: InlineCompletionView) => state.shown !== ''

export const inlineCompletionKeyHint = (_: unknown, options: unknown) => {
  const { disabled, labels } = options as RootOptions
  return disabled ? '' : getInlineCompletionLabels(labels).keyHint
}

const setRef = (ref: ActionsRef, value: InlineCompletionActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null | undefined)?.then === 'function'

type RootContext = {
  readonly state: InlineCompletionView
  readonly options: RootOptions
  readonly instance: AnyInstance
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: { reason: string; event?: Event }): unknown
  own(cleanup: () => void): void
}

type Sizing = Pick<TextareaAutosizeController, 'setSuffix'>

const GHOST_GEOMETRY = ['left', 'top', 'width', 'height', 'clip-path', 'text-indent'] as const

export class InlineCompletionController {
  private root: HTMLElement | null = null
  private input: TextControlElement | null = null
  private sizing: Sizing | null = null
  private ghost: HTMLElement | null = null
  private acceptElement: HTMLElement | null = null
  private readonly liveStatus = new LiveStatus()

  private given = ''
  private text = ''
  private value = ''
  private seen = false
  private taken = false
  private left: { element: TextControlElement; value: string } | null = null
  private run: AbortController | null = null
  private dismissed = false
  private composing = false
  private composedFrom = ''
  private accepting = false
  private announced = false

  private readonly delay = new Timeout()
  private readonly announcement = new Timeout()
  private readonly verification = new Timeout()
  private readonly formReset = new FormReset((event) => this.end(REASONS.formReset, event))

  constructor(private readonly context: RootContext) {}

  readonly actions: InlineCompletionActions = {
    accept: (unit = 'all') => this.accept(unit, REASONS.imperativeAction),
    dismiss: () => this.dismiss(REASONS.imperativeAction),
    request: () => {
      this.dismissed = false
      this.request()
    },
  }

  private get options() {
    return this.context.options
  }

  private get shown() {
    return this.context.state.shown
  }

  attachRoot(element: HTMLElement) {
    this.root = element
    const { instance } = this.context
    let ref = this.options.actionsRef
    setRef(ref, this.actions)
    const place = () => this.place()
    const Observer = ownerWindow(element).ResizeObserver
    const observer = Observer ? new Observer(place) : undefined
    observer?.observe(element)
    const stops = [
      instance.watch((tracker) => {
        const next = (instance.view(tracker).options as RootOptions).actionsRef
        if (next === ref) return
        setRef(ref, null)
        ref = next
        setRef(ref, this.actions)
      }),
      instance.watch((tracker) => {
        const { suggestion } = instance.view(tracker).state as unknown as InlineCompletionView
        this.take(suggestion)
      }),
      instance.watch((tracker) => {
        const { disabled, suggestionAction } = instance.view(tracker).options as RootOptions
        if (disabled || !suggestionAction) this.stopRequest()
        this.refresh()
      }),
      addEventListener(ownerWindow(element), 'resize', place),
    ]
    this.place()
    return () => {
      for (const stop of stops) stop()
      observer?.disconnect()
      setRef(ref, null)
      if (this.root === element) this.root = null
    }
  }

  attachInput(element: TextControlElement, sizing: Sizing | null) {
    this.input = element
    this.sizing = sizing
    this.value = element.value
    const { left } = this
    this.left = null
    if (left && (left.element !== element || left.value !== element.value)) {
      this.given = ''
      // Later, as a renderer may forbid a state change while it binds.
      queueMicrotask(() => {
        if (this.input && this.given === '') this.report('', REASONS.none)
      })
    }
    const doc = ownerDocument(element)
    const win = ownerWindow(element)
    const place = () => this.place()
    const change = (event: Event) => {
      if (activeElement(doc) === element) this.scheduleVerify(event)
    }
    let stopSubmit = () => {}
    // Again with each focus: a renderer can bind the field before it is in its form.
    const watchForm = () => {
      this.formReset.sync(element)
      stopSubmit()
      stopSubmit = addEventListener(element.getRootNode(), 'submit', (event) => {
        if (getTarget(event) === element.form) this.end(REASONS.formSubmit, event)
      })
    }
    const stops = [
      addEventListener(element, 'input', (event) => this.handleInput(event)),
      addEventListener(element, 'focus', (event) => {
        watchForm()
        // Later, as a press moves the caret after the focus.
        this.scheduleVerify(event)
      }),
      addEventListener(element, 'blur', (event) => this.handleBlur(event as FocusEvent)),
      addEventListener(element, 'compositionstart', (event) => this.handleCompositionStart(event)),
      addEventListener(element, 'compositionend', () => this.handleCompositionEnd()),
      addEventListener(element, 'scroll', place),
      // A field in a shadow root does not reach the document with this event.
      addEventListener(element, 'selectionchange', change),
      addEventListener(doc, 'selectionchange', change),
      () => stopSubmit(),
    ]
    watchForm()
    const fonts = doc.fonts as FontFaceSet | undefined
    if (fonts) stops.push(addEventListener(fonts, 'loadingdone', place))
    const Observer = win.ResizeObserver
    if (Observer) {
      const observer = new Observer(place)
      observer.observe(element)
      stops.push(() => observer.disconnect())
    }
    const Mutations = win.MutationObserver
    if (Mutations) {
      const observer = new Mutations(() => {
        this.refresh()
        this.place()
      })
      observer.observe(element, {
        attributes: true,
        attributeFilter: [
          'aria-expanded',
          'class',
          'disabled',
          'maxlength',
          'readonly',
          'style',
          'type',
        ],
      })
      stops.push(() => observer.disconnect())
    }
    this.refresh()
    return () => {
      for (const stop of stops) stop()
      if (this.input !== element) return
      this.formReset.dispose()
      this.verification.clear()
      this.composing = false
      this.stopRequest()
      // A renderer may bind the same field again at once, so the given suggestion is kept for it.
      this.left = { element, value: this.value }
      this.show('')
      this.input = null
      this.sizing = null
    }
  }

  attachGhost(element: HTMLElement) {
    this.ghost = element
    this.draw()
    return () => {
      if (this.ghost === element) this.ghost = null
    }
  }

  attachAccept(element: HTMLElement) {
    this.acceptElement = element
    const read = () => this.context.set('acceptText', (element.textContent ?? '').trim() !== '')
    read()
    const Mutations = ownerWindow(element).MutationObserver
    const observer = Mutations ? new Mutations(read) : undefined
    observer?.observe(element, { childList: true, characterData: true, subtree: true })
    const stop = addEventListener(element, 'blur', (event) => this.handleBlur(event as FocusEvent))
    return () => {
      stop()
      observer?.disconnect()
      if (this.acceptElement === element) this.acceptElement = null
    }
  }

  attachStatus(element: HTMLElement) {
    this.liveStatus.setStatusElement(element)
    return () => this.liveStatus.setStatusElement(null)
  }

  dispose() {
    this.stopRequest()
    this.announcement.clear()
    this.verification.clear()
    this.formReset.dispose()
  }

  private facts(element: TextControlElement): InlineCompletionFieldFacts {
    const active = activeElement(ownerDocument(element))
    return {
      disabled: this.options.disabled || element.disabled,
      readOnly: element.readOnly,
      composing: this.composing,
      focused: active === element || Boolean(active && contains(this.acceptElement, active)),
      popupOpen: element.getAttribute('aria-expanded') === 'true',
      password: element.type === 'password',
      selectionStart: element.selectionStart ?? -1,
      selectionEnd: element.selectionEnd ?? -1,
      length: element.value.length,
      maxLength: element.maxLength,
    }
  }

  private canShow() {
    return this.input !== null && canShowInlineCompletion(this.facts(this.input))
  }

  private fit(suggestion: unknown) {
    const element = this.input
    return fitInlineCompletion(suggestion, {
      length: element?.value.length ?? 0,
      maxLength: element?.maxLength ?? -1,
      multiline: element?.tagName !== 'INPUT',
    })
  }

  private handleInput(event: Event) {
    const element = this.input
    if (!element) return
    const previous = this.value
    this.value = element.value
    if (this.accepting) return
    this.stopRequest()
    if (this.composing) {
      this.clear(REASONS.inputChange, event)
      return
    }
    const typing = isInlineCompletionTyping(event as InputEvent)
    if (typing) this.dismissed = false
    const rest = this.fit(getInlineCompletionRest(previous, element.value, this.text))
    if (rest !== '' && this.canShow()) {
      this.report(rest, REASONS.inputChange, event)
      this.show(rest, true)
      return
    }
    this.clear(REASONS.inputChange, event)
    if (typing) this.delay.start(this.options.delay, () => this.request())
  }

  private handleCompositionStart(event: Event) {
    // An Android keyboard composes every word it types.
    if (platform.os.android) return
    this.composing = true
    this.composedFrom = this.input?.value ?? ''
    this.end(REASONS.inputChange, event)
  }

  private handleCompositionEnd() {
    const element = this.input
    if (!this.composing || !element) return
    this.composing = false
    this.value = element.value
    if (element.value === this.composedFrom) {
      this.refresh()
      return
    }
    this.dismissed = false
    this.delay.start(this.options.delay, () => this.request())
  }

  private handleBlur(event: FocusEvent) {
    const next = event.relatedTarget as Element | null
    if (next && (next === this.input || contains(this.acceptElement, next))) return
    this.composing = false
    this.stopRequest()
    if (!this.seen) return
    this.show('')
    // Later, as Chromium sends the blur while a renderer takes the focused field out of the page.
    queueMicrotask(() => this.clear(REASONS.focusOut, event))
  }

  // Later, as a caret can move and a value be written from script before the `input` event.
  private scheduleVerify(event?: Event) {
    if (this.accepting || this.composing) return
    this.verification.start(0, () => this.verify(event))
  }

  private verify(event?: Event) {
    const element = this.input
    const { taken } = this
    this.taken = false
    if (!element || this.accepting || this.composing) return
    const moved = !taken && element.value !== this.value
    this.value = element.value
    const { focused, selectionStart, selectionEnd, length } = this.facts(element)
    if (moved) {
      this.end(REASONS.none, event)
    } else if (focused && (selectionStart !== length || selectionEnd !== length)) {
      this.leave(REASONS.none, event)
    } else {
      this.refresh()
    }
  }

  valueChanged() {
    this.scheduleVerify()
  }

  private take(suggestion: string) {
    if (suggestion === this.given) return
    this.given = suggestion
    this.left = null
    // A value given together with the suggestion can reach the field after it.
    this.taken = true
    this.scheduleVerify()
    if (this.input) this.value = this.input.value
    this.show(this.fit(suggestion))
  }

  private report(suggestion: string, reason: string, event?: Event) {
    const before = this.context.state.suggestion
    this.given = suggestion
    if (suggestion !== before) this.context.change('suggestion', suggestion, { reason, event })
  }

  private clear(reason: string, event?: Event) {
    if (this.text === '' && this.given === '') return
    this.report('', reason, event)
    this.show('')
  }

  private end(reason: string, event?: Event) {
    this.stopRequest()
    this.clear(reason, event)
  }

  // A suggestion that was not shown yet waits for the caret to come to the end of the text.
  private leave(reason: string, event?: Event) {
    if (this.seen) this.end(reason, event)
    else this.stopRequest()
  }

  private refresh() {
    const ready = this.canShow()
    if (!ready) this.stopRequest()
    const text = this.fit(this.given)
    if (text !== this.text || this.shown !== (ready && !this.dismissed ? text : '')) {
      this.show(text)
    }
  }

  private show(text: string, quiet = false) {
    this.text = text
    const shown = text !== '' && !this.dismissed && this.canShow() ? text : ''
    this.seen = shown !== '' || (this.seen && text !== '')
    this.announcement.clear()
    if (shown !== this.shown) {
      this.context.set('shown', shown)
      this.sizing?.setSuffix(shown)
      this.draw()
    }
    if (shown === '') {
      this.liveStatus.clear()
    } else if (!quiet) {
      this.announcement.start(this.options.announceDelay, () => {
        const message = getInlineCompletionAnnouncement(this.options.labels, shown, !this.announced)
        if (message === '') return
        this.announced = true
        this.liveStatus.announce(message)
      })
    }
  }

  private stopRequest() {
    this.delay.clear()
    const run = this.run
    this.settle()
    run?.abort()
  }

  private settle() {
    this.run = null
    if (this.context.state.pending) this.context.set('pending', false)
  }

  private request() {
    this.stopRequest()
    const element = this.input
    const { suggestionAction, minLength } = this.options
    if (
      !element ||
      !suggestionAction ||
      !canRequestInlineCompletion(this.facts(element), minLength)
    ) {
      return
    }
    const { value } = element
    this.value = value
    const run = new AbortController()
    this.run = run
    const receive = (result: unknown) => {
      if (this.run !== run) return
      this.settle()
      if (element.value !== value || !this.canShow()) return
      this.offer(this.fit(result))
    }
    const fail = (error: unknown) => {
      if (this.run !== run) return
      this.settle()
      this.clear(REASONS.none)
      if (process.env.NODE_ENV !== 'production') {
        warn(
          'InlineCompletion: `suggestionAction` failed, so no suggestion is shown. ' +
            `Return an empty string when there is nothing to suggest. The error was: ${error}`,
        )
      }
    }
    let result: unknown
    try {
      result = suggestionAction({ value }, { signal: run.signal })
    } catch (error) {
      fail(error)
      return
    }
    if (!isThenable(result)) {
      receive(result)
      return
    }
    if (this.run === run) this.context.set('pending', true)
    result.then(receive, fail)
  }

  private offer(suggestion: string) {
    if (suggestion === '') {
      this.clear(REASONS.none)
      return
    }
    // While controlled the app decides: `take` shows what it passes back.
    if (this.options.suggestion !== undefined) {
      this.context.change('suggestion', suggestion, { reason: REASONS.none })
      return
    }
    this.report(suggestion, REASONS.none)
    if (this.context.state.suggestion === suggestion) this.show(suggestion)
    else this.given = this.context.state.suggestion
  }

  // Whether text was inserted: a key that accepts nothing is left to the browser.
  accept(
    unit: InlineCompletionUnit,
    reason: InlineCompletionAcceptReason,
    event?: Event,
    trigger?: Element,
  ): boolean {
    this.verify(event)
    const element = this.input
    const { shown } = this
    if (!element || shown === '') return false
    const text = unit === 'word' ? getInlineCompletionWord(shown) : shown
    const details = createInlineCompletionAcceptDetails(reason, unit, event, trigger)
    this.options.onAccept?.(text, details)
    if (details.isCanceled) return false
    this.stopRequest()
    const before = element.value
    this.accepting = true
    try {
      insertText(element, text, before.length, before.length)
    } finally {
      this.accepting = false
    }
    this.value = element.value
    const rest = element.value === before + text ? this.fit(shown.slice(text.length)) : ''
    if (rest === '') this.dismissed = true
    this.report(rest, reason, event)
    this.show(rest, true)
    if (reason === REASONS.acceptPress) {
      this.liveStatus.announce(getInlineCompletionLabels(this.options.labels).accepted)
    }
    return true
  }

  dismiss(reason: InlineCompletionDismissReason, event?: Event) {
    if (this.shown !== '') {
      const details = createChangeEventDetails(reason, event)
      this.options.onDismiss?.(details)
      if (details.isCanceled) return
    }
    this.dismissed = true
    this.end(reason, event)
  }

  keydown(event: KeyboardEvent, element: Element) {
    if (this.shown === '') return
    this.verify(event)
    const native = toNativeEvent(event) as KeyboardEvent
    const action = getInlineCompletionKeyAction({
      key: native.key,
      shiftKey: native.shiftKey,
      ctrlKey: native.ctrlKey,
      metaKey: native.metaKey,
      altKey: native.altKey,
      composing: this.composing || isComposingKeyEvent(native as HotkeyKeyEvent),
      prevented: native.defaultPrevented,
      shown: this.shown !== '',
      rtl: ownerWindow(element).getComputedStyle(element).direction === 'rtl',
      apple: platform.os.apple,
    })
    if (action === null) return
    if (action === 'dismiss') {
      event.preventDefault()
      // A popup around the field closes on an Escape that reaches the document, prevented or not.
      event.stopPropagation()
      this.dismiss(REASONS.escapeKey, native)
    } else if (this.accept(action === 'accept' ? 'all' : 'word', REASONS.keyboard, native)) {
      event.preventDefault()
    }
  }

  keepFocus(event: Event) {
    const input = this.input
    if (input && activeElement(ownerDocument(input)) === input) event.preventDefault()
  }

  private draw() {
    const { ghost, shown } = this
    if (ghost) {
      if (shown === '') {
        ghost.textContent = ''
      } else {
        const doc = ownerDocument(ghost)
        // Lets the first word go to the next line whole when it does not fit after the caret. WebKit
        // breaks no line that is still empty, so the box comes before the break.
        const box = doc.createElement('span')
        box.style.display = 'inline-block'
        ghost.replaceChildren(box, doc.createElement('wbr'), doc.createTextNode(shown))
      }
    }
    this.place()
  }

  private place() {
    const { ghost, input, root } = this
    if (this.shown === '' || !input) {
      for (const property of GHOST_GEOMETRY) ghost?.style.removeProperty(property)
      root?.style.removeProperty(INLINE_COMPLETION_CARET_X)
      root?.style.removeProperty(INLINE_COMPLETION_CARET_Y)
      root?.style.removeProperty(INLINE_COMPLETION_CARET_HEIGHT)
      return
    }
    const style = ownerWindow(input).getComputedStyle(input)
    const box = getTextControlBox(input, style)
    const multiline = input.tagName !== 'INPUT'
    const end = input.value.length
    const caret = measureTextControlRange(input, end, end)
    const x = caret.left - input.scrollLeft
    const bottom = input.clientTop + input.clientHeight
    // A single line is centered in its box; the lines of a textarea start at its top.
    const lineHeight =
      input.clientHeight -
      (Number.parseFloat(style.paddingTop) || 0) -
      (Number.parseFloat(style.paddingBottom) || 0)
    const line = multiline
      ? box.top + caret.top - measureTextControlRange(input, 0, 0).top - input.scrollTop
      : box.top
    const y = multiline ? caret.top - input.scrollTop : box.top + (lineHeight - caret.height) / 2

    if (root) {
      const offset = offsetWithin(input, root)
      root.style.setProperty(INLINE_COMPLETION_CARET_X, `${offset.x + x}px`)
      root.style.setProperty(INLINE_COMPLETION_CARET_Y, `${offset.y + y}px`)
      root.style.setProperty(INLINE_COMPLETION_CARET_HEIGHT, `${caret.height}px`)
    }
    const parent = ghost?.offsetParent ?? root
    if (!ghost || !parent) return
    const offset = offsetWithin(input, parent as HTMLElement)
    const above = Math.max(0, input.clientTop - line)
    copyStyle(style, ghost, TEXT_STYLE_PROPERTIES)
    const own = ghost.style
    own.textAlign = 'start'
    if (!multiline) {
      own.whiteSpace = 'pre'
      own.lineHeight = `${lineHeight}px`
    }
    own.left = `${offset.x + box.left}px`
    own.top = `${offset.y + line}px`
    own.width = `${box.width}px`
    own.height = `${Math.max(0, bottom - line)}px`
    own.textIndent = `${style.direction === 'rtl' ? box.left + box.width - x : x - box.left}px`
    if (above > 0) own.setProperty('clip-path', `inset(${above}px 0 0)`)
    else own.removeProperty('clip-path')
  }
}

function offsetWithin(element: HTMLElement, parent: HTMLElement) {
  const from = parent.getBoundingClientRect()
  const to = element.getBoundingClientRect()
  const scaleX = parent.offsetWidth > 0 ? from.width / parent.offsetWidth || 1 : 1
  const scaleY = parent.offsetHeight > 0 ? from.height / parent.offsetHeight || 1 : 1
  return {
    x: (to.left - from.left) / scaleX - parent.clientLeft + parent.scrollLeft,
    y: (to.top - from.top) / scaleY - parent.clientTop + parent.scrollTop,
  }
}

export interface InlineCompletionApi {
  readonly controller: InlineCompletionController
}

const controllers = new WeakMap<object, InlineCompletionController>()
const apiOf = (part: PartContext) => part.api as InlineCompletionApi

const GHOST_STYLE =
  'position:absolute;margin:0;border:0;padding:0;overflow:hidden;pointer-events:none;' +
  'user-select:none;-webkit-user-select:none'

export const inlineCompletionPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'inline-completion',
  options: inlineCompletionOptions,
  state: () => ({ shown: '', pending: false, acceptText: false }),
  api: (context): InlineCompletionApi => {
    const controller = getOrCreate(
      controllers,
      context.instance,
      () => new InlineCompletionController(context as unknown as RootContext),
    )
    context.own(() => controller.dispose())
    return { controller }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-suggestion': (state) => on(shownOf(state)),
        'data-pending': (state) => on(state.pending),
        'data-disabled': (_, options) => on(options.disabled),
        style: 'position:relative',
      },
      bind: (el, part) => apiOf(part).controller.attachRoot(el as HTMLElement),
      state: (state, options) => ({
        suggestion: shownOf(state),
        pending: state.pending,
        disabled: options.disabled,
      }),
    }),
    ghost: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-suggestion': (state) => on(shownOf(state)),
        style: GHOST_STYLE,
      },
      bind: (el, part) => apiOf(part).controller.attachGhost(el as HTMLElement),
      state: (state) => ({ suggestion: shownOf(state) }),
    }),
    accept: slot({
      props: {
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        type: 'button',
        tabindex: '-1',
        hidden: (state) => on(!shownOf(state)),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-label': (state, options, props) =>
          props['aria-labelledby'] != null || state.acceptText
            ? undefined
            : getInlineCompletionLabels(options.labels).accept || undefined,
        'data-suggestion': (state) => on(shownOf(state)),
      },
      on: {
        click: (event, part) =>
          apiOf(part).controller.accept('all', REASONS.acceptPress, toNativeEvent(event), part.el),
        pointerdown: (event, part) => apiOf(part).controller.keepFocus(event),
        mousedown: (event, part) => apiOf(part).controller.keepFocus(event),
      },
      bind: (el, part) => apiOf(part).controller.attachAccept(el as HTMLElement),
      state: (state) => ({ suggestion: shownOf(state) }),
    }),
    keyHint: slot({
      present: (state, options) => inlineCompletionKeyHint(state, options) !== '',
      attrs: { style: visuallyHiddenCssText },
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: visuallyHiddenCssText,
      },
      bind: (el, part) => apiOf(part).controller.attachStatus(el as HTMLElement),
    }),
  }),
})

export const inlineCompletionTags = {
  root: 'div',
  ghost: 'div',
  accept: 'button',
  keyHint: 'span',
  status: 'span',
} as const

const base = textareaAutosizePrimitive.definition

const inlineCompletionInputOptions = /* @__PURE__ */ defineOptions({
  ...base.options,
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  // The element is not known before it is bound, so a renderer that knows it says it.
  multiline: /* @__PURE__ */ opt.boolean({ internal: true, default: true }),
})

type RootLink = Linked<typeof inlineCompletionPrimitive>
interface InputView {
  readonly root: RootLink | undefined
  readonly value?: unknown
}

const completionOf = (link: RootLink | undefined) =>
  (link?.instance.api as InlineCompletionApi | undefined)?.controller
export const isInlineCompletionShown = (link: RootLink | undefined) =>
  link ? shownOf(link.state as unknown as InlineCompletionView) : false

type BaseSlot = {
  attrs: Record<string, (state: unknown, options: unknown) => string | undefined>
  bind: (el: Element, part: PartContext) => void | (() => void)
  state: (state: unknown, options: unknown, props: unknown) => object
}

const inlineCompletionInputDefinition = /* @__PURE__ */ definePrimitive({
  name: 'inline-completion-input',
  options: inlineCompletionInputOptions,
  uses: base.uses as never,
  state: (options) => ({
    ...(base.state!(options as never) as { initialRows: number }),
    single: false,
    root: {
      ...linked<typeof inlineCompletionPrimitive>(),
      initial: (options as { root?: AnyInstance }).root,
    } as unknown as ReturnType<typeof linked<typeof inlineCompletionPrimitive>>,
  }),
  api: ((context: RootContext) => ({
    ...(base.api!(context as never) as object),
    setSingle: () => context.set('single', true),
  })) as never,
  slots: (slot) => {
    const own = (base.slots!(slot as never) as { root: BaseSlot }).root
    return {
      root: slot({
        attrs: {
          ...(own.attrs as Record<string, never>),
          rows: (state: { single: boolean }, options: { multiline: boolean }) =>
            options.multiline && !state.single ? own.attrs.rows!(state, options) : undefined,
          writingsuggestions: 'false',
          'data-suggestion': (state: InputView) => on(isInlineCompletionShown(state.root)),
        },
        on: {
          keydown: (event, part) =>
            completionOf((part.state as InputView).root)?.keydown(event, part.el),
        },
        bind: (el, part) => {
          const sized = el.tagName === 'TEXTAREA'
          const release = sized ? own.bind(el, part) : undefined
          const {
            controller: sizing,
            instance,
            setSingle,
          } = part.api as {
            controller: TextareaAutosizeController
            instance: AnyInstance
            setSingle(): void
          }
          if (!sized) setSingle()
          const completion = completionOf((part.state as InputView).root)
          const detach = completion?.attachInput(el as TextControlElement, sized ? sizing : null)
          const stop = instance.watch((tracker) => {
            void (instance.view(tracker).state as InputView).value
            void (instance.view(tracker).options as { value?: unknown }).value
            completion?.valueChanged()
          })
          return () => {
            stop()
            detach?.()
            release?.()
          }
        },
        state: (state: InputView, options: unknown) => ({
          ...own.state(state, options, {}),
          suggestion: isInlineCompletionShown(state.root),
        }),
      }),
    }
  },
})

// The cast to `never` of `uses` leaves the types of the definition `never`.
export const inlineCompletionInputPrimitive = inlineCompletionInputDefinition as Primitive<
  typeof inlineCompletionInputOptions & PrimitiveOptions<typeof textareaAutosizePrimitive>,
  never,
  never,
  never
>

export const inlineCompletionInputTags = { root: 'textarea' } as const

const SHOWN = { 'data-suggestion': 'Present while a suggestion is shown.' }

const caretVariable = (description: string) => ({ description, type: 'length' })

const createInlineCompletionDocs = () => ({
  component: 'InlineCompletion',
  source: 'packages/ui-dom/src/inline-completion.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'InlineCompletionRoot',
      description:
        'Offers a continuation of the text in the field inside it: an `InlineCompletion.Input` or a\n`PromptInput.Input`. Renders a `<div>` element.',
      options: true,
      props: {
        defaultSuggestion: {
          description: 'The text offered when the component is initially rendered.',
        },
        onSuggestionChange: {
          type: '((suggestion: string, eventDetails: InlineCompletionRootSuggestionChangeEventDetails) => void)',
          description:
            'Event handler called when the suggestion changes: a new one arrived, the part of it that was\ntyped or accepted is gone, or it no longer applies and is empty.',
        },
        suggestionAction: {
          type: '((request: InlineCompletionRequest, details: { signal: AbortSignal }) => string | Promise<string>)',
        },
        onAccept: {
          type: '((text: string, eventDetails: InlineCompletionRootAcceptEventDetails) => void)',
        },
        onDismiss: {
          type: '((eventDetails: InlineCompletionRootDismissEventDetails) => void)',
        },
        labels: { type: 'Partial<InlineCompletionLabels>' },
        actionsRef: { type: 'React.RefObject<InlineCompletionRootActions | null>' },
      },
      attributes: {
        ...SHOWN,
        'data-pending': 'Present while `suggestionAction` runs.',
        'data-disabled': 'Present when suggestions are off.',
      },
      cssVariables: {
        [INLINE_COMPLETION_CARET_X]: caretVariable(
          'The horizontal place of the caret in the Root, while a suggestion is shown.',
        ),
        [INLINE_COMPLETION_CARET_Y]: caretVariable(
          'The top of the caret in the Root, while a suggestion is shown.',
        ),
        [INLINE_COMPLETION_CARET_HEIGHT]: caretVariable(
          'The height of the caret, while a suggestion is shown.',
        ),
      },
    },
    Input: {
      slot: 'root',
      primitive: inlineCompletionInputPrimitive,
      export: 'InlineCompletionInput',
      description:
        'The text field: a textarea that grows with its text and the suggestion between `minRows` and\n`maxRows`, and works with Field. Render an `<input>` in its place for a single line.\nRenders a `<textarea>` element.',
      options: true,
      attributes: {
        ...SHOWN,
        'data-disabled': 'Present when the field is disabled.',
        'data-touched': 'Present when the field has been touched (inside Field.Root).',
        'data-dirty': 'Present when the value has changed (inside Field.Root).',
        'data-filled': 'Present when the field is filled (inside Field.Root).',
        'data-focused': 'Present when the field is focused (inside Field.Root).',
        'data-valid': 'Present when the field is in a valid state (inside Field.Root).',
        'data-invalid': 'Present when the field is in an invalid state (inside Field.Root).',
      },
    },
    Ghost: {
      slot: 'ghost',
      export: 'InlineCompletionGhost',
      description:
        'The suggestion, drawn after the caret in the text style of the field and hidden from assistive\ntechnology, which hears it from the Root. Give it a color.\nRenders a `<div>` element.',
      attributes: SHOWN,
    },
    Accept: {
      slot: 'accept',
      export: 'InlineCompletionAccept',
      description:
        'Accepts the whole suggestion, for a touch screen, whose keyboard has no Tab. Hidden without a\nsuggestion and left out of the tab order.\nRenders a `<button>` element.',
      attributes: SHOWN,
    },
  },
})

export const inlineCompletionDocs = /* @__PURE__ */ createInlineCompletionDocs()

export const inlineCompletionSamples = {
  suggestion: [undefined, ' world'],
}

export const inlineCompletionTree: PartTree = {
  component: 'InlineCompletion',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Input', props: { 'aria-label': 'Reply', defaultValue: 'Hello' } },
      { part: 'Ghost' },
      { part: 'Accept', children: ['Accept'] },
    ],
  },
}
