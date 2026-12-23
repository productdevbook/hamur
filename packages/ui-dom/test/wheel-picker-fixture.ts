import type { AnyInstance } from '@hamur/ui-core'
import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import { bindPart } from '../src/primitive'
import type { WheelPickerApi } from '../src/wheel-picker'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Module = typeof import('../src/wheel-picker')

export interface ColumnGiven {
  options: Record<string, unknown> & { items: readonly unknown[] }
  /** The text of the ColumnLabel before the Column; none without it. */
  label?: string | undefined
  attributes?: Record<string, string> | undefined
}

/** A row's size where the environment has no layout. */
export const ROW = 40

export interface RenderedColumn {
  element: HTMLElement
  label: HTMLElement | undefined
  input: HTMLInputElement | undefined
  instance: AnyInstance
  /** The positions the component scrolled to, where the environment has no layout. */
  scrolls: { top: number; behavior: string }[]
  items(): HTMLElement[]
  selected(): string | null | undefined
  update(options: Record<string, unknown>): void
}

/** A WheelPicker over the DOM: the parts in the order a renderer binds them, children first. */
export function renderWheelPicker(
  k: Kernel,
  module: Module,
  given: ColumnGiven[],
  {
    options = {} as Record<string, unknown>,
    container = document.body as HTMLElement,
    layout = true,
    headers = false,
    scrollEnd = true,
  } = {},
) {
  const cleanups: (() => void)[] = []
  const make = (primitive: unknown, own: Record<string, unknown>) =>
    k.kernel.createInstance(primitive as never, {
      host: k.testHost.host(),
      options: own as never,
    }) as unknown as AnyInstance
  const attributes = (
    instance: AnyInstance,
    slot: string,
    element: HTMLElement,
    props: Record<string, unknown> = {},
    onPresent?: (present: boolean) => void,
  ) =>
    instance.part(slot as never, props).watch(
      () => props,
      (result) => {
        for (const [name, value] of Object.entries(result.attrs)) {
          if (value === undefined) element.removeAttribute(name)
          else element.setAttribute(name, String(value))
        }
        onPresent?.(result.present)
      },
    )

  const rootInstance = make(module.wheelPickerPrimitive, options)
  const root = document.createElement('div')
  root.setAttribute('aria-label', 'Picker')
  container.append(root)
  cleanups.push(attributes(rootInstance, 'root', root))

  const labels = given.map(({ label }, index) => {
    if (label === undefined) return undefined
    const element = document.createElement('div')
    element.textContent = label
    if (headers) root.append(element)
    const props = { key: `label-${index}` }
    cleanups.push(attributes(rootInstance, 'columnLabel', element, props))
    return { element, props }
  })

  const columns = given.map((each, position): RenderedColumn => {
    const label = labels[position]
    if (label && !headers) root.append(label.element)
    const element = document.createElement('div')
    for (const [name, value] of Object.entries(each.attributes ?? {})) {
      element.setAttribute(name, value)
    }
    root.append(element)
    let own = { ...each.options, root: rootInstance } as ColumnGiven['options']
    const instance = make(module.wheelPickerColumnPrimitive, own)
    const scrolls: RenderedColumn['scrolls'] = []
    if (!layout) {
      Object.defineProperty(element, 'clientHeight', { configurable: true, value: ROW * 5 })
      if (scrollEnd) {
        Object.defineProperty(element, 'onscrollend', { configurable: true, value: null })
      }
      element.scrollTo = ((to: { top: number; behavior: string }) => {
        scrolls.push(to)
        if (to.behavior === 'instant') element.scrollTop = to.top
      }) as never
    }
    const rows = new Map<unknown, { element: HTMLElement; drop(): void }>()
    const renderItems = () => {
      for (const [item, row] of rows) {
        if (own.items.includes(item)) continue
        row.drop()
        rows.delete(item)
      }
      let before: Element | null = null
      for (const item of own.items) {
        let row = rows.get(item)
        if (!row) {
          const option = document.createElement('div')
          option.textContent = module.getWheelPickerItemLabel(own as never, item)
          if (!layout) {
            Object.defineProperty(option, 'offsetHeight', { value: ROW })
            Object.defineProperty(option, 'offsetTop', {
              get: () => ROW * 2 + Array.from(element.children).indexOf(option) * ROW,
            })
          }
          element.append(option)
          const props = { key: item, value: item }
          const stop = attributes(instance, 'item', option, props)
          const unbind = bindPart(instance, 'item', option, props)
          row = {
            element: option,
            drop() {
              unbind()
              stop()
              option.remove()
            },
          }
          rows.set(item, row)
        }
        // A row in its place stays, as a moved one loses focus.
        if (row.element.previousElementSibling !== before) {
          if (before) before.after(row.element)
          else element.prepend(row.element)
        }
        before = row.element
      }
    }
    cleanups.push(attributes(instance, 'root', element))
    renderItems()
    cleanups.push(() => {
      for (const row of rows.values()) row.drop()
    })
    cleanups.push(bindPart(instance, 'root', element, {}))
    let input: HTMLInputElement | undefined
    if (own.name) {
      input = document.createElement('input')
      element.after(input)
      cleanups.push(attributes(instance, 'hiddenInput', input))
      cleanups.push(bindPart(instance, 'hiddenInput', input, {}))
    }
    return {
      element,
      label: label?.element,
      input,
      instance,
      scrolls,
      items: () => Array.from(element.children) as HTMLElement[],
      selected: () => element.querySelector('[aria-selected="true"]')?.textContent,
      update(next) {
        own = { ...own, ...next }
        instance.update(own as never)
        renderItems()
      },
    }
  })
  for (const label of labels) {
    if (label) cleanups.push(bindPart(rootInstance, 'columnLabel', label.element, label.props))
  }
  cleanups.push(bindPart(rootInstance, 'root', root, {}))

  return {
    root,
    instance: rootInstance,
    api: rootInstance.api as WheelPickerApi,
    columns,
    unmount() {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      root.remove()
    },
  }
}
