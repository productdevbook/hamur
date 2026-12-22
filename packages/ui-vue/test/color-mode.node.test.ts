// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { createColorMode, useColorMode } from '../src/color-mode'

describe('useColorMode without a DOM (vue)', () => {
  it('keeps the server preference in an effect scope outside a component', () => {
    expect(typeof document).toBe('undefined')
    const scope = effectScope()
    const state = scope.run(() => useColorMode(createColorMode(), { serverPreference: 'dark' }))!
    expect(state.preference.value).toBe('dark')
    expect(state.mode.value).toBe('dark')
    scope.stop()
  })
})
