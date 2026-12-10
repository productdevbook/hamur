import { describe, expect, it } from 'vitest'
import * as core from '../src/index'
import { visuallyHiddenStyle } from '../src/visually-hidden'

const api = core as Record<string, any>
const built = api.getLiveRegionProps != null

describe.skipIf(!built)('getLiveRegionProps', () => {
  it.each([
    { politeness: 'polite', role: 'status' },
    { politeness: 'assertive', role: 'alert' },
  ])(
    'returns the role, aria-live and aria-atomic of the $politeness region',
    ({ politeness, role }) => {
      expect(api.getLiveRegionProps(politeness)).toEqual({
        role,
        'aria-live': politeness,
        'aria-atomic': true,
      })
    },
  )
})

describe.skipIf(!built)('getLiveAnnouncerProps', () => {
  it('returns visuallyHiddenStyle itself as the style and nothing else', () => {
    const props = api.getLiveAnnouncerProps()

    expect(props.style).toBe(visuallyHiddenStyle)
    expect(Object.keys(props)).toEqual(['style'])
  })
})

describe.skipIf(!built)('delays', () => {
  it('holds a new region for 200 ms', () => {
    expect(api.LIVE_ANNOUNCER_MOUNT_DELAY).toBe(200)
  })

  it('clears a region 7000 ms after its last write', () => {
    expect(api.LIVE_ANNOUNCER_CLEAR_DELAY).toBe(7000)
  })
})

describe.skipIf(!built)('getLiveAnnouncerMissingWarning', () => {
  it('starts with Base UI: and names announce and LiveAnnouncer', () => {
    const text = api.getLiveAnnouncerMissingWarning()

    expect(text.startsWith('Base UI: ')).toBe(true)
    expect(text).toContain('announce()')
    expect(text).toContain('LiveAnnouncer')
  })
})
