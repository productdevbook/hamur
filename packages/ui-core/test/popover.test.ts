import { describe, expect, it } from 'vitest'
import { getPopoverAnnounceControlWarning, getPopoverAnnounceModalWarning } from '../src/index'

describe('the warnings of an announced Popover', () => {
  it('names the element inside the popup and both ways out', () => {
    const message = getPopoverAnnounceControlWarning()
    expect(message.startsWith('Base UI: ')).toBe(true)
    expect(message).toContain('focusable element inside its popup')
    expect(message).toContain('Remove `announce` from <Popover.Root>')
  })

  it('names the two props that exclude each other', () => {
    const message = getPopoverAnnounceModalWarning()
    expect(message.startsWith('Base UI: ')).toBe(true)
    expect(message).toContain('both `announce` and `modal`')
  })
})
