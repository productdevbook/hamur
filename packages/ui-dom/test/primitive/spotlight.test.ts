// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadSpotlight() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const spotlight = await import('../../src/spotlight')
  return { ...k, kernel, ...spotlight }
}

const shortcut = (target: EventTarget) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'k', ctrlKey: true }),
  )
const click = (element: Element) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))

describe('Spotlight through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadSpotlight>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSpotlight()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const create = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.spotlightPrimitive, {
      host: s.testHost.host(),
      options,
    })
    unmounts.push(() => instance.destroy())
    return instance
  }
  const setup = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger' },
    }).element
    const portal = render(instance, 'portal', { tag: 'div' })
    const popup = render(instance, 'popup', {
      tag: 'div',
      props: { id: 'popup' },
      container: () => portal.element,
    })
    instance.hydrated()
    return { instance, trigger, popup }
  }
  const command = (spotlight: ReturnType<typeof create>, values: string[]) => {
    const select = s.createSpotlightCommandOptions(spotlight)
    const instance = s.kernel.createInstance(s.spotlightCommandPrimitive, {
      host: s.testHost.host(),
      options: { ...select(spotlight.state, spotlight.options), id: 'cmd' } as never,
    })
    unmounts.push(() => instance.destroy())
    const popup = document.getElementById('popup')!
    const input = render(instance, 'input', {
      tag: 'input',
      props: { id: 'cmd-input' },
      container: () => popup,
    }).element as HTMLInputElement
    const list = render(instance, 'list', {
      tag: 'div',
      props: { id: 'cmd-list' },
      container: () => popup,
    }).element
    const items = values.map(
      (value) =>
        render(instance, 'item', {
          tag: 'div',
          props: { id: `cmd-${value}`, value, closeOnClick: value !== 'stay' },
          container: () => list,
        }).element,
    )
    return { instance, input, items }
  }

  it('registers the hotkey on the Trigger once hydrated, and toggles with the keyboard reason', () => {
    const onOpenChange = vi.fn()
    const instance = create({ hotkey: 'Mod+K', onOpenChange })
    const trigger = render(instance, 'trigger', {
      tag: 'button',
      props: { id: 'trigger', key: 'trigger' },
    }).element
    expect(instance.awake).toBe(true)
    void instance.api
    expect(trigger.hasAttribute('aria-keyshortcuts')).toBe(false)
    instance.hydrated()
    expect(trigger.getAttribute('aria-keyshortcuts')).toBe('Control+K')
    shortcut(document.body)
    expect(instance.state.open).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    shortcut(document.body)
    expect(instance.state.open).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('keyboard')
  })

  it('stays asleep without a hotkey while closed', () => {
    expect(create().awake).toBe(false)
    expect(create({ hotkey: 'Mod+K' }).awake).toBe(true)
  })

  it('clears the query each time it opens', () => {
    const onValueChange = vi.fn()
    const { instance, trigger } = setup({ defaultValue: 'go', onValueChange })
    click(trigger)
    expect(instance.state.open).toBe(true)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(instance.state.value).toBe('')
  })

  it('closes on an Item press with item-press, unless the Item has closeOnClick false', () => {
    const onOpenChange = vi.fn()
    const { instance, trigger } = setup({ onOpenChange })
    click(trigger)
    expect(instance.state.open).toBe(true)
    const { items } = command(instance, ['stay', 'go'])
    click(items[0])
    expect(instance.state.open).toBe(true)
    click(items[1])
    expect(instance.state.open).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
  })

  it('writes aria-selected on the highlighted Item only', () => {
    const { instance, trigger } = setup()
    click(trigger)
    const { input, items } = command(instance, ['one', 'two'])
    input.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowDown' }),
    )
    const highlighted = items.filter((item) => item.hasAttribute('data-highlighted'))
    expect(highlighted).toHaveLength(1)
    for (const item of items) {
      expect(item.getAttribute('aria-selected')).toBe(
        item.hasAttribute('data-highlighted') ? 'true' : null,
      )
    }
  })
})
