import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'

describe('the Svelte renderer: the spellings a part accepted before', () => {
  const apps: Record<string, any>[] = []
  let svelte: typeof import('svelte')
  let Probe: any

  afterEach(() => {
    for (const app of apps.splice(0)) svelte.unmount(app)
    document.body.innerHTML = ''
  })

  async function render(props: Record<string, unknown> = {}) {
    if (!Probe) {
      vi.resetModules()
      svelte = await import('svelte')
      const kernel = await import('@hamur/ui-core/primitive/index')
      ;(await import('./primitive/conformance')).use(defineConformancePrimitive(kernel))
      Probe = (await import('./primitive/Probe.svelte')).default
    }
    const container = document.createElement('div')
    document.body.append(container)
    apps.push(svelte.mount(Probe, { target: container, props }))
    svelte.flushSync()
    await svelte.tick()
    return container.querySelector('[role="switch"]') as HTMLElement
  }

  it('calls onClick (camel case) once with the native event, and still toggles', async () => {
    const onClick = vi.fn()
    const root = await render({ onClick })
    expect(root.getAttribute('aria-checked')).toBe('false')
    root.click()
    svelte.flushSync()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.hasAttribute('onClick')).toBe(false)
  })

  it('skips the slot when onClick (camel case) calls preventBaseUIHandler()', async () => {
    const root = await render({ onClick: (event: any) => event.preventBaseUIHandler() })
    root.click()
    svelte.flushSync()
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('runs both spellings of one event, each once', async () => {
    const lower = vi.fn()
    const camel = vi.fn()
    const root = await render({ onclick: lower, onClick: camel })
    root.click()
    expect(lower).toHaveBeenCalledTimes(1)
    expect(camel).toHaveBeenCalledTimes(1)
  })

  it('calls onMouseEnter (camel case), an event no slot binds', async () => {
    const onMouseEnter = vi.fn()
    const root = await render({ onMouseEnter })
    root.dispatchEvent(new MouseEvent('mouseenter'))
    expect(onMouseEnter).toHaveBeenCalledTimes(1)
  })

  it('calls onClickCapture (camel case) in the capture phase, before the slot', async () => {
    const order: string[] = []
    const root = await render({
      onClickCapture: () => order.push(`capture:${root.getAttribute('aria-checked')}`),
      onClick: () => order.push('bubble'),
    })
    root.click()
    svelte.flushSync()
    expect(order).toEqual(['capture:false', 'bubble'])
  })

  it('joins className with class', async () => {
    const root = await render({ class: 'a', className: 'b' })
    expect(root.className).toBe('a b')
    const other = await render({ className: 'only' })
    expect(other.className).toBe('only')
    expect(root.hasAttribute('classname')).toBe(false)
  })
  const GATED = ['onclick', 'onkeydown', 'onkeyup', 'onmousedown', 'onpointerdown'] as const
  const fire = (root: HTMLElement) => {
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    root.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))
    root.click()
    svelte.flushSync()
  }

  it.each([{ spelling: 'lower' }, { spelling: 'camel' }])(
    'calls the press handlers of an enabled pressable part, spelled $spelling case',
    async ({ spelling }) => {
      const handlers = Object.fromEntries(
        GATED.map((name) => [
          spelling === 'lower' ? name : `on${name[2].toUpperCase()}${name.slice(3)}`,
          vi.fn(),
        ]),
      )
      fire(await render(handlers))
      for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1)
    },
  )

  it.each([{ spelling: 'lower' }, { spelling: 'camel' }])(
    'calls none of click, key down, key up, mouse down and pointer down on a disabled pressable part, spelled $spelling case, and still runs the others',
    async ({ spelling }) => {
      const name = (lower: string) =>
        spelling === 'lower' ? lower : `on${lower[2].toUpperCase()}${lower.slice(3)}`
      const handlers = Object.fromEntries(GATED.map((lower) => [name(lower), vi.fn()]))
      const up = vi.fn()
      const enter = vi.fn()
      const capture = vi.fn()
      const root = await render({
        ...handlers,
        disabled: true,
        onpointerup: up,
        onmouseenter: enter,
        onclickcapture: capture,
      })
      fire(root)
      root.dispatchEvent(new Event('pointerup', { bubbles: true }))
      root.dispatchEvent(new MouseEvent('mouseenter'))
      for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled()
      expect(up).toHaveBeenCalledTimes(1)
      expect(enter).toHaveBeenCalledTimes(1)
      expect(capture).toHaveBeenCalledTimes(1)
    },
  )

  it('sends no click for Enter and Space on a disabled pressable part, and does for an enabled one', async () => {
    for (const disabled of [true, false]) {
      const onclick = vi.fn()
      const root = await render({ disabled, onclick })
      for (const key of ['Enter', ' ']) {
        root.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
        root.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }))
      }
      expect(onclick).toHaveBeenCalledTimes(disabled ? 0 : 2)
    }
  })
})
