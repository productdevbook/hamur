import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UseRenderFixture from './fixtures/UseRenderFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(UseRenderFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return {
    container,
    element: () => container.firstElementChild,
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
    unmount: () => {
      unmount(app)
    },
  }
}

describe('Svelte useRender', () => {
  it('renders a div by default, with the content', async () => {
    const view = await render()
    expect(view.element()?.tagName).toBe('DIV')
    expect(view.element()?.textContent).toBe('content')
  })

  it('renders the default tag and follows it', async () => {
    const view = await render({ defaultTagName: 'span' })
    expect(view.element()?.tagName).toBe('SPAN')

    await view.update({ defaultTagName: 'section' })
    expect(view.element()?.tagName).toBe('SECTION')
  })

  it('renders nothing when enabled is false', async () => {
    const view = await render({ enabled: false })
    expect(view.container.firstElementChild).toBeNull()
  })

  it('lets the render snippet replace the default tag and receive props and state', async () => {
    const view = await render({
      defaultTagName: 'div',
      withRender: true,
      state: { active: true },
      props: { id: 'x' },
    })
    const link = view.element()
    expect(link?.tagName).toBe('A')
    expect(link?.id).toBe('x')
    expect(link?.getAttribute('data-active')).toBe('')
    expect(link?.getAttribute('data-rendered')).toBe('1')
  })

  it('converts state to data attributes, skipping false, 0 and undefined', async () => {
    const view = await render({
      state: { active: true, off: false, count: 0, index: 42, name: 'a', missing: undefined },
    })
    const element = view.element()
    expect(element?.getAttribute('data-active')).toBe('')
    expect(element?.getAttribute('data-index')).toBe('42')
    expect(element?.getAttribute('data-name')).toBe('a')
    expect(element?.hasAttribute('data-off')).toBe(false)
    expect(element?.hasAttribute('data-count')).toBe(false)
    expect(element?.hasAttribute('data-missing')).toBe(false)
  })

  it('uses stateAttributesMapping', async () => {
    const view = await render({
      state: { isActive: true, itemCount: 5 },
      stateAttributesMapping: {
        isActive: (value: boolean) => (value ? { 'data-is-active': '' } : null),
        itemCount: (value: number) => ({ 'data-item-count': value.toString() }),
      },
    })
    expect(view.element()?.getAttribute('data-is-active')).toBe('')
    expect(view.element()?.getAttribute('data-item-count')).toBe('5')
  })

  it('lets props override state attributes and merges class and handlers', async () => {
    const onclick = vi.fn()
    const view = await render({
      state: { active: true },
      props: { 'data-active': 'false', class: 'a', id: 'b', onclick },
    })
    const element = view.element() as HTMLElement
    expect(element?.getAttribute('data-active')).toBe('false')
    expect(element?.getAttribute('class')).toBe('a')
    expect(element.id).toBe('b')

    element.click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('updates the element when props change', async () => {
    const view = await render({ props: { id: 'first' } })
    expect(view.element()?.id).toBe('first')

    await view.update({ props: { id: 'second' } })
    expect(view.element()?.id).toBe('second')
  })

  it('sets a callback ref, a ref object and a list of both, and clears them on unmount', async () => {
    const callback = vi.fn()
    // A class instance: `$state` would proxy a plain object and the write would miss it.
    const object = new (class {
      current: Element | null = null
    })()
    const second = vi.fn()
    const view = await render({ ref: [callback, object, second] })
    const element = view.element()

    expect(element).not.toBeNull()
    expect(callback).toHaveBeenLastCalledWith(element)
    expect(second).toHaveBeenLastCalledWith(element)
    expect(object.current).toBe(element)

    view.unmount()
    expect(callback).toHaveBeenLastCalledWith(null)
    expect(object.current).toBeNull()
  })
})
