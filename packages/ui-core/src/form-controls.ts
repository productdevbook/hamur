import { defaultKey } from './primitive/options'
import type { OptionDescriptor } from './primitive/options'
import type { AnyInstance } from './primitive/types'

interface FieldCapability {
  readonly nativeValue?: string | undefined
  readonly formReset?: boolean | string | undefined
  readonly grouped?: ((state: unknown) => boolean) | undefined
}

type Values = Record<string, unknown>
type ChangeKey = (
  key: string,
  value: unknown,
  change: { reason: string; event?: Event | undefined; automatic: 'reset' },
) => void

interface Reset {
  /** What each control of the form held once the browser had reset it. */
  readonly values: Map<AnyInstance, unknown>
  /** The controls that reset themselves. */
  readonly commits: (() => void)[]
}

export type FormResetListener = (form: HTMLFormElement, event: Event) => void
export type FormControlChangeListener = (form: HTMLFormElement) => void

const controls = new Map<AnyInstance, HTMLElement>()
const instances = new WeakMap<Element, AnyInstance>()
const initials = new WeakMap<AnyInstance, { readonly value: unknown }>()
const saved = new WeakMap<AnyInstance, { readonly value: unknown }>()
const ownResets = new WeakSet<AnyInstance>()
let latest: Reset | undefined
const pending = new WeakMap<Event, Reset>()
const written = new WeakMap<AnyInstance, unknown>()
const resetListeners = new Set<FormResetListener>()
const changeListeners = new Set<FormControlChangeListener>()
const roots = new Map<Node, { count: number; stop: () => void }>()

const capabilityOf = (instance: AnyInstance) =>
  (instance.primitive.capabilities as { fieldControl?: FieldCapability }).fieldControl ?? {}

const inputOf = (instance: AnyInstance) =>
  (instance.state as { inputElement?: HTMLInputElement }).inputElement

export function getOwnerForm(element: Element | null | undefined): HTMLFormElement | null {
  let current = element
  while (current) {
    const { form } = current as { form?: unknown }
    if ((form as Node | null | undefined)?.nodeType === 1) return form as HTMLFormElement
    // Vue gives a teleported part's comment node.
    const closest = current.closest?.('form')
    if (closest) return closest
    current = (current.getRootNode() as ShadowRoot).host
  }
  return null
}

function formOf(instance: AnyInstance, element: Element) {
  const { form } = instance.options as { form?: unknown }
  const root = element.getRootNode() as Document | ShadowRoot
  const named = typeof form === 'string' && form ? root.getElementById?.(form) : null
  return inputOf(instance)?.form ?? (named as HTMLFormElement | null) ?? getOwnerForm(element)
}

const isNative = (instance: AnyInstance) =>
  capabilityOf(instance).nativeValue !== undefined &&
  (instance.options as Values).value === undefined

function keyOf(instance: AnyInstance) {
  // No script can put a file back.
  if (inputOf(instance)?.type === 'file' && isNative(instance)) return undefined
  const options = instance.primitive.options as Record<string, OptionDescriptor | undefined>
  return ['checked', 'value'].find((key) => options[key]?.controlled)
}

function read(instance: AnyInstance, key = keyOf(instance)) {
  if (!key) return undefined
  const native = isNative(instance) && inputOf(instance)
  return native ? native.value : (instance.state as Values)[key]
}

const isSame = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((item, index) => Object.is(item, b[index])))

/**
 * Whether nothing wrote the value of a text control, or checked it, since its form was reset: it
 * then follows its default. A clone has the same value and still follows, so it is the one tried.
 */
export function isAsReset(input: HTMLInputElement | HTMLTextAreaElement) {
  const copy = input.cloneNode() as HTMLInputElement
  if (copy.type === 'checkbox' || copy.type === 'radio') {
    copy.defaultChecked = !copy.checked
    return copy.checked === copy.defaultChecked
  }
  copy.setAttribute('type', 'text')
  copy.defaultValue = `${copy.value}.`
  return copy.value === copy.defaultValue
}

function isUntouched(instance: AnyInstance, value: unknown) {
  const native = isNative(instance) && inputOf(instance)
  return native ? isAsReset(native) : isSame(read(instance), value)
}

function put(instance: AnyInstance, key: string, value: unknown, event: Event) {
  const { pending: isPending } = instance.state as { pending?: boolean }
  if (isSame(read(instance, key), value) && !isPending) return
  const native = isNative(instance) && inputOf(instance)
  if (native) native.value = value as string
  else writeReset(instance, key, value, event)
}

/** Writes the value a reset gives a control: no change action runs and the app's errors stay. */
export function writeReset(instance: AnyInstance, key: string, value: unknown, event?: Event) {
  written.set(instance, value)
  const { '~change': change } = instance.api as { '~change': ChangeKey }
  change(key, value, { reason: 'none', event, automatic: 'reset' })
  if (!isSame(read(instance, key), value)) written.delete(instance)
}

/** Whether a reset wrote `value`, asked once: the errors the app gave the field stay then. */
export function isResetValue(instance: AnyInstance, value: unknown) {
  const isReset = written.has(instance) && isSame(written.get(instance), value)
  written.delete(instance)
  return isReset
}

function restore(instance: AnyInstance, event: Event) {
  const { grouped, formReset } = capabilityOf(instance)
  const key = keyOf(instance)
  const options = instance.options as Values
  // A controlled value is the app's to reset.
  if (!key || options[key] !== undefined || grouped?.(instance.state)) return
  const memory = saved.get(instance)
  if (!memory && (!formReset || ownResets.has(instance))) return
  const fallback = options[defaultKey(key)]
  put(
    instance,
    key,
    memory ? memory.value : fallback === undefined ? initials.get(instance)?.value : fallback,
    event,
  )
}

/**
 * The inputs a component writes keep what they show through the browser's reset: the component
 * resets its value, and renders nothing where that is the value it had.
 */
function keepOwnInputs(form: HTMLFormElement) {
  const own = Array.from(getFormControls(form)).filter(
    ([instance]) => capabilityOf(instance).formReset && !ownResets.has(instance),
  )
  const slots = own.map(([instance]) => `${instance.primitive.name}-`)
  const names = new Set(own.map(([, name]) => name))
  for (const input of Array.from(form.elements) as HTMLInputElement[]) {
    const slot = input.getAttribute('data-slot') ?? ''
    const isHidden =
      input.getAttribute('aria-hidden') === 'true' &&
      (names.has(input.name) || input.id.endsWith('-hidden-input'))
    if (input.localName !== 'input') continue
    if (!isHidden && !slots.some((name) => slot.startsWith(name))) continue
    if (input.type === 'checkbox' || input.type === 'radio') input.defaultChecked = input.checked
    else if (input.type !== 'file') input.defaultValue = input.value
  }
}

const within = (form: HTMLFormElement) =>
  Array.from(controls).flatMap(([instance, element]) =>
    formOf(instance, element) === form ? [instance] : [],
  )

function handleReset(event: Event) {
  const form = event.target as HTMLFormElement
  if (form.localName !== 'form') return
  const values = new Map(within(form).map((instance) => [instance, read(instance)]))
  const commits: Reset['commits'] = []
  keepOwnInputs(form)
  const reset = { values, commits }
  latest = reset
  pending.set(event, reset)
  // A listener that runs later can still prevent the reset.
  setTimeout(() => {
    if (latest === reset) latest = undefined
    if (event.defaultPrevented) return
    const own = Array.from(values).filter(([instance]) => controls.has(instance))
    const untouched = own.filter(([instance, value]) => isUntouched(instance, value))
    for (const commit of commits) commit()
    for (const [instance] of untouched) restore(instance, event)
    for (const listener of Array.from(resetListeners)) listener(form, event)
  })
}

/** A control that resets itself in a task of its own does it before the saved values are put back. */
export const joinFormReset = (event: Event, commit: () => void) =>
  void pending.get(event)?.commits.push(commit)

/** A control that resets itself as the browser resets the form (a custom element) has done so. */
export function noteFormReset(instance: AnyInstance) {
  if (latest?.values.has(instance)) latest.values.set(instance, read(instance))
}

function watchRoot(node: Node) {
  const root = node.getRootNode()
  const target = root.nodeType === 9 || (root as ShadowRoot).host ? root : node.ownerDocument!
  let entry = roots.get(target)
  if (!entry) {
    target.addEventListener('reset', handleReset, true)
    entry = { count: 0, stop: () => target.removeEventListener('reset', handleReset, true) }
    roots.set(target, entry)
  }
  const held = entry
  held.count += 1
  return () => {
    held.count -= 1
    if (held.count > 0) return
    held.stop()
    roots.delete(target)
  }
}

// Some renderers bind a part before its element is in the page, and so before it has its root.
function watchRootSoon(node: Node, isNeeded: () => unknown = () => true) {
  let stop: (() => void) | undefined
  let stopped = false
  queueMicrotask(() => {
    if (!stopped && isNeeded()) stop = watchRoot(node)
  })
  return () => {
    stopped = true
    stop?.()
  }
}

export function trackFormControl(instance: AnyInstance, element: HTMLElement) {
  controls.set(instance, element)
  instances.set(element, instance)
  const key = keyOf(instance)
  if (key && !initials.has(instance)) initials.set(instance, { value: read(instance, key) })
  // Its form can be rendered later when it is named.
  const stop = watchRootSoon(
    element,
    () => (instance.options as Values).form || formOf(instance, element),
  )
  return () => {
    stop()
    if (controls.get(instance) === element) controls.delete(instance)
  }
}

export const ownFormReset = (instance: AnyInstance) => void ownResets.add(instance)

export function isTrackedFormElement(element: Element) {
  const instance = instances.get(element)
  return instance !== undefined && isNative(instance)
}

/** What a reset puts back in a text control, whatever it holds now. */
export function getFormResetValue(input: HTMLInputElement | HTMLTextAreaElement) {
  const instance = instances.get(input)
  const memory = instance && saved.get(instance)
  if (memory) return memory.value as string
  return isAsReset(input) ? input.value : input.defaultValue
}

export function getFormControls(form: HTMLFormElement): Map<AnyInstance, string | undefined> {
  return new Map(
    within(form).map((instance) => {
      const { field } = instance.state as { field?: { name?: string } }
      return [instance, field?.name ?? (instance.options as { name?: string }).name]
    }),
  )
}

/** With `names`, only the controls submitted under one of them. */
export function captureFormControls(form: HTMLFormElement, names?: ReadonlySet<string>) {
  const captured = Array.from(getFormControls(form)).flatMap(([instance, name]) => {
    const isLeft = names && !(name && names.has(name))
    if (isLeft || !keyOf(instance) || capabilityOf(instance).grouped?.(instance.state)) return []
    return [{ instance, value: read(instance) }]
  })
  return () => {
    for (const { instance, value } of captured) saved.set(instance, { value })
  }
}

export function onFormReset(node: Node, listener: FormResetListener) {
  // Each call its own entry: two callers may pass one function.
  const own: FormResetListener = (form, event) => listener(form, event)
  resetListeners.add(own)
  const stop = watchRootSoon(node)
  return () => {
    resetListeners.delete(own)
    stop()
  }
}

export function notifyFormControlChange(instance: AnyInstance) {
  if (changeListeners.size === 0) return
  const element = controls.get(instance)
  const form = element && formOf(instance, element)
  if (form) for (const listener of Array.from(changeListeners)) listener(form)
}

export function onFormControlChange(listener: FormControlChangeListener) {
  const own: FormControlChangeListener = (form) => listener(form)
  changeListeners.add(own)
  return () => {
    changeListeners.delete(own)
  }
}
