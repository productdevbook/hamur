import { describe, expect, it, vi } from 'vitest'
import * as dom from '../src/index'

const api = dom as Record<string, any>

describe.skipIf(api.registerHotkey == null)('registerHotkey without a DOM', () => {
  it('has no DOM globals', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it.each([
    { name: 'a valid hotkey', hotkey: 'Mod+K' },
    { name: 'an invalid hotkey', hotkey: 'Ctrl+K' },
  ])('returns a function that neither throws nor warns for $name', ({ hotkey }) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cleanup = api.registerHotkey(hotkey, () => {})

    expect(typeof cleanup).toBe('function')
    expect(() => cleanup()).not.toThrow()
    expect(() => cleanup()).not.toThrow()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    warn.mockRestore()
    error.mockRestore()
  })

  it('does not throw with the options of an element', () => {
    expect(() => api.registerHotkey('Mod+K', () => {}, { control: {} })()).not.toThrow()
  })
})
