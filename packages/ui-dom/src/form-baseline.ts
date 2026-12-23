import { getSaveBarValues, areSaveBarValuesEqual } from '@hamur/ui-core'
import type { AnyInstance, SaveBarValues } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import {
  followNativeReset,
  getFormControls,
  getMountedValue,
  getNativeControls,
  isGrouped,
  isSameValue,
  readControl,
  restoreControl,
  setControlBaseline,
  setFieldBaseline,
} from './form-controls'
import type { ControlValue } from './form-controls'
import { getFormOwner } from './form-owner'
import { heldForms } from './form-reset'
import { Timeout } from './popups/timeout'

type NativeElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** A select's value is the selected options, each by its value and its place among those that share it. */
type NativeValue = string | boolean | readonly string[]

const NATIVE = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const BUTTONS = new Set(['button', 'submit', 'reset', 'image'])

const isCheckable = (element: NativeElement): element is HTMLInputElement =>
  element.type === 'checkbox' || element.type === 'radio'
const isSelect = (element: NativeElement): element is HTMLSelectElement =>
  element.tagName === 'SELECT'

const elementsOf = (form: HTMLFormElement) =>
  Array.from(form.elements).filter((element) => NATIVE.has(element.tagName)) as NativeElement[]

/** The inputs the components of a form write: hidden ones and those of their parts. */
function getOwnInputs(form: HTMLFormElement) {
  const controls = getFormControls(form)
  const slots = Array.from(controls.keys(), ({ primitive }) => `${primitive.name}-`)
  const names = new Set(controls.values())
  return new Set(
    elementsOf(form).filter((element) => {
      const slot = element.getAttribute('data-slot') ?? ''
      if (slots.some((name) => slot.startsWith(name))) return true
      if (element.type === 'hidden' && slot) return true
      if (element.getAttribute('aria-hidden') !== 'true') return false
      return names.has(element.name) || element.id.endsWith('-hidden-input')
    }),
  )
}

/** The elements whose value the browser and this baseline hold. */
function getNatives(form: HTMLFormElement) {
  const own = getOwnInputs(form)
  const natives = getNativeControls()
  return elementsOf(form).flatMap((element) => {
    const control = natives.get(element)
    if (BUTTONS.has(element.type) || own.has(element) || control?.isControlled) return []
    return [{ element, field: control?.field, isFile: element.type === 'file' }]
  })
}

function optionsOf(select: HTMLSelectElement) {
  const counts = new Map<string, number>()
  return Array.from(select.options, (option) => {
    const count = counts.get(option.value) ?? 0
    counts.set(option.value, count + 1)
    return { option, key: `${count} ${option.value}` }
  })
}

const keysOf = (select: HTMLSelectElement, test: (option: HTMLOptionElement) => boolean) =>
  optionsOf(select).flatMap(({ option, key }) => (test(option) ? [key] : []))

function read(element: NativeElement): NativeValue {
  if (isSelect(element)) return keysOf(element, (option) => option.selected)
  return isCheckable(element) ? element.checked : element.value
}

function isSame(a: NativeValue, b: NativeValue) {
  if (typeof a !== 'object' || typeof b !== 'object') return a === b
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/** `false` when a select no longer has the option: none is selected then, not another one. */
function write(element: NativeElement, value: NativeValue) {
  if (isSame(read(element), value)) return true
  if (isSelect(element)) {
    const keys = value as readonly string[]
    const options = optionsOf(element)
    for (const { option, key } of options) option.selected = keys.includes(key)
    const isWhole = keys.every((key) => options.some((each) => each.key === key))
    if (!isWhole && !element.multiple) element.selectedIndex = -1
    return isWhole
  }
  if (isCheckable(element)) element.checked = value as boolean
  else element.value = value as string
  return true
}

function writeDefault(element: NativeElement, value: NativeValue) {
  if (isSelect(element)) {
    for (const { option, key } of optionsOf(element)) {
      option.defaultSelected = (value as readonly string[]).includes(key)
    }
    // A changed `selected` attribute can move the selection.
    write(element, value)
  } else if (isCheckable(element)) element.defaultChecked = value as boolean
  else if (element.type !== 'hidden') element.defaultValue = value as string
}

function readInitial(element: NativeElement, hydrating: boolean): NativeValue {
  if (isSelect(element)) {
    const defaults = keysOf(element, (option) => option.defaultSelected)
    if (defaults.length > 0) return defaults
    if (!hydrating) return read(element)
    const isList = element.multiple || element.size > 1
    const first = isList ? undefined : Array.from(element.options).find((each) => !each.disabled)
    return keysOf(element, (option) => option === first)
  }
  if (isCheckable(element)) {
    return hydrating || element.defaultChecked ? element.defaultChecked : element.checked
  }
  if (element.type === 'hidden') return element.value
  const isSet = element.tagName === 'INPUT' ? element.hasAttribute('value') : element.defaultValue
  // A range or a color with no attribute has a value of its own.
  const isOwn = element.type === 'range' || element.type === 'color'
  return isSet || (hydrating && !isOwn) ? element.defaultValue : element.value
}

function submitted(element: NativeElement, value: NativeValue): string[] {
  if (isSelect(element)) {
    return optionsOf(element)
      .filter(({ option, key }) => !option.disabled && (value as readonly string[]).includes(key))
      .map(({ option }) => option.value)
  }
  if (isCheckable(element)) return value ? [element.value] : []
  return [value as string]
}

/**
 * Whether nothing wrote the value of a text control, or checked it, since its form was reset: it
 * then follows its default. A clone has the same value and still follows, so it is the one tried.
 */
function isAsReset(input: HTMLInputElement | HTMLTextAreaElement) {
  const copy = input.cloneNode() as HTMLInputElement
  if (copy.type === 'checkbox' || copy.type === 'radio') {
    copy.defaultChecked = !copy.checked
    return copy.checked === copy.defaultChecked
  }
  copy.setAttribute('type', 'text')
  copy.defaultValue = `${copy.value}.`
  return copy.value === copy.defaultValue
}

function isUntouched(element: NativeElement, form: HTMLFormElement) {
  if (isSelect(element)) return isSame(read(element), readInitial(element, true))
  if (element.type !== 'radio') return isAsReset(element)
  // Another radio that was checked since has unchecked this one.
  return elementsOf(form).every(
    (each) => each.type !== 'radio' || each.name !== element.name || isAsReset(each as never),
  )
}

/** The controls whose names the form's values are read by, each a native element or an instance. */
function getNames(form: HTMLFormElement) {
  const names = new Map<object, string | undefined>(getFormControls(form))
  for (const { element, isFile } of getNatives(form)) if (!isFile) names.set(element, element.name)
  return names
}

/**
 * A component's inputs keep what they show through the browser's reset: the component resets its
 * value, and renders nothing where that is the value it had.
 */
function keepOwnInputs(form: HTMLFormElement) {
  for (const input of getOwnInputs(form)) {
    if (isSelect(input)) continue
    if (isCheckable(input)) input.defaultChecked = input.checked
    else if (input.type !== 'file' && input.type !== 'hidden') input.defaultValue = input.value
  }
}

const getComponents = (form: HTMLFormElement) =>
  Array.from(getFormControls(form)).filter(([instance]) => !isGrouped(instance))

/**
 * What a form was last saved with. While it is watched, a reset puts that back in every control:
 * an app without a Save Bar has none of this.
 */
export class FormBaseline {
  private values: SaveBarValues
  private controls: ReadonlyMap<object, string | undefined>
  private readonly components = new Map<AnyInstance, ControlValue>()
  private readonly natives = new Map<NativeElement, NativeValue>()
  /** The names a reset could not put back; set from a reset until `settle`. */
  private lost: Set<string> | undefined

  constructor(
    readonly form: HTMLFormElement,
    hydrating: boolean,
  ) {
    const values = new Map(this.read())
    const initials = new Map<NativeElement, NativeValue>()
    const changed = new Set<string>()
    for (const { element, isFile } of getNatives(form)) {
      if (isFile) continue
      const initial = readInitial(element, hydrating)
      initials.set(element, initial)
      this.natives.set(element, initial)
      if (element.name && !isSame(initial, read(element))) changed.add(element.name)
    }
    for (const [instance] of getComponents(form)) {
      this.components.set(instance, readControl(instance))
    }
    for (const name of changed) {
      const initial = elementsOf(form).flatMap((element) =>
        element.name === name && !element.matches(':disabled')
          ? submitted(element, initials.get(element) ?? read(element))
          : [],
      )
      if (initial.length > 0) values.set(name, initial)
      else values.delete(name)
    }
    this.values = values
    this.controls = getNames(form)
  }

  isDirty() {
    return !areSaveBarValuesEqual(this.values, this.read())
  }

  getValues() {
    const values: Record<string, unknown> = {}
    const data = new FormData(this.form)
    for (const name of new Set(data.keys())) {
      const all = data.getAll(name)
      values[name] = all.length > 1 ? all : all[0]
    }
    return { ...values, ...getFormOwner(this.form)?.values() }
  }

  /** With `sent`, the names a Form's action was given: the other controls stay unsaved. */
  capture(sent?: ReadonlySet<string>) {
    const { form } = this
    const values = this.read()
    const controls = getNames(form)
    const unsent = new Set(sent && Array.from(controls.values()).filter((name) => !sent.has(name!)))
    const isSent = (name: string | undefined) => !sent || Boolean(name && sent.has(name))
    const natives = getNatives(form).flatMap((native) => {
      const { element } = native
      const isKept = element.name ? isSent(element.name) : !(sent && native.field)
      return isKept ? [{ ...native, value: read(element), text: element.value }] : []
    })
    const components = getComponents(form).flatMap(([instance, name]) =>
      isSent(name) ? [[instance, readControl(instance)] as const] : [],
    )
    return () => {
      const next = new Map(values)
      for (const name of unsent) {
        const value = name && this.values.get(name)
        if (value) next.set(name, value)
        else if (name) next.delete(name)
      }
      this.values = next
      this.controls = controls
      for (const { element, field, isFile, value, text } of natives) {
        setFieldBaseline(field, text, element.value)
        if (isFile) continue
        this.natives.set(element, value)
        // The renderer writes the default of a component's own input.
        if (element.hasAttribute('data-slot')) continue
        const current = read(element)
        writeDefault(element, value)
        // The new default would replace a value nobody edited, or one changed since.
        write(element, current)
      }
      for (const [instance, value] of components) {
        this.components.set(instance, value)
        setControlBaseline(instance, value.field)
      }
    }
  }

  /** Puts the saved values back after each accepted reset, then calls `done`. */
  watchReset(done: (event: Event) => void) {
    const { form } = this
    const timeouts = new Set<Timeout>()
    const later = (run: () => void) => {
      const timeout = new Timeout()
      timeouts.add(timeout)
      timeout.start(0, () => {
        timeouts.delete(timeout)
        run()
      })
    }
    heldForms.set(form, (heldForms.get(form) ?? 0) + 1)
    const stop = addEventListener(
      form.getRootNode() as Document,
      'reset',
      (event) => {
        if (getTarget(event) !== form) return
        const before = getComponents(form).map(
          ([instance]) => [instance, readControl(instance).own] as const,
        )
        keepOwnInputs(form)
        later(() => {
          // A listener that ran later could still prevent the reset.
          if (event.defaultPrevented) return
          const instances = before.flatMap(([instance, value]) =>
            isSameValue(readControl(instance).own, value) ? [instance] : [],
          )
          const natives = getNatives(form).filter(({ element }) => isUntouched(element, form))
          // After the controls that reset themselves a task after the event.
          later(() => {
            this.restore(natives, instances, event)
            done(event)
          })
        })
      },
      { capture: true },
    )
    return () => {
      stop()
      for (const timeout of timeouts) timeout.clear()
      const count = heldForms.get(form)! - 1
      if (count > 0) heldForms.set(form, count)
      else heldForms.delete(form)
    }
  }

  /** Writes what the browser could not, in the controls nothing changed since the reset. */
  private restore(
    natives: ReturnType<typeof getNatives>,
    instances: readonly AnyInstance[],
    event: Event,
  ) {
    const owner = getFormOwner(this.form)
    const names = getFormControls(this.form)
    this.lost = new Set()
    for (const { element, field, isFile } of natives) {
      const value = this.natives.get(element)
      const isWritten = value === undefined || write(element, value)
      if (!isWritten || isFile) this.lost.add(element.name)
      followNativeReset(field, element.value)
    }
    for (const instance of instances) {
      const saved = this.components.get(instance) ?? getMountedValue(instance)
      if (!saved || !names.has(instance)) continue
      const name = names.get(instance)
      restoreControl(instance, saved.own, event, (isReset) => {
        if (name) owner?.keepErrors(name, isReset)
      })
    }
    owner?.clearReturned()
  }

  /**
   * Once the app could answer a reset: what no reset puts back is no change. That is a file, an
   * option that is gone, and a control that was added, removed or mounted again.
   */
  settle() {
    const { controls: before, lost } = this
    if (!lost) return
    this.lost = undefined
    const controls = getNames(this.form)
    for (const [control, name] of controls) if (name && !before.has(control)) lost.add(name)
    for (const [control, name] of before) if (name && !controls.has(control)) lost.add(name)
    this.controls = controls
    const current = this.read()
    const values = new Map(this.values)
    for (const name of lost) {
      const value = current.get(name)
      if (value) values.set(name, value)
      else values.delete(name)
    }
    this.values = values
  }

  private read() {
    return getSaveBarValues(new FormData(this.form) as never)
  }
}
