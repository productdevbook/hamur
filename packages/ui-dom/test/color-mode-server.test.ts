import { describe, expect, it, vi } from 'vitest'
import { createColorMode, getColorModePrehydrationScript } from '../src/index'
import { getColorModePrehydrationScript as fromServer } from '../src/server-dom'

describe.skipIf(typeof document !== 'undefined')('color mode on a server', () => {
  it('holds the defaults and takes no choice', () => {
    const onColorModeChange = vi.fn()
    const listener = vi.fn()
    const colorMode = createColorMode({ storage: 'cookie', onColorModeChange })
    colorMode.subscribe(listener)()
    colorMode.setPreference('dark')
    expect(colorMode.getSnapshot()).toBe(colorMode.getServerSnapshot())
    expect(colorMode.getSnapshot()).toEqual({
      preference: 'system',
      mode: undefined,
      systemMode: undefined,
      forced: false,
    })
    expect(colorMode.getServerSnapshot('dark').mode).toBe('dark')
    expect(colorMode.getSnapshot().preference).toBe('system')
    expect(onColorModeChange).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
    colorMode.destroy()
  })

  it('makes the script from the store options', () => {
    const { options } = createColorMode({ storageKey: 'theme' })
    expect(getColorModePrehydrationScript(options)).toContain(
      '("theme",false,"system",null,["dark"],null)',
    )
    expect(fromServer).toBe(getColorModePrehydrationScript)
  })
})
