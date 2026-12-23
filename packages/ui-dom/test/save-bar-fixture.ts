import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { AnyInstance } from '@hamur/ui-core'
import type * as Core from '@hamur/ui-core'
import type * as Primitive from '../src/primitive'
import type * as SaveBar from '../src/save-bar'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>

export async function loadSaveBar(loadTestKernel: typeof loadKernel) {
  const k = await loadTestKernel()
  const { enableActions } = await import('@hamur/ui-core/action')
  enableActions()
  return {
    k,
    saveBar: (await import('../src/save-bar')) as typeof SaveBar,
    bindPart: (await import('../src/primitive')).bindPart as typeof Primitive.bindPart,
    core: (await import('@hamur/ui-core')) as typeof Core,
  }
}

type Loaded = Awaited<ReturnType<typeof loadSaveBar>>

const create = (k: Kernel, primitive: unknown, options: Options) =>
  k.kernel.createInstance(primitive as never, { host: k.testHost.host(), options }) as AnyInstance

export function bindSlot(
  { bindPart }: Loaded,
  instance: AnyInstance,
  slot: string,
  element: Element,
) {
  const handle = instance.part(slot as never, {})
  let bound: ReturnType<typeof bindPart> | undefined
  const stop = handle.watch(
    () => ({}),
    (result) => {
      for (const [name, value] of Object.entries(result.attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      bound?.update({})
    },
  )
  return {
    bind() {
      bound = bindPart(instance, slot, element, {})
    },
    unbind() {
      bound?.()
      bound = undefined
    },
    stop,
  }
}

export function renderSaveBar(
  loaded: Loaded,
  { html = '', options = {} as Options, statusInBar = false, status: hasStatus = true } = {},
) {
  const page = document.createElement('div')
  page.innerHTML = html
  document.body.append(page)
  const instance = create(loaded.k, loaded.saveBar.saveBarPrimitive, options)
  const bar = document.createElement('div')
  const status = document.createElement('div')
  const discard = document.createElement('button')
  const save = document.createElement('button')
  bar.append(discard, save)
  document.body.append(bar)
  if (hasStatus) (statusInBar ? bar : document.body).append(status)
  const parts = [
    bindSlot(loaded, instance, 'discard', discard),
    bindSlot(loaded, instance, 'save', save),
    bindSlot(loaded, instance, 'bar', bar),
    ...(hasStatus ? [bindSlot(loaded, instance, 'status', status)] : []),
  ]
  for (const each of parts) each.bind()
  let current = options
  const rendered = {
    instance,
    api: instance.api as SaveBar.SaveBarApi,
    page,
    bar,
    status,
    discard,
    save,
    form: (id: string) => document.getElementById(id) as HTMLFormElement,
    field: (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement,
    type(name: string, value: string) {
      const input = rendered.field(name)
      input.focus()
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    },
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current)
    },
    rebind() {
      for (const each of parts) each.unbind()
      instance.destroy()
      for (const each of parts) each.bind()
      instance.keep()
    },
    unmount() {
      for (const each of parts) each.unbind()
      for (const each of parts) each.stop()
      instance.destroy()
      for (const element of [page, bar, status]) element.remove()
    },
  }
  return rendered
}

interface TestField {
  readonly name: string
  isInvalid?: (value: string) => boolean
}

export function renderForm(
  loaded: Loaded,
  form: HTMLFormElement,
  options: Options,
  fields: readonly TestField[],
) {
  const instance = create(loaded.k, loaded.core.formPrimitive, options)
  const api = instance.api as Core.FormApi
  const baseline: Record<string, string> = {}
  const { formRef } = api.context(instance.state, instance.options)
  for (const { name, isInvalid } of fields) {
    const control = form.elements.namedItem(name) as HTMLInputElement
    const field = {
      name,
      controlRef: { current: control },
      validityData: { state: { valid: null as boolean | null } },
      getValue: () => control.value,
      validate() {
        field.validityData.state.valid = !isInvalid?.(control.value)
      },
      capture() {
        const { value } = control
        return () => {
          baseline[name] = value
        }
      },
    }
    formRef.current.fields.set(name, field as never)
  }
  form.noValidate = true
  const root = bindSlot(loaded, instance, 'root', form)
  const stopErrors = instance.watch((tracker) => {
    const view = instance.view(tracker)
    const { errors } = api.context(view.state, view.options)
    for (const [name, field] of formRef.current.fields as unknown as Map<
      string,
      { validityData: { state: { valid: boolean | null } } }
    >) {
      if (Object.hasOwn(errors, name)) field.validityData.state.valid = false
    }
  })
  root.bind()
  const submit = (event: Event) => api.submit(event)
  form.addEventListener('submit', submit)
  return {
    baseline,
    unmount() {
      form.removeEventListener('submit', submit)
      stopErrors()
      root.unbind()
      root.stop()
      instance.destroy()
    },
  }
}
