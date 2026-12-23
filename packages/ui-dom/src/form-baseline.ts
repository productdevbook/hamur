import {
  areSaveBarValuesEqual,
  captureFormControls,
  getFormControls,
  getFormOwner,
  getFormResetValue,
  getOwnerForm,
  getSaveBarValues,
  isAsReset,
  isTrackedFormElement,
} from '@hamur/ui-core'
import type { SaveBarValues } from '@hamur/ui-core'
import { DEFAULT_FORM } from './field'

type NativeElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** A select's value is the selected options, each by its value and its place among those that share it. */
type NativeValue = string | boolean | readonly string[]

const NATIVE = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const VALUELESS = new Set(['button', 'submit', 'reset', 'image', 'file'])

const isCheckable = (element: NativeElement): element is HTMLInputElement =>
  element.type === 'checkbox' || element.type === 'radio'
const isSelect = (element: NativeElement): element is HTMLSelectElement =>
  element.tagName === 'SELECT'

const elementsOf = (form: HTMLFormElement) =>
  Array.from(form.elements).filter((element) => NATIVE.has(element.tagName)) as NativeElement[]

function isPlain(element: NativeElement) {
  if (VALUELESS.has(element.type) || element.getAttribute('aria-hidden') === 'true') return false
  if (element.type === 'hidden' && element.hasAttribute('data-slot')) return false
  return !isTrackedFormElement(element)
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

function isUntouched(element: NativeElement, form: HTMLFormElement) {
  if (isSelect(element)) return isSame(read(element), readInitial(element, true))
  if (element.type !== 'radio') return isAsReset(element)
  // Another radio that was checked since has unchecked this one.
  return elementsOf(form).every(
    (each) => each.type !== 'radio' || each.name !== element.name || isAsReset(each as never),
  )
}

/** The controls whose names the form's values are read by, each a plain element or an instance. */
function controlsOf(form: HTMLFormElement) {
  const controls = new Map<object, string | undefined>(getFormControls(form))
  for (const element of elementsOf(form)) if (isPlain(element)) controls.set(element, element.name)
  return controls
}

export class FormBaseline {
  private values: SaveBarValues
  private controls: ReadonlyMap<object, string | undefined>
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
    for (const element of elementsOf(form)) {
      const isTracked = isTrackedFormElement(element)
      if (!isTracked && !isPlain(element)) continue
      const initial =
        isTracked && hydrating
          ? getFormResetValue(element as HTMLInputElement)
          : readInitial(element, hydrating)
      initials.set(element, initial)
      if (!isTracked) this.natives.set(element, initial)
      if (element.name && !isSame(initial, read(element))) changed.add(element.name)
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
    this.controls = controlsOf(form)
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
    const controls = controlsOf(form)
    const unsent = new Set(sent && Array.from(controls.values()).filter((name) => !sent.has(name!)))
    const natives = elementsOf(form)
      .filter((element) => isPlain(element) && !(element.name && unsent.has(element.name)))
      .map((element) => [element, read(element)] as const)
    const commits = sent ? [] : this.captureControls()
    return () => {
      const next = new Map(values)
      for (const name of unsent) {
        const value = name && this.values.get(name)
        if (value) next.set(name, value)
        else if (name) next.delete(name)
      }
      this.values = next
      this.controls = controls
      for (const [element, value] of natives) {
        this.natives.set(element, value)
        const current = read(element)
        writeDefault(element, value)
        // The new default would replace a value nobody edited, or one changed since.
        write(element, current)
      }
      for (const commit of commits) commit?.()
    }
  }

  /** After the form was reset: writes what the browser could not, and nothing changed since. */
  restore() {
    const { form } = this
    this.lost = new Set()
    const untouched = elementsOf(form).filter((element) => isUntouched(element, form))
    for (const element of untouched) {
      const value = this.natives.get(element)
      const isWritten = value === undefined || write(element, value)
      if (!isWritten || element.type === 'file') this.lost.add(element.name)
    }
  }

  /**
   * Once the app could answer a reset: what no reset puts back is no change. That is a file, an
   * option that is gone, and a control that was added, removed or mounted again.
   */
  settle() {
    const { controls: before, lost } = this
    if (!lost) return
    this.lost = undefined
    const controls = controlsOf(this.form)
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

  private captureControls() {
    const { form } = this
    // A Field outside a Form is in the registry all of them share.
    const { fields } = getFormOwner(form)?.registry ?? DEFAULT_FORM.formRef.current
    return [
      captureFormControls(form),
      ...Array.from(fields.values())
        .filter((field) => getOwnerForm(field.controlRef.current) === form)
        .map((field) => field.capture?.()),
    ]
  }

  private read() {
    return getSaveBarValues(new FormData(this.form) as never)
  }
}
