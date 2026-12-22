import { describe, expect, it } from 'vitest'
import { isModifiedClick } from '../src/events'
import { getLinkCardOpenFeatures, getLinkCardPress } from '../src/link-card'
import type { LinkCardPressFacts } from '../src/link-card'

const PRESS: LinkCardPressFacts = {
  type: 'click',
  button: 0,
  defaultPrevented: false,
  onSurface: true,
  insideControl: false,
  textSelected: false,
  href: true,
}

describe('getLinkCardPress', () => {
  it('sends a primary click to the link', () => {
    expect(getLinkCardPress(PRESS)).toBe('click')
  })

  it('opens the link on a middle press', () => {
    expect(getLinkCardPress({ ...PRESS, type: 'auxclick', button: 1 })).toBe('open')
  })

  it.each([{ button: 2 }, { button: 3 }, { button: 4 }])(
    'ignores an auxclick of button $button',
    ({ button }) => {
      expect(getLinkCardPress({ ...PRESS, type: 'auxclick', button })).toBe('ignore')
    },
  )

  it('does not open on a click event of the middle button', () => {
    expect(getLinkCardPress({ ...PRESS, button: 1 })).toBe('ignore')
  })

  describe.each([
    { type: 'click' as const, button: 0 },
    { type: 'auxclick' as const, button: 1 },
  ])('$type', (press) => {
    it.each([
      { name: 'a prevented press', facts: { defaultPrevented: true } },
      { name: 'a press outside the surface', facts: { onSurface: false } },
      { name: 'a press on a control', facts: { insideControl: true } },
      { name: 'a press with selected text', facts: { textSelected: true } },
      { name: 'a press with no href to follow', facts: { href: false } },
    ])('ignores $name', ({ facts }) => {
      expect(getLinkCardPress({ ...PRESS, ...press, ...facts })).toBe('ignore')
    })
  })
})

describe('getLinkCardOpenFeatures', () => {
  it.each([
    { rel: '', features: 'noopener' },
    { rel: 'nofollow', features: 'noopener' },
    { rel: 'x-noreferrer', features: 'noopener' },
    { rel: 'nofollow NoReferrer', features: 'noopener,noreferrer' },
  ])('gives "$features" for rel "$rel"', ({ rel, features }) => {
    expect(getLinkCardOpenFeatures(rel)).toBe(features)
  })
})

describe('isModifiedClick', () => {
  it('is false for a plain primary click', () => {
    expect(isModifiedClick({ button: 0 })).toBe(false)
  })

  it.each([
    { name: 'Ctrl', init: { ctrlKey: true } },
    { name: 'Meta', init: { metaKey: true } },
    { name: 'Shift', init: { shiftKey: true } },
    { name: 'Alt', init: { altKey: true } },
    { name: 'the middle button', init: { button: 1 } },
  ])('is true for $name', ({ init }) => {
    expect(isModifiedClick(init)).toBe(true)
  })
})
