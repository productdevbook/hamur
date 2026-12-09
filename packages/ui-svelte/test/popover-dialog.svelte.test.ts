import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Fixture from './fixtures/PopoverBesideDialog.svelte'
import DialogInPopover from './fixtures/DialogInPopover.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === name)!
const settle = async () => {
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
}

describe('Popover beside a nested Dialog', () => {
  it('closes the popover opened during a nested dialog on Escape', async () => {
    const onChange = vi.fn()
    const props = $state({ nestedOpen: true, popoverOpen: false, onPopoverOpenChange: onChange })
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(Fixture, { target: container, props })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await settle()
    expect(byId('nested')).not.toBe(null)
    props.popoverOpen = true
    await settle()
    expect(byId('popover')).not.toBe(null)
    props.nestedOpen = false
    await settle()
    expect(byId('nested')).toBe(null)
    const user = userEvent.setup()
    await user.keyboard('[Escape]')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(false)
    expect(byId('parent')).not.toBe(null)
  })
})

describe('Dialog inside a Popover popup', () => {
  it('opens and closes on Escape from an inactive trigger on every open', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(DialogInPopover, { target: container })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await settle()
    const user = userEvent.setup()
    for (let round = 0; round < 3; round += 1) {
      await user.click(button('Dialog trigger 1'))
      await settle()
      expect(byId('dialog')).not.toBe(null)
      button('Dialog trigger 2').focus()
      await user.keyboard('[Escape]')
      await settle()
      expect(byId('dialog')).toBe(null)
      expect(byId('popover')).not.toBe(null)
    }
  })
})
