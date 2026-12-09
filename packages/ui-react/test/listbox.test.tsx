import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Listbox } from '../src/listbox'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

it('moves focus with the arrow keys when the Root is given a ref', async () => {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const ref = React.createRef<HTMLDivElement>()
  await act(async () => {
    root.render(
      <Listbox.Root ref={ref} aria-label="Seats">
        <Listbox.Item value="front">Front</Listbox.Item>
        <Listbox.Item value="rear">Rear</Listbox.Item>
      </Listbox.Root>,
    )
  })
  const [front, rear] = Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'))
  expect(ref.current).toBe(container.querySelector('[role="listbox"]'))
  await act(async () => front.focus())
  expect(document.activeElement).toBe(front)
  await act(async () => {
    front.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  })
  expect(document.activeElement).toBe(rear)
  act(() => root.unmount())
  container.remove()
})
