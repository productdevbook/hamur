import { defaultKey } from './primitive/options'
import type { OptionDescriptor } from './primitive/options'
import type { AnyInstance } from './primitive/types'

interface FieldCapability {
  readonly nativeValue?: string | undefined
  readonly formReset?: boolean | undefined
  readonly grouped?: ((state: unknown) => boolean) | undefined
}

type Values = Record<string, unknown>
type ChangeKey = (key: string, value: unknown, change: { reason: string; event: Event }) => void

export type FormResetListener = (form: HTMLFormElement, event: Event) => void
export type FormControlChangeListener = (form: HTMLFormElement) => void

const controls = new Map<AnyInstance, HTMLElement>()
const initials = new WeakMap<AnyInstance, { readonly value: unknown }>()
const saved = new WeakMap<AnyInstance, { readonly value: unknown }>()
const ownResets = new WeakSet<AnyInstance>()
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
    const closest = current.closest('form')
    if (closest) return closest
    current = (current.getRootNode() as ShadowRoot).host
  }
  return null
}

const formOf = (instance: AnyInstance, element: Element) =>
  inputOf(instance)?.form ?? getOwnerForm(element)

const isNative = (instance: AnyInstance) =>
  capabilityOf(instance).nativeValue !== undefined &&
  (instance.options as Values).value === undefined

function keyOf(instance: AnyInstance) {
  const options = instance.primitive.options as Record<string, OptionDescriptor | undefined>
  return ['checked', 'value'].find((key) => options[key]?.controlled)
}

function read(instance: AnyInstance, key: string) {
  const native = isNative(instance) && inputOf(instance)
  return native ? native.value : (instance.state as Values)[key]
}

const isSame = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((item, index) => Object.is(item, b[index])))

function put(instance: AnyInstance, key: string, value: unknown, event: Event) {
  if (isSame(read(instance, key), value)) return
  const native = isNative(instance) && inputOf(instance)
  if (native) native.value = value as string
  else (instance.api as { '~change': ChangeKey })['~change'](key, value, { reason: 'none', event })
}

function restore(instance: AnyInstance, event: Event) {
  const { grouped, formReset } = capabilityOf(instance)
  const key = keyOf(instance)
  if (!key || grouped?.(instance.state)) return
  const memory = saved.get(instance)
  if (memory) {
    put(instance, key, memory.value, event)
    return
  }
  if (!formReset || ownResets.has(instance)) return
  const options = instance.options as Values
  const fallback = options[defaultKey(key)]
  // A controlled value without a default is the app's to reset.
  if (options[key] !== undefined && fallback === undefined) return
  put(instance, key, fallback === undefined ? initials.get(instance)?.value : fallback, event)
}

// The browser put the hidden input's default back, and no render follows when the state stayed.
function syncHiddenInput(instance: AnyInstance) {
  const input = inputOf(instance)
  if (!input || !(instance.primitive.capabilities as Values).hiddenInput) return
  const part = instance.part('input' as never)
  const attrs = part.evaluate(part.props as never).attrs as Record<string, string | undefined>
  if (input.type === 'checkbox' || input.type === 'radio') {
    input.checked = attrs.checked !== undefined
  } else if (attrs.value !== undefined && input.value !== attrs.value) {
    input.value = attrs.value
  }
}

const within = (form: HTMLFormElement) =>
  Array.from(controls).filter(([instance, element]) => formOf(instance, element) === form)

function handleReset(event: Event) {
  const form = event.target as HTMLFormElement
  // Twice: after the browser's reset, and after the controls that answer it in a task of their own.
  setTimeout(() =>
    setTimeout(() => {
      if (event.defaultPrevented) return
      const own = within(form)
      for (const [instance] of own) restore(instance, event)
      for (const [instance] of own) syncHiddenInput(instance)
      for (const listener of Array.from(resetListeners)) listener(form, event)
    }),
  )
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
function watchRootSoon(node: Node) {
  let stop: (() => void) | undefined
  let stopped = false
  queueMicrotask(() => {
    if (!stopped) stop = watchRoot(node)
  })
  return () => {
    stopped = true
    stop?.()
  }
}

export function trackFormControl(instance: AnyInstance, element: HTMLElement) {
  controls.set(instance, element)
  const key = keyOf(instance)
  if (key && !initials.has(instance)) initials.set(instance, { value: read(instance, key) })
  const stop = watchRootSoon(element)
  return () => {
    stop()
    if (controls.get(instance) === element) controls.delete(instance)
  }
}

export const ownFormReset = (instance: AnyInstance) => void ownResets.add(instance)

export function isTrackedFormElement(element: Element) {
  return Array.from(controls.keys()).some(
    (instance) => isNative(instance) && inputOf(instance) === element,
  )
}

export function captureFormControls(form: HTMLFormElement) {
  const captured = within(form).flatMap(([instance]) => {
    const key = keyOf(instance)
    if (!key || capabilityOf(instance).grouped?.(instance.state)) return []
    return [{ instance, value: read(instance, key) }]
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
