/**
 * jsdom's `ElementInternals` has the ARIA reflection only: no form value, no validity, no `form`,
 * no `labels`. A form-associated custom element of the web package needs them, so a jsdom run gets
 * a minimal form side here; a browser has all of it and nothing is patched.
 */
const FLAGS = [
  'badInput',
  'customError',
  'patternMismatch',
  'rangeOverflow',
  'rangeUnderflow',
  'stepMismatch',
  'tooLong',
  'tooShort',
  'typeMismatch',
  'valueMissing',
] as const

interface FormState {
  value: unknown
  flags: Record<string, boolean>
  message: string
  anchor: HTMLElement | undefined
}

const states = new WeakMap<object, FormState>()
const internalsOf = new WeakMap<HTMLElement, ElementInternals>()

function owner(host: HTMLElement): HTMLFormElement | null {
  const id = host.getAttribute('form')
  if (id !== null) {
    const found = host.ownerDocument.getElementById(id)
    return found instanceof HTMLFormElement ? found : null
  }
  return host.closest('form')
}

function associated(form: HTMLFormElement) {
  const result: Array<{ host: HTMLElement; internals: ElementInternals; state: FormState }> = []
  for (const host of form.ownerDocument.querySelectorAll<HTMLElement>('*')) {
    const internals = internalsOf.get(host)
    const state = internals && states.get(internals)
    if (internals && state && owner(host) === form) result.push({ host, internals, state })
  }
  return result
}

function installForm() {
  if (typeof HTMLElement === 'undefined' || !/jsdom/.test(navigator.userAgent)) return
  const NativeFormData = globalThis.FormData
  globalThis.FormData = class extends NativeFormData {
    constructor(form?: HTMLFormElement, submitter?: HTMLElement | null) {
      super(form, submitter)
      if (!form) return
      for (const { host, state } of associated(form)) {
        if (state.value instanceof NativeFormData) {
          for (const [key, value] of state.value) this.append(key, value)
          continue
        }
        const name = host.getAttribute('name')
        if (name && state.value !== null && state.value !== undefined) {
          this.append(name, state.value as string)
        }
      }
    }
  } as typeof FormData

  // A form's own validity includes its form-associated elements', as a browser's does.
  for (const method of ['checkValidity', 'reportValidity'] as const) {
    const native = HTMLFormElement.prototype[method]
    HTMLFormElement.prototype[method] = function (this: HTMLFormElement) {
      let valid = native.call(this)
      for (const { internals } of associated(this)) valid = internals[method]() && valid
      return valid
    }
  }

  window.addEventListener(
    'submit',
    (event) => {
      const form = event.target
      if (!(form instanceof HTMLFormElement) || form.noValidate) return
      const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null
      if (submitter?.formNoValidate) return
      for (const { internals, state } of associated(form)) {
        if (!internals.willValidate || Object.values(state.flags).every((flag) => !flag)) continue
        event.preventDefault()
        event.stopImmediatePropagation()
        internals.reportValidity()
        return
      }
    },
    true,
  )
}

function install() {
  if (typeof HTMLElement === 'undefined' || !/jsdom/.test(navigator.userAgent)) return
  const original = HTMLElement.prototype.attachInternals
  if (typeof original !== 'function' || (original as { patched?: boolean }).patched) return

  const attachInternals = function (this: HTMLElement) {
    return withFormSide(this, original.call(this))
  }
  ;(attachInternals as { patched?: boolean }).patched = true
  HTMLElement.prototype.attachInternals = attachInternals
}

function withFormSide(host: HTMLElement, internals: ElementInternals) {
  if (typeof (internals as { setFormValue?: unknown }).setFormValue === 'function') {
    return internals
  }
  const state: FormState = { value: null, flags: {}, message: '', anchor: undefined }
  states.set(internals, state)
  internalsOf.set(host, internals)
  const validity = () => {
    const result: Record<string, boolean> = {}
    let valid = true
    for (const flag of FLAGS) {
      result[flag] = Boolean(state.flags[flag])
      if (result[flag]) valid = false
    }
    result.valid = valid
    return result as unknown as ValidityState
  }
  const report = (focus: boolean) => {
    if (!(internals as ElementInternals).willValidate || validity().valid) return true
    const notCancelled = host.dispatchEvent(new Event('invalid', { cancelable: true }))
    if (focus && notCancelled) (state.anchor ?? host).focus()
    return false
  }
  Object.defineProperties(internals, {
    setFormValue: {
      value(value: unknown) {
        state.value = value
      },
    },
    setValidity: {
      value(flags: Record<string, boolean> = {}, message = '', anchor?: HTMLElement) {
        state.flags = { ...flags }
        state.message = Object.keys(flags).length ? message : ''
        state.anchor = anchor
      },
    },
    validity: { get: validity },
    validationMessage: { get: () => state.message },
    willValidate: { get: () => !host.hasAttribute('disabled') },
    checkValidity: { value: () => report(false) },
    reportValidity: { value: () => report(true) },
    form: { get: () => owner(host) },
    labels: {
      get() {
        const labels: HTMLLabelElement[] = []
        const root = host.getRootNode() as Document | ShadowRoot
        if (host.id) {
          for (const label of root.querySelectorAll('label')) {
            if (label.getAttribute('for') === host.id) labels.push(label)
          }
        }
        const wrapping = host.closest('label')
        if (wrapping && !labels.includes(wrapping)) labels.push(wrapping)
        return labels
      },
    },
  })
  return internals
}

install()
installForm()
