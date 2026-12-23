import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Popover } from '../src/popover'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLElement | undefined

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
})

describe('Popover with announce', () => {
  it('keeps focus on the trigger and speaks the text of a press beside it', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root!.render(
        <Popover.Root announce>
          <Popover.Trigger>More about billing</Popover.Trigger>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Charged on the first of each month.</Popover.Popup>
          </Popover.Positioner>
        </Popover.Root>,
      ),
    )
    const trigger = container.querySelector('button')!
    const region = trigger.nextElementSibling!
    const press = () =>
      act(async () => {
        trigger.focus()
        trigger.click()
      })
    expect(region.getAttribute('role')).toBe('status')
    expect(region.textContent).toBe('')
    expect(trigger.hasAttribute('aria-haspopup')).toBe(false)

    await press()
    await vi.waitFor(() => expect(region.textContent).toBe('Charged on the first of each month.'))
    const popup = document.querySelector('[data-testid="popup"]')!
    expect(popup.getAttribute('role')).toBe('note')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(document.activeElement).toBe(trigger)

    await press()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(region.textContent).toBe('')
  })
})
