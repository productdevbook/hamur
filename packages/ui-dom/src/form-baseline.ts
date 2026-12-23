import {
  areSaveBarValuesEqual,
  captureFormControls,
  getFormOwner,
  getOwnerForm,
  getSaveBarValues,
  isTrackedFormElement,
} from '@hamur/ui-core'
import type { SaveBarValues } from '@hamur/ui-core'
import { DEFAULT_FORM } from './field'

type NativeElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

type NativeValue = string | boolean | readonly boolean[]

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

function read(element: NativeElement): NativeValue {
  if (isSelect(element)) return Array.from(element.options, (option) => option.selected)
  return isCheckable(element) ? element.checked : element.value
}

function isSame(a: NativeValue, b: NativeValue) {
  if (typeof a !== 'object' || typeof b !== 'object') return a === b
  return a.length === b.length && a.every((item, index) => item === b[index])
}

function write(element: NativeElement, value: NativeValue) {
  if (isSame(read(element), value)) return
  if (isSelect(element)) {
    Array.from(element.options).forEach((option, index) => {
      option.selected = (value as readonly boolean[])[index] ?? false
    })
  } else if (isCheckable(element)) element.checked = value as boolean
  else element.value = value as string
}

function writeDefault(element: NativeElement, value: NativeValue) {
  if (isSelect(element)) {
    Array.from(element.options).forEach((option, index) => {
      option.defaultSelected = (value as readonly boolean[])[index] ?? false
    })
    // A changed `selected` attribute can move the selection.
    write(element, value)
  } else if (isCheckable(element)) element.defaultChecked = value as boolean
  else if (element.type !== 'hidden') element.defaultValue = value as string
}

function readInitial(element: NativeElement, hydrating: boolean): NativeValue {
  if (isSelect(element)) {
    const options = Array.from(element.options)
    const defaults = options.map((option) => option.defaultSelected)
    if (defaults.includes(true)) return defaults
    if (!hydrating) return read(element)
    const first = element.multiple || element.size > 1 ? -1 : options.findIndex((o) => !o.disabled)
    return options.map((_, index) => index === first)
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
    return Array.from(element.options)
      .filter((option, index) => (value as readonly boolean[])[index] && !option.disabled)
      .map((option) => option.value)
  }
  if (isCheckable(element)) return value ? [element.value] : []
  return [value as string]
}

export class FormBaseline {
  private values: SaveBarValues
  private readonly natives = new Map<NativeElement, NativeValue>()

  constructor(
    readonly form: HTMLFormElement,
    hydrating: boolean,
  ) {
    const values = new Map(this.read())
    const changed = new Set<string>()
    for (const element of elementsOf(form)) {
      if (!isPlain(element)) continue
      const initial = readInitial(element, hydrating)
      this.natives.set(element, initial)
      if (element.name && !isSame(initial, read(element))) changed.add(element.name)
    }
    for (const name of changed) {
      const initial = elementsOf(form).flatMap((element) =>
        element.name === name && !element.matches(':disabled')
          ? submitted(element, this.natives.get(element) ?? read(element))
          : [],
      )
      if (initial.length > 0) values.set(name, initial)
      else values.delete(name)
    }
    this.values = values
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

  capture() {
    const { form } = this
    const values = this.read()
    const natives = elementsOf(form)
      .filter(isPlain)
      .map((element) => [element, read(element)] as const)
    const owner = getFormOwner(form)
    // A Field outside a Form is in the registry all of them share.
    const fields = Array.from(DEFAULT_FORM.formRef.current.fields.values()).filter(
      (field) => getOwnerForm(field.controlRef.current) === form,
    )
    const commits = [
      owner ? owner.capture() : captureFormControls(form),
      ...fields.map((field) => field.capture?.()),
    ]
    return () => {
      this.values = values
      this.natives.clear()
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

  restore() {
    const values = new Map(this.values)
    const current = this.read()
    for (const element of Array.from(this.form.elements) as HTMLInputElement[]) {
      const value = this.natives.get(element)
      if (value !== undefined) write(element, value)
      // No script can put a file back, so an emptied file input is not a change.
      if (element.type === 'file' && element.name) {
        const files = current.get(element.name)
        if (files) values.set(element.name, files)
        else values.delete(element.name)
      }
    }
    this.values = values
  }

  private read() {
    return getSaveBarValues(new FormData(this.form) as never)
  }
}
