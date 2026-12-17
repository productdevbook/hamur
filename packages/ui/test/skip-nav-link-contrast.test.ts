import { describe, expect, it } from 'vitest'
import { contrast, oklch, themeCases, themeTokens } from './contrast.ts'

describe('revealed link contrast', () => {
  it.each(themeCases)(
    '$theme $mode: its text has 4.5:1 against its primary ground',
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const color = (token: string) => oklch(values[token]).rgb
      expect(contrast(color('primary-foreground'), color('primary'))).toBeGreaterThanOrEqual(4.5)
    },
  )
})
