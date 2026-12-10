import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'
import { render, screen } from './upstream/helpers'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function mount(tree: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: tree })
  app.mount(container)
  await nextTick()
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const tree = () =>
  h(ToggleGroup, { defaultValue: ['a'] }, () => [
    h(Toggle, { value: 'a' }),
    h(Toggle, { value: 'b', disabled: true }),
    h(Toggle, { defaultPressed: true, nativeButton: false, render: h('span') }),
  ])

describe('Toggle: the idioms of the Toggle before the primitive', () => {
  it('toggles uncontrolled from defaultPressed with details', async () => {
    const onPressedChange = vi.fn()
    const { user } = await render(() =>
      h(Toggle, { defaultPressed: true, onPressedChange, 'data-testid': 't' }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveAttribute('data-pressed')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).not.toHaveAttribute('data-pressed')
    expect(onPressedChange.mock.lastCall![0]).toBe(false)
    expect(onPressedChange.mock.lastCall![1]).toMatchObject({ reason: 'none' })
    expect(onPressedChange.mock.lastCall![1].event.type).toBe('click')
  })

  it('follows v-model:pressed and keeps a canceled change', async () => {
    const pressed = ref(false)
    const cancel = ref(false)
    const { user } = await render(() =>
      h(Toggle, {
        pressed: pressed.value,
        'onUpdate:pressed': (next: boolean) => (pressed.value = next),
        onPressedChange: (_next: boolean, details: { cancel(): void }) => {
          if (cancel.value) details.cancel()
        },
        'data-testid': 't',
      }),
    )
    const toggle = screen.getByTestId('t')
    await user.click(toggle)
    expect(pressed.value).toBe(true)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    cancel.value = true
    await user.click(toggle)
    expect(pressed.value).toBe(true)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    pressed.value = false
    await nextTick()
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  it('stays put when controlled and the parent does not take the change', async () => {
    const onPressedChange = vi.fn()
    const { user } = await render(() =>
      h(Toggle, { pressed: false, onPressedChange, 'data-testid': 't' }),
    )
    await user.click(screen.getByTestId('t'))
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('t')).toHaveAttribute('aria-pressed', 'false')
  })

  it('ignores a disabled toggle and drops type and form', async () => {
    const onPressedChange = vi.fn()
    const onClick = vi.fn()
    const { user } = await render(() =>
      h(Toggle, {
        disabled: true,
        onPressedChange,
        onClick,
        type: 'submit',
        form: 'f',
        'data-testid': 't',
      }),
    )
    const toggle = screen.getByTestId('t')
    await user.click(toggle)
    expect(onPressedChange).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(toggle).toHaveAttribute('data-disabled')
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('type', 'button')
    expect(toggle).not.toHaveAttribute('form')
  })

  it('passes native attributes and React-cased listeners', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const onFocus = vi.fn()
    const { user } = await render(() =>
      h(Toggle, {
        'aria-label': 'Bold',
        id: 'bold',
        onClick,
        onKeyDown,
        onFocus,
        'data-testid': 't',
      }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle).toHaveAttribute('aria-label', 'Bold')
    expect(toggle).toHaveAttribute('id', 'bold')
    await user.click(toggle)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onFocus).toHaveBeenCalledTimes(1)
    await user.keyboard('{Enter}')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('renders a non-native toggle through render and presses it with the keyboard', async () => {
    const onPressedChange = vi.fn()
    const { user } = await render(() =>
      h(Toggle, {
        nativeButton: false,
        render: h('span'),
        onPressedChange,
        'data-testid': 't',
      }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle.tagName).toBe('SPAN')
    expect(toggle).toHaveAttribute('role', 'button')
    expect(toggle).toHaveAttribute('tabindex', '0')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    await user.keyboard(' ')
    expect(onPressedChange).toHaveBeenCalledTimes(2)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  it('marks a disabled non-native toggle', async () => {
    await render(() =>
      h(Toggle, { nativeButton: false, render: h('span'), disabled: true, 'data-testid': 't' }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle).toHaveAttribute('aria-disabled', 'true')
    expect(toggle).toHaveAttribute('tabindex', '-1')
  })

  it('takes class and an object style, and a render function of props and state', async () => {
    const { user } = await render(() =>
      h(Toggle, { class: 'extra', style: { color: 'blue' }, 'data-testid': 't' }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle).toHaveClass('extra')
    expect(toggle.style.color).toBe('blue')
    await user.click(toggle)
    expect(toggle).toHaveClass('extra')

    await render(() =>
      h(Toggle, {
        render: (props: Record<string, unknown>, state: { pressed: boolean }) =>
          h('button', { ...props, 'data-state': String(state.pressed) }),
        'data-testid': 'r',
      }),
    )
    expect(screen.getByTestId('r')).toHaveAttribute('data-state', 'false')
  })

  it('takes className and style as functions of the state', async () => {
    const { user } = await render(() =>
      h(Toggle, {
        className: (state: { pressed: boolean }) => (state.pressed ? 'on' : 'off'),
        style: (state: { pressed: boolean }) => ({ color: state.pressed ? 'red' : 'blue' }),
        class: 'extra',
        'data-testid': 't',
      }),
    )
    const toggle = screen.getByTestId('t')
    expect(toggle).toHaveClass('off', 'extra')
    expect(toggle.style.color).toBe('blue')
    await user.click(toggle)
    expect(toggle).toHaveClass('on', 'extra')
    expect(toggle.style.color).toBe('red')
  })

  it('resolves a template ref and a function ref to the button', async () => {
    const element = ref<any>(null)
    let fn: unknown = null
    await mount(() =>
      h('div', [
        h(Toggle, { ref: element }),
        h(Toggle, { ref: (value: any) => (fn = value?.$el ?? value) }),
      ]),
    )
    expect(element.value.$el.tagName).toBe('BUTTON')
    expect((fn as HTMLElement).tagName).toBe('BUTTON')
  })

  it('reads its value from a ToggleGroup, single and multiple', async () => {
    const single = vi.fn()
    const { user } = await render(() =>
      h(ToggleGroup, { defaultValue: ['a'], onValueChange: single }, () => [
        h(Toggle, { value: 'a', 'data-testid': 'a' }),
        h(Toggle, { value: 'b', 'data-testid': 'b' }),
      ]),
    )
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByTestId('b'))
    expect(single.mock.lastCall![0]).toEqual(['b'])
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-pressed', 'true')

    const multiple = vi.fn()
    await render(() =>
      h(ToggleGroup, { multiple: true, defaultValue: ['x'], onValueChange: multiple }, () => [
        h(Toggle, { value: 'x', 'data-testid': 'x' }),
        h(Toggle, { value: 'y', 'data-testid': 'y' }),
      ]),
    )
    const { user: second } = await render(() => h('i'))
    await second.click(screen.getByTestId('y'))
    expect(multiple.mock.lastCall![0]).toEqual(['x', 'y'])
  })

  it('shares the details object with the group and lets a cancel veto the group change', async () => {
    const details: unknown[] = []
    const onValueChange = vi.fn((_value: string[], d: unknown) => void details.push(d))
    const { user } = await render(() =>
      h(ToggleGroup, { onValueChange }, () => [
        h(Toggle, {
          value: 'a',
          'data-testid': 'a',
          onPressedChange: (_next: boolean, d: unknown) => void details.push(d),
        }),
      ]),
    )
    await user.click(screen.getByTestId('a'))
    expect(details).toHaveLength(2)
    expect(details[0]).toBe(details[1])

    const canceled = vi.fn()
    await render(() =>
      h(ToggleGroup, { onValueChange: canceled }, () => [
        h(Toggle, {
          value: 'c',
          'data-testid': 'c',
          onPressedChange: (_next: boolean, d: { cancel(): void }) => d.cancel(),
        }),
      ]),
    )
    const { user: second } = await render(() => h('i'))
    await second.click(screen.getByTestId('c'))
    expect(canceled).not.toHaveBeenCalled()
    expect(screen.getByTestId('c')).toHaveAttribute('aria-pressed', 'false')
  })

  it('is disabled by the group', async () => {
    await render(() =>
      h(ToggleGroup, { disabled: true }, () => [h(Toggle, { value: 'a', 'data-testid': 'a' })]),
    )
    const toggle = screen.getByTestId('a')
    expect(toggle).toHaveAttribute('data-disabled')
    expect(toggle).toHaveAttribute('aria-disabled', 'true')
  })

  it('roves focus among the toggles of a group, past a disabled one', async () => {
    const { user } = await render(() =>
      h(ToggleGroup, null, () => [
        h(Toggle, { value: 'a', 'data-testid': 'a' }),
        h(Toggle, { value: 'b', disabled: true, 'data-testid': 'b' }),
        h(Toggle, { value: 'c', 'data-testid': 'c' }),
      ]),
    )
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('c')).toHaveAttribute('tabindex', '-1')
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('c')).toHaveFocus()
    expect(screen.getByTestId('c')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
  })

  it('presses with Space once inside a group', async () => {
    const onPressedChange = vi.fn()
    const { user } = await render(() =>
      h(ToggleGroup, null, () => [h(Toggle, { value: 'a', onPressedChange, 'data-testid': 'a' })]),
    )
    await user.tab()
    await user.keyboard(' ')
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-pressed', 'true')
  })

  it('chains the author focus and mouse handlers before the composite', async () => {
    const onFocusin = vi.fn()
    const { user } = await render(() =>
      h(ToggleGroup, null, () => [
        h(Toggle, { value: 'a', onFocusin, 'data-testid': 'a' }),
        h(Toggle, { value: 'b', 'data-testid': 'b' }),
      ]),
    )
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
    await user.click(screen.getByTestId('a'))
    expect(onFocusin).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0')
  })

  it('focuses a toggle on hover when the root highlights on hover, with no error', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const errors: unknown[] = []
    const app = createApp({
      render: () =>
        h(Toolbar.Root, null, () => [
          h(ToggleGroup, null, () => [
            h(Toggle, { value: 'a', 'data-testid': 'a' }),
            h(Toggle, { value: 'b', 'data-testid': 'b' }),
          ]),
        ]),
    })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    await nextTick()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    container
      .querySelector('[data-testid="b"]')!
      .dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await nextTick()
    expect(errors).toEqual([])
  })

  it('skips the composite focus handler when the author prevents it', async () => {
    const { user } = await render(() =>
      h(ToggleGroup, null, () => [
        h(Toggle, { value: 'a', 'data-testid': 'a' }),
        h(Toggle, {
          value: 'b',
          onFocusin: (event: Event & { preventBaseUIHandler(): void }) =>
            event.preventBaseUIHandler(),
          'data-testid': 'b',
        }),
      ]),
    )
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0')
  })

  it('is an item of a Toolbar through the group and alone as a Toolbar.Button render', async () => {
    const { user } = await render(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'button' }),
        h(Toolbar.Button, { render: h(Toggle), 'data-testid': 'toggle' }),
        h(ToggleGroup, null, () => [h(Toggle, { value: 'a', 'data-testid': 'a' })]),
      ]),
    )
    await user.tab()
    expect(screen.getByTestId('button')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('toggle')).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.getByTestId('toggle')).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('a')).toHaveFocus()
  })

  it('renders on the server and hydrates in a group with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('aria-pressed="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const app = createSSRApp({ render: tree })
      app.mount(container)
      await nextTick()
      cleanups.push(() => {
        app.unmount()
        container.remove()
      })
      expect(warn).not.toHaveBeenCalled()
      expect(container.querySelector('button')).toHaveAttribute('aria-pressed', 'true')
    } finally {
      warn.mockRestore()
    }
  })
})
