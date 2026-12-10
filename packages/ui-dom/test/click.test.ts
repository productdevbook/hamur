// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createClick } from '../src/popups/click'

function setup(enabled: boolean | undefined) {
  document.body.innerHTML = '<button id="trigger"></button>'
  const trigger = document.getElementById('trigger') as HTMLElement
  const setOpen = vi.fn()
  const store = {
    context: { openEvent: undefined },
    select: (key: string) => (key === 'open' ? false : null),
    setOpen,
  }
  const click = createClick(() => ({ enabled, store }))
  const press = () =>
    click.onClick({ currentTarget: trigger, target: trigger, type: 'click' } as any)
  return { click, press, setOpen }
}

describe('createClick', () => {
  it.each([
    { name: 'undefined', enabled: undefined },
    { name: 'true', enabled: true },
  ])('opens on click when enabled is $name', ({ enabled }) => {
    const { press, setOpen } = setup(enabled)
    press()
    expect(setOpen).toHaveBeenCalledTimes(1)
    expect(setOpen.mock.calls[0][0]).toBe(true)
  })

  it('ignores presses when enabled is false', () => {
    const { click, press, setOpen } = setup(false)
    click.onPointerDown({ pointerType: 'mouse' } as any)
    click.onMouseDown({ button: 0, currentTarget: null } as any)
    press()
    click.onKeyDown()
    expect(setOpen).not.toHaveBeenCalled()
  })
})
