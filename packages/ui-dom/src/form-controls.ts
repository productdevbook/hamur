import { realm, watchInstances } from '@hamur/ui-core'
import type { AnyInstance, FieldValidityData } from '@hamur/ui-core'

type Values = Record<string, unknown>
type ChangeKey = (
  key: string,
  value: unknown,
  change: { reason: string; event?: Event | undefined; automatic: true },
) => void

interface Capability {
  readonly nativeValue?: string | undefined
  readonly grouped?: ((state: unknown) => boolean) | undefined
  readonly value: (state: unknown, options: unknown) => unknown
}

/** What a control's Field takes, whichever renderer made it. */
interface Field {
  setValidityData(update: (previous: FieldValidityData) => FieldValidityData): void
  setDirty(dirty: boolean): void
  setFilled(filled: boolean): void
  readonly focusOwnerRef: object
  readonly validation: {
    readonly inputRef: { readonly current: HTMLInputElement | null }
    change(value: unknown): void
  }
}

/** The value of a control's controlled key, and the one its Field registers. */
export interface ControlValue {
  readonly own: unknown
  readonly field: unknown
}

export interface NativeControl {
  readonly field: Field | undefined
  readonly isControlled: boolean
}

const capabilityOf = (instance: AnyInstance) =>
  (instance.primitive.capabilities as { fieldControl?: Capability }).fieldControl

const inputOf = (instance: AnyInstance) =>
  (instance.state as { inputElement?: HTMLInputElement }).inputElement

const contextOf = (field: AnyInstance) =>
  (field.api as unknown as { context(state: object, options: object): Field }).context(
    field.state,
    field.options,
  )

const getFields = () =>
  Array.from(realm.kept).flatMap((each) => (each.primitive.name === 'field' ? contextOf(each) : []))

/** The Field itself: some renderers give a control a view of it, without all of its setters. */
function fieldOf(instance: AnyInstance) {
  const { fieldScope } = instance.api as { fieldScope(): Field | undefined }
  const scope = fieldScope()
  return scope && getFields().find((field) => field.focusOwnerRef === scope.focusOwnerRef)
}

const keyOf = (instance: AnyInstance) =>
  ['checked', 'value'].find(
    (key) =>
      (instance.primitive.options as Record<string, { controlled?: unknown } | undefined>)[key]
        ?.controlled,
  )

export const isGrouped = (instance: AnyInstance) =>
  capabilityOf(instance)?.grouped?.(instance.state) ?? false

/** A control whose value is its instance's, not a native element's. */
const isComponent = (instance: AnyInstance) => {
  const capability = capabilityOf(instance)
  return Boolean(capability && !capability.nativeValue && keyOf(instance))
}

export const isSameValue = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((item, index) => Object.is(item, b[index])))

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

/** The components that are controls of `form`, each with the name it is submitted under. */
export function getFormControls(form: HTMLFormElement) {
  const controls = new Map<AnyInstance, string | undefined>()
  for (const { instance, el } of realm.parts.keys()) {
    if (controls.has(instance) || !isComponent(instance) || formOf(instance, el) !== form) continue
    const { field } = instance.state as { field?: { name?: string } }
    controls.set(instance, field?.name ?? (instance.options as { name?: string }).name)
  }
  return controls
}

/** The native controls a component renders (an Input), by their element. */
export function getNativeControls() {
  const controls = new Map<Element, NativeControl>()
  // Angular's Field.Control is a directive with no instance: its Field holds the input.
  for (const field of getFields()) {
    const input = field.validation.inputRef.current
    if (input) controls.set(input, { field, isControlled: false })
  }
  for (const instance of realm.kept) {
    const input = capabilityOf(instance)?.nativeValue && inputOf(instance)
    const isControlled = (instance.options as Values).value !== undefined
    if (input) controls.set(input, { field: fieldOf(instance), isControlled })
  }
  return controls
}

export const readControl = (instance: AnyInstance): ControlValue => ({
  own: (instance.state as Values)[keyOf(instance)!],
  field: capabilityOf(instance)!.value(instance.state, instance.options),
})

/** Makes `saved` what the Field compares its value with. */
export function setFieldBaseline(field: Field | undefined, saved: unknown, current: unknown) {
  field?.setValidityData((previous) =>
    previous.initialValue === saved ? previous : { ...previous, initialValue: saved },
  )
  field?.setDirty(!isSameValue(current ?? null, saved ?? null))
}

export const setControlBaseline = (instance: AnyInstance, saved: unknown) =>
  setFieldBaseline(fieldOf(instance), saved, readControl(instance).field)

/** After the browser reset a native control: its Field follows. */
export function followNativeReset(field: Field | undefined, value: string) {
  if (!field) return
  setFieldBaseline(field, value, value)
  field.setFilled(value !== '')
  let isInvalid = false
  field.setValidityData((data) => {
    isInvalid = data.state.valid === false
    return data
  })
  if (isInvalid) field.validation.change(value)
}

let isWriting = false

/** Puts `saved` back. A controlled value is the app's to reset. */
export function restoreControl(
  instance: AnyInstance,
  saved: unknown,
  event: Event,
  beforeWrite: (isReset: () => boolean) => void,
) {
  const key = keyOf(instance)!
  if ((instance.options as Values)[key] !== undefined) return
  const read = () => readControl(instance).own
  const write = () => {
    if (isSameValue(read(), saved)) return
    beforeWrite(() => isSameValue(read(), saved))
    const { '~change': change } = instance.api as { '~change': ChangeKey }
    isWriting = true
    try {
      change(key, saved, { reason: 'none', event, automatic: true })
    } finally {
      isWriting = false
    }
  }
  const requested = read()
  write()
  ;(instance.api as { syncText?(): void }).syncText?.()
  if (!(instance.state as { pending?: boolean }).pending) return
  // A change action still runs: its result writes the value once more.
  let stop: (() => void) | undefined
  stop = instance.watch((tracker) => {
    if ((instance.view(tracker).state as { pending?: boolean }).pending) return
    queueMicrotask(() => {
      stop?.()
      if (instance.destroyed) return
      const { actionError } = instance.state as { actionError?: unknown }
      if (actionError !== undefined || isSameValue(read(), requested)) write()
    })
  })
}

const mounted = new WeakMap<AnyInstance, ControlValue>()

/** What a control held when it was mounted, or when the first Save Bar was. */
export const getMountedValue = (instance: AnyInstance) => mounted.get(instance)

/** Calls back with its form when the value of a component changed, not for a value put back. */
export function watchFormControls(listener: (form: HTMLFormElement) => void) {
  const stops = new Map<AnyInstance, () => void>()
  const changed = (instance: AnyInstance) => {
    if (!stops.has(instance)) return
    for (const part of realm.parts.keys()) {
      const form = part.instance === instance && formOf(instance, part.el)
      if (form) {
        listener(form)
        return
      }
    }
  }
  const unwatch = watchInstances({
    kept(instance) {
      if (stops.has(instance) || !isComponent(instance)) return
      if (!mounted.has(instance)) mounted.set(instance, readControl(instance))
      let last: { readonly value: unknown } | undefined
      const stop = instance.watch((tracker) => {
        const { state, options } = instance.view(tracker)
        const value = capabilityOf(instance)!.value(state, options)
        const isChanged = last !== undefined && !Object.is(last.value, value)
        last = { value }
        if (isChanged && !isWriting) queueMicrotask(() => changed(instance))
      })
      stops.set(instance, stop)
    },
    destroyed(instance) {
      stops.get(instance)?.()
      stops.delete(instance)
    },
  })
  return () => {
    unwatch()
    for (const stop of stops.values()) stop()
    stops.clear()
  }
}
