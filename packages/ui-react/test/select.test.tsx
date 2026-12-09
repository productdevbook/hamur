import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { Select } from '../src/select'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
}

const frame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

function serverIcon(icon: React.ReactElement) {
  const container = document.createElement('div')
  container.innerHTML = renderToString(
    <Select.Root>
      <Select.Trigger>{icon}</Select.Trigger>
    </Select.Root>,
  )
  return container.querySelector('[data-testid="icon"]')!
}

describe('Select.Icon', () => {
  it('renders a hidden triangle in the server markup unless it has children', () => {
    const icon = serverIcon(<Select.Icon data-testid="icon" />)
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.textContent).toBe('▼')
  })

  it('renders its children in place of the triangle', () => {
    expect(serverIcon(<Select.Icon data-testid="icon">+</Select.Icon>).textContent).toBe('+')
  })
})

describe('Select.ScrollUpArrow and Select.ScrollDownArrow', () => {
  it('exits the down arrow alone while the up arrow stays shown', async () => {
    let scrollTop = 100
    const scroller = (node: HTMLElement | null) => {
      if (!node) return
      Object.defineProperty(node, 'scrollTop', { configurable: true, get: () => scrollTop })
      Object.defineProperty(node, 'scrollHeight', { configurable: true, value: 400 })
      Object.defineProperty(node, 'clientHeight', { configurable: true, value: 200 })
    }
    const finishes = new Map<HTMLElement, () => void>()
    const animated = (node: HTMLElement | null) => {
      if (!node || finishes.has(node)) return
      let finish!: () => void
      const finished = new Promise<void>((resolve) => (finish = resolve))
      finishes.set(node, finish)
      const timing = () => ({ iterations: 1 })
      const animation = { finished, effect: { getTiming: timing, getComputedTiming: timing } }
      node.getAnimations = () => [animation as unknown as Animation]
    }
    await render(
      <Select.Root open>
        <Select.Trigger>Open</Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.ScrollUpArrow data-testid="up" ref={animated} />
              <Select.List data-testid="list" ref={scroller}>
                <Select.Item value="a">A</Select.Item>
                <Select.Item value="b">B</Select.Item>
              </Select.List>
              <Select.ScrollDownArrow data-testid="down" ref={animated} />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>,
    )
    await frame()
    await frame()
    const up = byTestId('up')!
    const down = byTestId('down')!
    expect(up.isConnected).toBe(true)
    expect(down.isConnected).toBe(true)

    scrollTop = 200
    await act(async () => byTestId('list')!.dispatchEvent(new Event('scroll')))
    await frame()
    await frame()
    expect(down.hasAttribute('data-ending-style')).toBe(true)
    expect(up.hasAttribute('data-ending-style')).toBe(false)

    await act(async () => finishes.get(down)!())
    await frame()
    await frame()
    expect(down.isConnected).toBe(false)
    expect(up.isConnected).toBe(true)
    expect(up.hasAttribute('data-ending-style')).toBe(false)
  })
})
