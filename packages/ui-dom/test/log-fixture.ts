import type { AnyInstance } from '@hamur/ui-core'
import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { logPrimitive as LogPrimitive } from '../src/log'
import { bindPart } from '../src/primitive'
import { mount } from './primitive/mount'

type Kernel = Awaited<ReturnType<typeof loadKernel>>

export interface LogLine {
  element: HTMLElement
  update(props: Record<string, unknown>): void
  /** Moves the element to the end as a custom element moves: unbound and bound again. */
  move(): void
  remove(): void
}

/** A Log over the DOM: the parts in the order a renderer binds them, children first. */
export function renderLog(
  k: Kernel,
  primitive: typeof LogPrimitive,
  {
    options = {} as Record<string, unknown>,
    lines = 0,
    jump = {} as Record<string, unknown>,
    status = true,
    height = 20,
    viewportHeight = 200,
    style = '',
    before = undefined as ((viewport: HTMLElement) => void) | undefined,
  } = {},
) {
  const instance = k.kernel.createInstance(primitive, {
    host: k.testHost.host(),
    options,
  }) as unknown as AnyInstance
  const cleanups: (() => void)[] = []
  const wrapper = document.createElement('div')
  const viewport = document.createElement('div')
  viewport.setAttribute('aria-label', 'Output')
  const content = document.createElement('div')
  viewport.append(content)
  wrapper.append(viewport)
  document.body.append(wrapper)
  viewport.style.cssText = `height:${viewportHeight}px;width:300px;overflow:auto;${style}`
  let count = 0

  const line = (text?: string, props: Record<string, unknown> = {}, first = false): LogLine => {
    count += 1
    const key = `line-${count}`
    const element = document.createElement('div')
    element.textContent = text ?? `Line ${count}`
    if (text === undefined) element.style.height = `${height}px`
    if (first) content.prepend(element)
    else content.append(element)
    const bind = () => bindPart(instance, 'item', element, { ...props, key })
    let unbind = bind()
    let bound = true
    const drop = () => {
      if (bound) unbind()
      bound = false
      element.remove()
    }
    cleanups.push(drop)
    const move = () => {
      unbind()
      content.append(element)
      unbind = bind()
    }
    return { element, update: (next) => unbind.update({ ...next, key }), move, remove: drop }
  }
  const initial = Array.from({ length: lines }, () => line())
  before?.(viewport)
  const attrs = (slot: string, element: HTMLElement) => {
    const handle = instance.part(slot as never, {})
    cleanups.push(
      handle.watch(
        () => ({}),
        (result) => {
          for (const [name, value] of Object.entries(result.attrs)) {
            if (value === undefined) element.removeAttribute(name)
            else element.setAttribute(name, value)
          }
        },
      ),
    )
  }
  attrs('viewport', viewport)
  attrs('root', wrapper)
  cleanups.push(bindPart(instance, 'content', content, {}))
  cleanups.push(bindPart(instance, 'viewport', viewport, {}))
  const button = mount(instance, 'jumpToEnd', {
    tag: 'button',
    props: jump,
    container: () => wrapper,
  })
  cleanups.push(button.unmount)
  const region = status
    ? mount(instance, 'status', { tag: 'div', container: () => wrapper })
    : undefined
  if (region) cleanups.push(region.unmount)
  cleanups.push(bindPart(instance, 'root', wrapper, {}))

  return {
    instance,
    api: instance.api as import('../src/log').LogApi,
    root: wrapper,
    viewport,
    content,
    button: button.element as HTMLButtonElement,
    region: region?.element,
    lines: initial,
    line,
    distance: () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop,
    said: () => Array.from(region?.element.children ?? [], (each) => each.textContent),
    unmount() {
      for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      wrapper.remove()
    },
  }
}
