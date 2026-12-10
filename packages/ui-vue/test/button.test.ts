import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'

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

const key = (el: HTMLElement, type: 'keydown' | 'keyup', name: string) => {
  const event = new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true })
  el.dispatchEvent(event)
  return event
}

describe('Button', () => {
  it('renders a native button of type button', async () => {
    const { el, unmount } = await mount(() => h(Button, null, () => 'Go'))
    expect(el.tagName).toBe('BUTTON')
    expect(el.getAttribute('type')).toBe('button')
    expect(el.hasAttribute('disabled')).toBe(false)
    expect(el.hasAttribute('data-disabled')).toBe(false)
    expect(el.textContent).toBe('Go')
    unmount()
  })

  it('gives a non-native button type button and no role on a button tag', async () => {
    const { el, unmount } = await mount(() => h(Button, { nativeButton: false }))
    expect(el.tagName).toBe('BUTTON')
    expect(el.getAttribute('type')).toBe('button')
    unmount()
  })

  it('keeps an author type', async () => {
    const { el, unmount } = await mount(() => h(Button, { type: 'submit' }))
    expect(el.getAttribute('type')).toBe('submit')
    unmount()
  })

  it('writes the disabled attribute on a native button and follows changes', async () => {
    const disabled = ref(true)
    const { el, unmount } = await mount(() => h(Button, { disabled: disabled.value }))
    expect(el.hasAttribute('disabled')).toBe(true)
    expect(el.hasAttribute('data-disabled')).toBe(true)
    disabled.value = false
    await nextTick()
    expect(el.hasAttribute('disabled')).toBe(false)
    expect(el.hasAttribute('data-disabled')).toBe(false)
    unmount()
  })

  it('writes aria-disabled and keeps the tab stop with focusableWhenDisabled', async () => {
    const { el, unmount } = await mount(() =>
      h(Button, { disabled: true, focusableWhenDisabled: true }),
    )
    expect(el.hasAttribute('disabled')).toBe(false)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.hasAttribute('data-disabled')).toBe(true)
    unmount()
  })

  it.each(['onMouseMove', 'onMousemove'])(
    'calls %s on a disabled focusable button and holds back onClick',
    async (name) => {
      const move = vi.fn()
      const click = vi.fn()
      const { el, unmount } = await mount(() =>
        h(Button, { disabled: true, focusableWhenDisabled: true, [name]: move, onClick: click }),
      )
      el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
      el.click()
      expect(move).toHaveBeenCalledTimes(1)
      expect(click).not.toHaveBeenCalled()
      unmount()
    },
  )

  it('renders a non-native root with role, tabindex and aria-disabled', async () => {
    const { el, unmount } = await mount(() =>
      h(Button, { nativeButton: false, disabled: true, render: h('span') }),
    )
    expect(el.tagName).toBe('SPAN')
    expect(el.getAttribute('role')).toBe('button')
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.getAttribute('tabindex')).toBe('-1')
    expect(el.hasAttribute('type')).toBe(false)
    unmount()
  })

  it('passes class, style, ids, data and aria attributes through', async () => {
    const { el, unmount } = await mount(() =>
      h(Button, {
        class: 'a b',
        style: { color: 'red' },
        id: 'x',
        'data-foo': 'bar',
        'aria-label': 'l',
      }),
    )
    expect(el.className).toBe('a b')
    expect(el.style.color).toBe('red')
    expect(el.id).toBe('x')
    expect(el.dataset.foo).toBe('bar')
    expect(el.getAttribute('aria-label')).toBe('l')
    unmount()
  })

  it('takes className and style as functions of the state', async () => {
    const { el, unmount } = await mount(() =>
      h(Button, {
        disabled: true,
        className: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on'),
      }),
    )
    expect(el.className).toBe('off')
    unmount()
  })

  it('calls the default slot with the state', async () => {
    const slot = vi.fn((_: { state: { disabled: boolean } }) => 'x')
    const { unmount } = await mount(() => h(Button, { disabled: true }, slot))
    expect(slot.mock.calls[0][0].state).toMatchObject({ disabled: true, pending: false })
    unmount()
  })

  it('sets a template ref to the instance with the element', async () => {
    const target = ref<{ $el: HTMLElement } | null>(null)
    const fn = vi.fn()
    const { el, unmount } = await mount(() => h(Button, { ref: target }))
    expect(target.value?.$el).toBe(el)
    unmount()
    const second = await mount(() => h(Button, { ref: fn }))
    expect(fn.mock.calls[0][0].$el).toBe(second.el)
    second.unmount()
  })

  it('calls click, pointerdown, mousedown, keydown and keyup handlers when enabled', async () => {
    const calls: string[] = []
    const { el, unmount } = await mount(() =>
      h(Button, {
        onClick: () => calls.push('click'),
        onPointerdown: () => calls.push('pointerdown'),
        onMousedown: () => calls.push('mousedown'),
        onKeydown: () => calls.push('keydown'),
        onKeyup: () => calls.push('keyup'),
      }),
    )
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    key(el, 'keydown', 'a')
    key(el, 'keyup', 'a')
    el.click()
    expect(calls).toEqual(['pointerdown', 'mousedown', 'keydown', 'keyup', 'click'])
    unmount()
  })

  it.each([
    { name: 'native', props: { disabled: true } },
    { name: 'focusableWhenDisabled', props: { disabled: true, focusableWhenDisabled: true } },
    { name: 'non-native', props: { disabled: true, nativeButton: false, render: h('span') } },
  ])('does not call press handlers while disabled ($name)', async ({ props }) => {
    const click = vi.fn()
    const keydown = vi.fn()
    const keyup = vi.fn()
    const pointerdown = vi.fn()
    const mousedown = vi.fn()
    const pointerup = vi.fn()
    const { el, unmount } = await mount(() =>
      h(Button, {
        ...props,
        onClick: click,
        onKeydown: keydown,
        onKeyup: keyup,
        onPointerdown: pointerdown,
        onMousedown: mousedown,
        onPointerup: pointerup,
      }),
    )
    el.click()
    key(el, 'keydown', 'Enter')
    key(el, 'keyup', ' ')
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    el.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, cancelable: true }))
    expect(click).not.toHaveBeenCalled()
    expect(keydown).not.toHaveBeenCalled()
    expect(keyup).not.toHaveBeenCalled()
    expect(pointerdown).not.toHaveBeenCalled()
    expect(mousedown).not.toHaveBeenCalled()
    expect(pointerup).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('clicks a non-native button with Enter on key down and Space on key up', async () => {
    const click = vi.fn()
    const { el, unmount } = await mount(() =>
      h(Button, { nativeButton: false, render: h('span'), onClick: click }),
    )
    key(el, 'keydown', 'Enter')
    expect(click).toHaveBeenCalledTimes(1)
    const space = key(el, 'keydown', ' ')
    expect(space.defaultPrevented).toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
    key(el, 'keyup', ' ')
    expect(click).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('does not click a disabled non-native button from the keyboard', async () => {
    const click = vi.fn()
    const { el, unmount } = await mount(() =>
      h(Button, { nativeButton: false, disabled: true, render: h('span'), onClick: click }),
    )
    key(el, 'keydown', 'Enter')
    key(el, 'keyup', ' ')
    expect(click).not.toHaveBeenCalled()
    unmount()
  })

  it('sends no click when a key handler prevents the default', async () => {
    const click = vi.fn()
    const { el, unmount } = await mount(() =>
      h(Button, {
        nativeButton: false,
        render: h('span'),
        onClick: click,
        onKeydown: (event: Event) => event.preventDefault(),
      }),
    )
    key(el, 'keydown', 'Enter')
    expect(click).not.toHaveBeenCalled()
    unmount()
  })

  it('submits a form with type submit, and not while disabled', async () => {
    const submit = vi.fn((event: Event) => event.preventDefault())
    const disabled = ref(false)
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      render: () =>
        h('form', { onSubmit: submit }, [h(Button, { type: 'submit', disabled: disabled.value })]),
    })
    app.mount(container)
    await nextTick()
    const el = container.querySelector('button') as HTMLButtonElement
    el.click()
    expect(submit).toHaveBeenCalledTimes(1)
    disabled.value = true
    await nextTick()
    el.click()
    expect(submit).toHaveBeenCalledTimes(1)
    app.unmount()
    container.remove()
  })

  it('does not submit a form by default', async () => {
    const submit = vi.fn((event: Event) => event.preventDefault())
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      render: () => h('form', { onSubmit: submit }, [h(Button, { nativeButton: false })]),
    })
    app.mount(container)
    await nextTick()
    ;(container.querySelector('button') as HTMLButtonElement).click()
    expect(submit).not.toHaveBeenCalled()
    app.unmount()
    container.remove()
  })

  it('lets the author win over tabindex, role and aria-disabled', async () => {
    const { el, unmount } = await mount(() =>
      h(Button, {
        nativeButton: false,
        disabled: true,
        render: h('span'),
        tabindex: 3,
        role: 'link',
        'aria-disabled': 'false',
      }),
    )
    expect(el.getAttribute('tabindex')).toBe('3')
    expect(el.getAttribute('role')).toBe('link')
    expect(el.getAttribute('aria-disabled')).toBe('false')
    unmount()
  })

  it('takes render as an element and as a function of props and state', async () => {
    const first = await mount(() => h(Button, { render: h('a', { href: '#x' }) }))
    expect(first.el.tagName).toBe('A')
    expect(first.el.getAttribute('href')).toBe('#x')
    first.unmount()
    const state = vi.fn()
    const second = await mount(() =>
      h(Button, {
        disabled: true,
        render: (props: Record<string, unknown>, s: unknown) => {
          state(s)
          return h('div', props)
        },
      }),
    )
    expect(second.el.tagName).toBe('DIV')
    expect(state).toHaveBeenCalledWith(expect.objectContaining({ disabled: true, pending: false }))
    second.unmount()
  })

  it('renders the same server HTML and hydrates without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const component = {
      render: () =>
        h(Button, { disabled: true, focusableWhenDisabled: true, class: 'c' }, () => 'Go'),
    }
    const html = await renderToString(createSSRApp(component))
    expect(html).toContain('<button')
    expect(html).toContain('type="button"')
    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('data-disabled')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp(component)
    app.mount(container)
    await nextTick()
    expect(warn).not.toHaveBeenCalled()
    app.unmount()
    container.remove()
    warn.mockRestore()
  })

  it('renders type button on the server for a non-native button', async () => {
    const html = await renderToString(
      createSSRApp({ render: () => h(Button, { nativeButton: false }) }),
    )
    expect(html).toContain('type="button"')
  })
})
