import { describe, expect, it } from 'vitest'
import { segmentGroupClassName, segmentGroupIndicatorClassName } from '../styles/segment-group.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

// docs/design/log/segment-group.md, The ui item: the pill's border is the 3:1 edge of the checked
// segment against the track (WCAG 1.4.11), in every preset theme, light and dark.
describe('segment contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the checked segment's border has 3:1 against the track",
    ({ theme, mode }) => {
      const values = themeTokens(theme, mode)
      const color = (token: string) => oklch(values[token])
      const track = utility(segmentGroupClassName, 'bg-')
      const pill = utility(segmentGroupIndicatorClassName, mode === 'dark' ? 'dark:bg-' : 'bg-')
      const border = utility(segmentGroupIndicatorClassName, 'border-')
      const trackRgb = over(color(track.token), track.opacity, [1, 1, 1])
      const pillRgb = over(color(pill.token), pill.opacity, trackRgb)
      const borderRgb = over(color(border.token), border.opacity, pillRgb)
      expect(contrast(borderRgb, trackRgb)).toBeGreaterThanOrEqual(3)
    },
  )
})
