import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { Separator } from '../src/separator'
import { Toolbar } from '../src/toolbar'

async function mount(render: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  await nextTick()
  return {
    container,
    el: container.firstElementChild as HTMLElement,
    unmount() {
      app.unmount()
      container.remove()
    },
  }
}

describe('Separator', () => {
  it('renders a div with the horizontal orientation by default', async () => {
    const { el, unmount } = await mount(() => h(Separator))
    expect(el.tagName).toBe('DIV')
    expect(el.getAttribute('role')).toBe('separator')
    expect(el.getAttribute('aria-orientation')).toBe('horizontal')
    expect(el.getAttribute('data-orientation')).toBe('horizontal')
    unmount()
  })

  it('follows a changing orientation', async () => {
    const orientation = ref<'horizontal' | 'vertical'>('horizontal')
    const { el, unmount } = await mount(() => h(Separator, { orientation: orientation.value }))
    orientation.value = 'vertical'
    await nextTick()
    expect(el.getAttribute('aria-orientation')).toBe('vertical')
    expect(el.getAttribute('data-orientation')).toBe('vertical')
    unmount()
  })

  it('passes class, style, ids, data and aria attributes through', async () => {
    const { el, unmount } = await mount(() =>
      h(Separator, {
        class: 'a b',
        style: { color: 'red' },
        id: 'x',
        title: 't',
        'data-foo': 'bar',
        'aria-label': 'l',
        tabindex: 0,
      }),
    )
    expect(el.className).toBe('a b')
    expect(el.style.color).toBe('red')
    expect([el.id, el.title, el.dataset.foo, el.getAttribute('aria-label'), el.tabIndex]).toEqual([
      'x',
      't',
      'bar',
      'l',
      0,
    ])
    unmount()
  })

  it('lets the author override role and aria-orientation', async () => {
    const { el, unmount } = await mount(() =>
      h(Separator, { role: 'presentation', 'aria-orientation': 'vertical' }),
    )
    expect(el.getAttribute('role')).toBe('presentation')
    expect(el.getAttribute('aria-orientation')).toBe('vertical')
    unmount()
  })

  it('renders the default slot', async () => {
    const { el, unmount } = await mount(() => h(Separator, null, () => 'text'))
    expect(el.textContent).toBe('text')
    unmount()
  })

  it('binds a template ref to the component instance with its element', async () => {
    const refValue = ref<{ $el?: HTMLElement } | null>(null)
    const { el, unmount } = await mount(() => h(Separator, { ref: refValue }))
    expect(refValue.value?.$el ?? refValue.value).toBe(el)
    unmount()
  })

  it('calls listeners', async () => {
    const onClick = vi.fn()
    const onPointerenter = vi.fn()
    const { el, unmount } = await mount(() => h(Separator, { onClick, onPointerenter }))
    el.click()
    el.dispatchEvent(new Event('pointerenter'))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onPointerenter).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('renders through render as an element and as a function', async () => {
    const asElement = await mount(() => h(Separator, { render: h('span', { 'data-own': 'y' }) }))
    expect(asElement.el.tagName).toBe('SPAN')
    expect(asElement.el.dataset.own).toBe('y')
    expect(asElement.el.getAttribute('role')).toBe('separator')
    asElement.unmount()

    const seen: unknown[] = []
    const asFunction = await mount(() =>
      h(Separator, {
        orientation: 'vertical',
        render: (props: Record<string, unknown>, state: unknown) => {
          seen.push(state)
          return h('hr', props)
        },
      }),
    )
    expect(asFunction.el.tagName).toBe('HR')
    expect(asFunction.el.getAttribute('aria-orientation')).toBe('vertical')
    expect(seen[0]).toEqual({ orientation: 'vertical' })
    asFunction.unmount()
  })

  it('renders the same markup on the server and hydrates without a warning', async () => {
    const component = defineComponent({
      render: () => h(Separator, { orientation: 'vertical', class: 'k' }),
    })
    const html = await renderToString(createSSRApp(component))
    expect(html).toContain('role="separator"')
    expect(html).toContain('aria-orientation="vertical"')
    expect(html).toContain('data-orientation="vertical"')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const container = document.createElement('div')
    container.innerHTML = html
    const app = createSSRApp(component)
    app.mount(container)
    await nextTick()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
    app.unmount()
  })

  it('is the toolbar separator with the opposite orientation', async () => {
    const { container, unmount } = await mount(() =>
      h(Toolbar.Root, { orientation: 'horizontal' }, () => h(Toolbar.Separator)),
    )
    const separator = container.querySelector('[role="separator"]')!
    expect(separator.getAttribute('aria-orientation')).toBe('vertical')
    unmount()
  })
})
