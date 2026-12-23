/**
 * The `hiddenInput` and `fieldControl` capabilities on web (02 · Web Components): a control's root
 * is a form-associated custom element. The capability's input slots are bound to inputs that are
 * never in the document; their value, checkedness and validity reach the form through the root's
 * `ElementInternals`, so the page has no hidden input. The Field side is dom's `FieldControlLink`,
 * given the Field, Form and labelable scope the root sits in (`contextOf`).
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { FieldControlLink, fieldValueChanged } from '@hamur/ui-dom/primitive/fieldControl'
import { flushFormReset, heldForms } from '@hamur/ui-dom/form-reset'
import { Timeout } from '@hamur/ui-dom/popups/timeout'
import { authoredAttributes, defineParts, writtenOf } from './primitive'
import type { DefineOptions } from './primitive'
import type {
  FieldControlInput,
  FieldControlParams,
  FieldLike,
  LabelableLike,
} from '@hamur/ui-dom/primitive/fieldControl'

type Listener = (event: Event) => void

/**
 * What a part provides to the parts and roots inside it, by key (a Field's scope, a Form), read
 * with `contextOf`. `subscribe` calls back when the value changes.
 */
export interface Provided {
  readonly value: unknown
  subscribe(listener: () => void): () => void
}

const provided = new WeakMap<Element, Map<string, Provided>>()

interface Waiter {
  readonly element: Element
  attach(context: Provided): void
}

const waiting = new Map<string, Set<Waiter>>()

/** Provides `value` under `key` to the elements inside `element`; returns the removal. */
export function provide(element: Element, key: string, value: Provided) {
  let map = provided.get(element)
  if (!map) provided.set(element, (map = new Map()))
  map.set(key, value)
  for (const waiter of waiting.get(key) ?? [])
    if (contextOf(waiter.element, key) === value) waiter.attach(value)
  return () => {
    if (map.get(key) === value) map.delete(key)
  }
}

/** The nearest ancestor's (or the element's own) value under `key`, across shadow roots. */
export function contextOf(element: Element, key: string, self = false): Provided | undefined {
  let node: Node | null = self ? element : parentOf(element)
  while (node) {
    const found = node.nodeType === 1 ? provided.get(node as Element)?.get(key) : undefined
    if (found) return found
    node = parentOf(node)
  }
  return undefined
}

/**
 * Calls `listener` when the context of `key` around `element` changes. A context provided after
 * `element` binds (a wrapper whose `<form>` child came later) is followed from then on, and
 * `listener` runs once as it is found.
 */
export function followContext(element: Element, key: string, listener: () => void) {
  const found = contextOf(element, key)
  if (found) return found.subscribe(listener)
  let stop: (() => void) | undefined
  let set = waiting.get(key)
  if (!set) waiting.set(key, (set = new Set()))
  const waiters = set
  const waiter: Waiter = {
    element,
    attach(context) {
      waiters.delete(waiter)
      stop = context.subscribe(listener)
      listener()
    },
  }
  waiters.add(waiter)
  return () => {
    waiters.delete(waiter)
    stop?.()
  }
}

const attributeChanged = (record: MutationRecord) =>
  record.oldValue !== (record.target as Element).getAttribute(record.attributeName!)

const parentOf = (node: Node): Node | null =>
  node.parentNode?.nodeType === 11
    ? ((node.parentNode as ShadowRoot).host ?? node.parentNode)
    : node.parentNode

/** The keys of the Field, Form and labelable scope contexts. */
export const FIELD = 'field'
export const FORM = 'form'
export const LABELABLE = 'labelable'
export const FIELDSET = 'fieldset'

/** A control's Field outside one, as a framework's default Field context. */
export const DEFAULT_FIELD = {
  disabled: undefined,
  name: undefined,
  state: { valid: null, touched: false, dirty: false, filled: false, focused: false },
  validityData: { initialValue: null },
  validationMode: 'onSubmit',
  focusOwnerRef: { current: undefined },
  validation: {
    change() {},
    commit() {},
    inputRef: { current: null },
    getInputControl: () => null,
    registeredInputs: new Map(),
  },
  registerFieldControl() {},
  setFocused() {},
  setFilled() {},
  setDirty() {},
  setTouched() {},
}

/** A control's labelable scope outside a Field. */
export const DEFAULT_LABELABLE: LabelableLike = {
  controlId: undefined,
  labelId: undefined,
  registerControlId: undefined,
  resetControlId() {},
  getDescriptionProps: (props) => props,
}

const DEFAULT_FORM: FieldControlInput['form'] = { clearErrors() {} }

/** What a detached input reads from the root it stands in for, as the five's input is placed. */
const STAND_IN = ['parentElement', 'nextElementSibling', 'labels', 'form'] as const

/**
 * An input a capability slot binds, never in the document. It stands in for the root in the
 * five's lookups (its form, its labels, its place in the tree) and takes focus for it. A click on
 * it toggles a checkbox or radio, but an input that is not connected fires no `input` or
 * `change`: they are fired here.
 */
interface RadioSet {
  readonly box: HTMLElement
  readonly members: Set<FormControl>
}

const radioSets = new WeakMap<object, Map<string, RadioSet>>()

/** The detached element that holds the inputs of the radios named `name` in `owner`. */
function radioSet(owner: object, name: string, document: Document) {
  let byName = radioSets.get(owner)
  if (!byName) radioSets.set(owner, (byName = new Map()))
  let set = byName.get(name)
  if (!set) byName.set(name, (set = { box: document.createElement('div'), members: new Set() }))
  return set
}

export function detachedInput(
  root: HTMLElement,
  refresh: () => void,
  tag: 'input' | 'textarea' = 'input',
) {
  const document = root.ownerDocument
  // A textarea is read and validated as the input is, and keeps line breaks.
  const input = document.createElement(tag) as HTMLInputElement
  if (tag === 'textarea') {
    // The renderer writes a `value` attribute, which a textarea ignores.
    const set = input.setAttribute.bind(input)
    input.setAttribute = (name, value) =>
      name === 'value' ? void (input.value = value) : set(name, value)
  }
  let reading = false
  for (const key of STAND_IN)
    Object.defineProperty(input, key, {
      get: () => {
        // A form read in the change that set the value (an auto-submit) gets the new value; a read
        // by the render that refresh runs (a Rating's reset listener) does not render again.
        if (key === 'form' && !reading) {
          reading = true
          try {
            refresh()
          } finally {
            reading = false
          }
        }
        return (root as unknown as Record<string, unknown>)[key]
      },
    })
  input.getRootNode = (options) => root.getRootNode(options)
  input.closest = ((selector: string) => root.closest(selector)) as typeof input.closest
  const matches = input.matches.bind(input)
  // A disabled `<fieldset>` around the root disables the input it stands for.
  input.matches = ((selector: string) =>
    matches(selector) ||
    (selector === ':disabled' && root.matches(':disabled'))) as typeof input.matches
  const hasAttribute = input.hasAttribute.bind(input)
  input.hasAttribute = (name) => (name === 'form' ? root.hasAttribute(name) : hasAttribute(name))
  input.focus = (options) => root.focus(options)
  const dispatch = input.dispatchEvent.bind(input)
  input.dispatchEvent = (event) => {
    const was = input.checked
    const result = dispatch(event)
    if (event.type === 'click' && !input.isConnected && input.checked !== was) {
      dispatch(new Event('input', { bubbles: true, composed: true }))
      dispatch(new Event('change', { bubbles: true }))
    }
    return result
  }
  const view = document.defaultView as Window & typeof globalThis
  input.click = () => {
    input.dispatchEvent(
      new view.PointerEvent('click', { bubbles: true, cancelable: true, composed: true }),
    )
  }
  return input
}

/** A root's binding of one slot to an element, as the renderer makes it. */
export type BindSlot = (
  slot: string,
  target: HTMLElement,
  rendered: () => void,
) => (() => void) & { readonly refresh: () => void }

/**
 * A control's root: binds the hidden input slots to detached inputs and writes their form value
 * and validity to `internals`; links the instance to its Field.
 */
export class FormControl {
  /** The slots a control without `hiddenInput` keeps out of the document (`listForm`). */
  static hidden: readonly string[] | undefined
  /** The control puts its value back on a form reset itself (a tree's controller): the root resets no key. */
  static ownReset = false
  /** Controlled keys left for the root after the controller resets its value. */
  static resetKeys: readonly string[] = []
  readonly inputs = new Map<string, HTMLInputElement>()
  private readonly link: FieldControlLink | undefined
  private latest: FieldControlParams | undefined
  /** A native control's value at its last blur, while a write in the same task can normalize it. */
  private blurValue: string | undefined
  private readonly blurTimeout = new Timeout()
  /** The control's `id` as the author wrote it, not the one the part wrote (the scope's). */
  private authorId: string | undefined
  private refField: unknown
  protected releaseRef: (() => void) | undefined
  private queued = false
  private radios: RadioSet | undefined
  /** The `form` attribute this control wrote on its root. */
  private formOwner: string | null = null

  constructor(
    protected readonly element: HTMLElement,
    /** The control's element: the root itself, or the native control it wraps (an Input's). */
    private readonly target: () => HTMLElement,
    protected readonly instance: AnyInstance,
    private readonly internals: ElementInternals | undefined,
    private readonly id: string,
    /** The restore state: the controlled values, as `formStateRestoreCallback` gets them back. */
    private readonly state: () => string,
    linked = true,
  ) {
    if (linked && (instance.primitive.capabilities as Record<string, unknown>).fieldControl)
      this.link = new FieldControlLink(instance)
  }

  /** The input the Field validates and the form reads the validity of. */
  protected main = 'input'

  /** The element of the detached inputs. */
  protected tag: 'input' | 'textarea' = 'input'

  protected slots() {
    return (this.capabilities.hiddenInput?.slots ?? []) as string[]
  }

  protected also(_: (() => void)[]) {}

  protected entries(): readonly (readonly [string, string | File])[] {
    return []
  }

  private get capabilities() {
    return this.instance.primitive.capabilities as Record<string, any>
  }

  /** Binds the inputs and follows the Field; returns the undo. */
  bind(bindSlot: BindSlot) {
    const cleanups: (() => void)[] = []
    for (const slot of this.slots()) {
      let refresh: (() => void) | undefined
      const input = detachedInput(this.element, () => refresh?.(), this.tag)
      this.inputs.set(slot, input)
      const unbind = bindSlot(slot, input, () => this.syncForm())
      refresh = unbind.refresh
      cleanups.push(unbind)
    }
    this.also(cleanups)
    if (this.link) {
      for (const key of [FIELD, FORM, LABELABLE])
        cleanups.push(followContext(this.element, key, this.schedule))
      cleanups.push(
        this.instance.watch((tracker) => {
          const { state, options } = this.instance.view(tracker)
          this.capabilities.fieldControl.value(state, options)
          void (options as { name?: unknown; disabled?: unknown; id?: unknown }).name
          void (options as { disabled?: unknown }).disabled
          void (options as { id?: unknown }).id
          this.schedule()
        }),
      )
      const native = this.capabilities.fieldControl.nativeValue as string | undefined
      if (native) {
        cleanups.push(
          this.instance.watch((tracker) => {
            this.written((this.instance.view(tracker).state as Record<string, unknown>)[native])
          }),
          this.blurTimeout.clear,
        )
      }
      // The author's `aria-label` decides whether a label names the control; a native control's
      // `value` attribute is its default value, which fills it while the user has not edited it.
      const observer = new MutationObserver((records) => {
        if (records.some(attributeChanged)) this.schedule()
      })
      observer.observe(this.target(), {
        attributes: true,
        attributeOldValue: true,
        attributeFilter: native ? ['aria-label', 'value'] : ['aria-label'],
      })
      cleanups.push(() => observer.disconnect())
      this.sync()
      cleanups.push(() => {
        this.releaseRef?.()
        this.releaseRef = this.refField = this.latest = undefined
        this.link!.dispose()
      })
    }
    return () => {
      for (let index = cleanups.length - 1; index >= 0; index -= 1) cleanups[index]()
      this.leaveRadios()
      this.inputs.clear()
    }
  }

  /** The handlers the control slot's element gets, after the author's (rule 9). */
  listeners(): Record<string, Listener> {
    const link = this.link
    if (!link) return {}
    const own =
      (run: Listener): Listener =>
      (event) => {
        if (!(event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented) run(event)
      }
    const listeners: Record<string, Listener> = {
      focus: own(() => link.focused(true)),
      blur: own(() => link.blurred()),
    }
    if (this.capabilities.fieldControl.nativeValue !== undefined) {
      listeners.blur = own(() => {
        link.blurred()
        this.blurValue = this.nativeInput()?.value
        this.blurTimeout.start(0, () => (this.blurValue = undefined))
      })
      listeners.input = own((event) => link.changed(event))
      listeners.keydown = own((event) => link.keydown(event as KeyboardEvent))
    }
    return listeners
  }

  private nativeInput() {
    return (this.instance.state as { inputElement?: HTMLInputElement }).inputElement
  }

  /**
   * A native control's value written by property (`input.value`, the five's controlled value): the
   * element shows it and the Field takes it as a change, and a write in the task of a blur (a
   * normalization) is validated in the `onBlur` mode, as the five's controlled blur.
   */
  private written(value: unknown) {
    const input = this.nativeInput()
    const latest = this.latest
    const text = value == null ? '' : String(value)
    if (!input || !latest || input.value === text) return
    input.value = text
    const { field } = latest
    field.setFilled(text !== '')
    fieldValueChanged(this.instance, latest, latest.name, text)
    const blurred = this.blurValue
    if (
      blurred !== undefined &&
      text !== blurred &&
      text !== (field.validityData.initialValue ?? '') &&
      field.validationMode === 'onBlur'
    )
      field.validation.commit(text)
  }

  private readonly schedule = () => {
    if (this.queued) return
    this.queued = true
    queueMicrotask(() => {
      this.queued = false
      if (!this.instance.destroyed) this.sync()
    })
  }

  /** Reads the Field, Form and labelable scope and runs the link's render and commit steps. */
  sync() {
    const link = this.link
    if (!link) return
    const { element, instance } = this
    const target = this.target()
    const { options, state } = instance
    const option = options as Record<string, unknown>
    const field = (contextOf(element, FIELD)?.value as FieldLike | undefined) ?? DEFAULT_FIELD
    const id = target.getAttribute('id')
    if (id !== (writtenOf(target)?.get('id') ?? null)) this.authorId = id || undefined
    this.latest = link.prepare({
      value: this.capabilities.fieldControl.value(state, options),
      id: this.id,
      controlId: (option.id as string | undefined) || this.authorId,
      name: option.name as string | undefined,
      disabled: option.disabled,
      labelledBy: authoredAttributes(target).get('aria-labelledby'),
      ariaLabel: target.getAttribute('aria-label') ?? undefined,
      field,
      form:
        (contextOf(element, FORM)?.value as FieldControlInput['form'] | undefined) ?? DEFAULT_FORM,
      labelable:
        (contextOf(element, LABELABLE)?.value as LabelableLike | undefined) ?? DEFAULT_LABELABLE,
    })
    if (field !== this.refField) this.holdInputRef(field)
    link.write(this.latest)
    link.sync(this.latest)
  }

  /** The Field validates this input: the hidden one, or a native control's own element. */
  protected holdInputRef(field: FieldLike | typeof DEFAULT_FIELD) {
    this.releaseRef?.()
    this.refField = field
    if (field === DEFAULT_FIELD) return
    const input =
      this.inputs.get(this.main) ??
      (this.instance.state as { inputElement?: HTMLInputElement }).inputElement
    const ref = field.validation.inputRef
    if (!ref || !input) return
    ref.current = input
    this.releaseRef = () => {
      if (ref.current === input) ref.current = null
    }
  }

  /** Whether a Save Bar resets the form's controls. */
  get held() {
    const form = this.internals?.form
    return Boolean(form && heldForms.has(form))
  }

  /** The keys the element still has to reset, when the control resets the others itself. */
  reset() {
    const { ownReset, resetKeys } = this.constructor as typeof FormControl
    const isReset = [this.element, ...this.inputs.values()].some(flushFormReset)
    if (isReset) this.syncForm()
    return isReset || ownReset ? resetKeys : undefined
  }

  /** The submitted entries, the restore state and the validity of the inputs. */
  syncForm(state = this.state()) {
    const { internals } = this
    if (!internals) return
    const data = new FormData()
    for (const input of this.inputs.values()) {
      if (!input.name || input.disabled) continue
      if ((input.type === 'checkbox' || input.type === 'radio') && !input.checked) continue
      data.append(input.name, input.value)
    }
    for (const [name, value] of this.entries()) data.append(name, value)
    const input = this.inputs.get(this.main)
    if (input) this.syncFormOwner(input)
    internals.setFormValue(data, state)
    if (!input) return
    if (input.type === 'radio') this.joinRadios(input)
    this.syncValidity(input)
    for (const member of this.radios?.members ?? [])
      if (member !== this) member.syncValidity(member.inputs.get(member.main))
  }

  /**
   * The `form` the five give the hidden input (a RadioGroup's) is the root's form owner: the
   * root's own `form` attribute, unless the author wrote one.
   */
  private syncFormOwner(input: HTMLInputElement) {
    const { element } = this
    const next = input.getAttribute('form')
    const current = element.getAttribute('form')
    if (current !== null && current !== this.formOwner) return
    this.formOwner = next
    if (next === current) return
    if (next === null) element.removeAttribute('form')
    else element.setAttribute('form', next)
  }

  /**
   * A radio's input joins the detached inputs of the other radios of its name and form owner, so
   * `valueMissing` is the group's, as in the five, where the hidden inputs share the document.
   */
  private joinRadios(input: HTMLInputElement) {
    const owner: object = this.internals?.form ?? this.element.getRootNode()
    const next = input.name ? radioSet(owner, input.name, this.element.ownerDocument) : undefined
    if (next === this.radios) return
    this.leaveRadios()
    if (!next) return
    next.box.append(input)
    next.members.add(this)
    this.radios = next
  }

  leaveRadios() {
    const radios = this.radios
    if (!radios) return
    this.radios = undefined
    radios.members.delete(this)
    const input = this.inputs.get(this.main)
    if (input?.parentNode === radios.box) input.remove()
    for (const member of radios.members) member.syncValidity(member.inputs.get(member.main))
  }

  syncValidity(input: HTMLInputElement | undefined) {
    const { internals } = this
    if (!internals || !input) return
    const flags: Record<string, boolean> = {}
    let invalid = false
    for (const key in ValidityState.prototype) {
      if (key !== 'valid' && input.validity[key as keyof ValidityState]) {
        flags[key] = true
        invalid = true
      }
    }
    // A control whose Field input is a descendant (an OTP field's first input) is focused there
    // when the form reports it invalid, as the five's hidden input moves focus to it.
    const { inputElement } = this.instance.state as { inputElement?: HTMLElement }
    const anchor =
      invalid &&
      inputElement &&
      inputElement !== this.element &&
      this.element.contains(inputElement)
        ? inputElement
        : undefined
    internals.setValidity(flags, invalid ? input.validationMessage || 'Invalid' : '', anchor)
  }
}

/** `defineParts` for a control: its root is form-associated and linked to its Field. */
export const defineControl: typeof defineParts = (primitive, tags, options?: DefineOptions) =>
  defineParts(primitive, tags, { form: FormControl, ...options })
