import { createApp, h, nextTick, reactive, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { defineSwitchSuite } from '@hamur/ui-behavior-tests'
import { Switch } from '../src/switch'

defineSwitchSuite({
  async switch(props = {}, wrapInLabel = false) {
    const container = document.createElement('div')
    // Native `change` only fires on connected inputs.
    document.body.append(container)
    const current = reactive({ ...props })
    const app = createApp(() => {
      const element = h(Switch.Root, current, () => h(Switch.Thumb, { 'data-testid': 'thumb' }))
      return wrapInLabel ? h('label', element) : element
    })
    app.mount(container)
    await nextTick()
    return {
      container,
      flush: nextTick,
      async update(next) {
        Object.assign(current, next)
        await nextTick()
      },
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  },
})

describe('Switch.Root prop: inputRef', () => {
  async function mountWithInputRef(inputRef: unknown) {
    const container = document.createElement('div')
    document.body.append(container)
    const label = ref('a')
    const app = createApp(() => h(Switch.Root, { inputRef, 'data-label': label.value }))
    app.mount(container)
    await nextTick()
    // A re-render keeps the ref instead of unsetting and setting it again.
    label.value = 'b'
    await nextTick()
    const input = container.querySelector('input')
    return {
      input,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('hands the hidden input to an object ref', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const { input, unmount } = await mountWithInputRef(inputRef)
    expect(input).not.toBe(null)
    expect(inputRef.current).toBe(input)
    unmount()
  })

  it('calls a function ref with the hidden input once', async () => {
    const calls: Array<HTMLInputElement | null> = []
    const { input, unmount } = await mountWithInputRef((value: HTMLInputElement | null) => {
      calls.push(value)
    })
    expect(input).not.toBe(null)
    expect(calls).toEqual([input])
    unmount()
  })
})

describe('Switch.Root v-model:checked', () => {
  async function mountWith(props: Record<string, unknown>) {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(() => h(Switch.Root, props))
    app.mount(container)
    await nextTick()
    return {
      root: container.querySelector<HTMLElement>('[role="switch"]')!,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('calls onUpdate:checked after onCheckedChange with the new value', async () => {
    const calls: unknown[] = []
    const { root, unmount } = await mountWith({
      onCheckedChange: (value: boolean) => calls.push(['change', value]),
      'onUpdate:checked': (value: boolean) => calls.push(['update', value]),
    })
    root.click()
    await nextTick()
    expect(calls).toEqual([
      ['change', true],
      ['update', true],
    ])
    expect(root.hasAttribute('onupdate:checked')).toBe(false)
    unmount()
  })

  it('does not call onUpdate:checked when the change is canceled', async () => {
    const update = vi.fn()
    const { root, unmount } = await mountWith({
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
      'onUpdate:checked': update,
    })
    root.click()
    await nextTick()
    expect(update).not.toHaveBeenCalled()
    unmount()
  })
})

describe('Switch.Root Vue idioms', () => {
  async function mountSwitch(props: Record<string, unknown>) {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp(() => h(Switch.Root, props))
    app.mount(container)
    await nextTick()
    return {
      root: container.querySelector<HTMLElement>('[role="switch"]')!,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('does not call the click, key, mouse down and pointer down handlers of a disabled switch', async () => {
    const calls: string[] = []
    const { root, unmount } = await mountSwitch({
      disabled: true,
      onClick: () => calls.push('click'),
      onKeydown: () => calls.push('keydown'),
      onMousedown: () => calls.push('mousedown'),
      onPointerdown: () => calls.push('pointerdown'),
      onMouseenter: () => calls.push('mouseenter'),
    })
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    root.dispatchEvent(new MouseEvent('mouseenter'))
    root.click()
    expect(calls).toEqual(['mouseenter'])
    unmount()
  })

  it('calls `@checked-change.once` and `@update:checked.once` for the first change only', async () => {
    const change = vi.fn()
    const update = vi.fn()
    const { root, unmount } = await mountSwitch({
      onCheckedChangeOnce: change,
      'onUpdate:checkedOnce': update,
    })
    root.click()
    await nextTick()
    root.click()
    await nextTick()
    expect(change).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('keeps `tabIndex` given by the author', async () => {
    const { root, unmount } = await mountSwitch({ tabIndex: 5 })
    expect(root.getAttribute('tabindex')).toBe('5')
    unmount()
  })

  it('runs a `.capture` handler and an array of handlers on a click', async () => {
    const calls: string[] = []
    const { root, unmount } = await mountSwitch({
      onClickCapture: () => calls.push('capture'),
      onClick: [() => calls.push('a'), () => calls.push('b')],
    })
    root.click()
    await nextTick()
    expect(calls).toEqual(['capture', 'a', 'b'])
    expect(root.getAttribute('aria-checked')).toBe('true')
    unmount()
  })
})
