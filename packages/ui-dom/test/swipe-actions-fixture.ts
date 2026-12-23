import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { swipeActionsPrimitive as SwipeActionsPrimitive } from '../src/swipe-actions'
import { mount } from './primitive/mount'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Props = Record<string, unknown>

export const WIDTHS = { root: 400, start: 80, end: 160 }

/** A row with Pin at the start, Archive and Delete at the end, and a link, an input and the Trigger. */
export function renderSwipeActions(
  k: Kernel,
  primitive: typeof SwipeActionsPrimitive,
  {
    options = {} as Props,
    start = true,
    trigger = {} as Props | null,
    triggerParent = undefined as Element | undefined,
    pin = {} as Props,
    archive = {} as Props,
    remove = {} as Props,
    container = document.body as Element,
  } = {},
) {
  const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  let current = options
  const unmounts: (() => void)[] = []
  const part = (slot: string, tag: string, props: Props, parent: Element) => {
    const mounted = mount(instance, slot, { tag, props, container: () => parent })
    unmounts.push(mounted.unmount)
    return mounted.element as HTMLElement
  }
  const root = part('root', 'div', { id: 'row' }, container)
  const startActions = start
    ? part('actions', 'div', { id: 'start-actions', key: 'start', side: 'start' }, root)
    : null
  const content = part('content', 'div', { id: 'content' }, root)
  const endActions = part('actions', 'div', { id: 'end-actions', key: 'end', side: 'end' }, root)
  const actionProps: Record<string, Props> = {}
  const action = (key: string, text: string, props: Props, parent: Element) => {
    actionProps[key] = { id: key, key, ...props }
    const element = part('action', 'button', actionProps[key], parent)
    element.textContent = text
    return element
  }
  const link = document.createElement('a')
  link.href = '#file'
  link.textContent = 'Report.pdf'
  const input = document.createElement('input')
  content.append(link, input)
  const triggerElement =
    trigger &&
    part('trigger', 'button', { id: 'more', key: 'more', ...trigger }, triggerParent ?? content)
  if (triggerElement) triggerElement.textContent = 'More'
  return {
    instance,
    root,
    startActions,
    content,
    endActions,
    link,
    input,
    trigger: triggerElement!,
    pin: startActions && action('pin', 'Pin', pin, startActions),
    archive: action('archive', 'Archive', archive, endActions),
    remove: action('remove', 'Delete', remove, endActions),
    openSide: () => instance.state.openSide,
    offset: () => root.style.getPropertyValue('--swipe-actions-offset'),
    updateAction(key: 'pin' | 'archive' | 'remove', next: Props) {
      Object.assign(actionProps[key], next)
    },
    update(next: Props) {
      current = { ...current, ...next }
      instance.update(current)
    },
    unmount() {
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
      instance.destroy()
    },
  }
}

export type RenderedSwipeActions = ReturnType<typeof renderSwipeActions>
