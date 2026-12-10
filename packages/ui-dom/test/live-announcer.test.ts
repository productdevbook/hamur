import { describe, expect, it, vi } from 'vitest'
import * as dom from '../src/index'

const api = dom as Record<string, any>
const MARKER = '⁠'

describe.skipIf(api.announce == null)('announce without a DOM', () => {
  it('has no DOM globals', () => {
    expect(typeof document).toBe('undefined')
  })

  it.each([
    { name: 'by default', options: undefined },
    { name: 'with assertive politeness', options: { politeness: 'assertive' } },
  ])('neither throws nor warns $name', async ({ options }) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => api.announce('Saved', options)).not.toThrow()
    await Promise.resolve()

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    warn.mockRestore()
    error.mockRestore()
  })
})

describe.skipIf(api.getLiveRegionText == null)('getLiveRegionText', () => {
  it.each([
    { name: 'plain the first time', text: 'Saved', last: '', region: '', expected: 'Saved' },
    {
      name: 'with U+2060 when it equals the last text and the region still holds it',
      text: 'Saved',
      last: 'Saved',
      region: 'Saved',
      expected: `Saved${MARKER}`,
    },
    {
      name: 'plain when the region already ends with U+2060',
      text: 'Saved',
      last: 'Saved',
      region: `Saved${MARKER}`,
      expected: 'Saved',
    },
    {
      name: 'plain when it differs from the last text',
      text: 'Failed',
      last: 'Saved',
      region: 'Saved',
      expected: 'Failed',
    },
    {
      name: 'plain after a clear',
      text: 'Saved',
      last: '',
      region: '',
      expected: 'Saved',
    },
  ])('returns the text $name', ({ text, last, region, expected }) => {
    expect(api.getLiveRegionText(text, last, region)).toBe(expected)
  })
})
