import { describe, expect, it } from 'vitest'
import * as dom from '../src/index'

const api = dom as Record<string, any>

describe.skipIf(api.presencePrimitive == null)('presencePrimitive without a DOM', () => {
  it('has no DOM globals', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('is one primitive named presence with one slot, presence', () => {
    expect(api.presencePrimitive.name).toBe('presence')
    expect(Object.keys(api.presencePrimitive.slots)).toEqual(['presence'])
  })

  it('has the options present and keepMounted', () => {
    expect(Object.keys(api.presencePrimitive.options).toSorted()).toEqual(
      expect.arrayContaining(['keepMounted', 'present']),
    )
  })

  it('renders its one slot as a div', () => {
    expect(api.presenceTags).toEqual({ presence: 'div' })
  })
})
