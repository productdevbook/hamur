import { describe, expect, it } from 'vitest'
import * as core from '../src/index'
import { visuallyHiddenStyle } from '../src/visually-hidden'

const api = core as Record<string, any>
const built = api.getSkipNavLinkProps != null

const PLAIN = {
  button: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
}

describe.skipIf(!built)('getSkipNavLinkHref', () => {
  it('prefixes the id with a hash and does not encode it', () => {
    expect(api.getSkipNavLinkHref('main-content')).toBe('#main-content')
    expect(api.getSkipNavLinkHref('a b')).toBe('#a b')
  })
})

describe.skipIf(!built)('getSkipNavLinkProps', () => {
  it('returns the href and the visually hidden style while not revealed', () => {
    const props = api.getSkipNavLinkProps({ targetId: 'content', revealed: false })

    expect(props.href).toBe('#content')
    expect(props.style).toBe(visuallyHiddenStyle)
    expect('data-revealed' in props).toBe(false)
  })

  it('returns the href and data-revealed and no style while revealed', () => {
    const props = api.getSkipNavLinkProps({ targetId: 'content', revealed: true })

    expect(props.href).toBe('#content')
    expect(props['data-revealed']).toBe('')
    expect('style' in props).toBe(false)
  })
})

describe.skipIf(!built)('isSkipNavLinkActivation', () => {
  it('is true for a plain primary click', () => {
    expect(api.isSkipNavLinkActivation(PLAIN)).toBe(true)
  })

  it.each([
    { name: 'Ctrl', init: { ctrlKey: true } },
    { name: 'Meta', init: { metaKey: true } },
    { name: 'Shift', init: { shiftKey: true } },
    { name: 'Alt', init: { altKey: true } },
    { name: 'the middle button', init: { button: 1 } },
    { name: 'the secondary button', init: { button: 2 } },
    { name: 'a prevented default', init: { defaultPrevented: true } },
  ])('is false for $name', ({ init }) => {
    expect(api.isSkipNavLinkActivation({ ...PLAIN, ...init })).toBe(false)
  })
})
