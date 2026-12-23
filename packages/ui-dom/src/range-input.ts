import { prepareEvent } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { retype, writeAttributes, writeShownValue } from './primitive/attributes'
import type { BindOptions } from './primitive/index'

const INPUT_ATTRIBUTES = [
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'aria-valuetext',
  'tabindex',
] as const

const HOST_EVENTS: Record<string, string> = { change: 'input', focus: 'focusin', blur: 'focusout' }

/**
 * Transfer accessibility attributes to a nested range input. The host's own listeners run
 * before the primitive's handlers, with native input events forwarded as changes.
 */
export function rangeInput(
  host: HTMLElement,
  create: () => HTMLInputElement,
  instance: () => AnyInstance,
  props: () => Record<string, unknown>,
) {
  const staticTabIndex = host.getAttribute('tabindex') ?? undefined
  for (const name of INPUT_ATTRIBUTES) host.removeAttribute(name)
  const input = create()
  for (const type of ['keydown', 'focusin', 'focusout', 'input'])
    host.addEventListener(type, prepareEvent)

  const written = new Map<string, string>()
  const write = (attrs: Record<string, string | undefined>) => {
    writeAttributes(input, attrs, written)
    writeShownValue(input, attrs.value)
  }
  const restore = () => {
    const given = props()
    writeShownValue(
      input,
      instance()
        .part('input' as never, given)
        .evaluate(given).attrs.value,
    )
  }
  const listen: BindOptions['listen'] = (element, type, listener) => {
    const api = instance().api as unknown as { isRestoringFocus(): boolean }
    const stops: (() => void)[] = []
    const add = (name: string, run: (event: Event) => void, capture = false) => {
      const handle = (event: Event) => event.target === element && run(event)
      host.addEventListener(name, handle, capture)
      stops.push(() => host.removeEventListener(name, handle, capture))
    }
    const hostType = HOST_EVENTS[type] ?? type
    const call = (event: Event) => {
      listener(hostType === type ? event : retype(event, type))
      restore()
    }
    if (hostType !== type && type !== 'change') {
      add(
        hostType,
        (event) => api.isRestoringFocus() && (call(event), event.stopPropagation()),
        true,
      )
    }
    add(hostType, call)
    return () => stops.forEach((stop) => stop())
  }
  return { input, staticTabIndex, write, listen }
}
