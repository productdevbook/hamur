import { describe, expect, it } from 'vitest'
import { textareaAutosizeClassName } from '../styles/textarea-autosize.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

function ground(values: Record<string, string>, mode: string) {
  const page = over(oklch(values.background), 1, [1, 1, 1])
  const fill = mode === 'dark' ? utility(textareaAutosizeClassName, 'dark:bg-') : null
  return fill ? over(oklch(values[fill.token]), fill.opacity, page) : page
}

describe('textarea contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the placeholder's foreground has 4.5:1 against the textarea's background",
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const below = ground(values, mode)
      const color = utility(textareaAutosizeClassName, 'placeholder:text-')
      const placeholder = over(oklch(values[color.token]), color.opacity, below)
      expect(contrast(placeholder, below)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(themeCases)(
    "$theme $mode: the text's foreground has 4.5:1 against the textarea's background",
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const below = ground(values, mode)
      const text = over(oklch(values.foreground), 1, below)
      expect(contrast(text, below)).toBeGreaterThanOrEqual(4.5)
    },
  )
})
