import { describe, expect, it } from 'vitest'
import { alphabetIndexItemClassName } from '../styles/alphabet-index.ts'
import { announcementBannerRegionClassName } from '../styles/announcement-banner.ts'
import { bottomNavigationBadgeClassName } from '../styles/bottom-navigation.ts'
import { drillDownMenuClassName } from '../styles/drill-down-menu.ts'
import { headerRowClassName } from '../styles/header.ts'
import { linkCardClassName } from '../styles/link-card.ts'
import { listDetailItemClassName } from '../styles/list-detail.ts'
import { saveBarSaveClassName } from '../styles/save-bar.ts'
import { sectionNavLinkClassName } from '../styles/section-nav.ts'
import { tableOfContentsLinkClassName } from '../styles/table-of-contents.ts'
import { contrast, oklch, themeCases, themeTokens } from './contrast.ts'

const pairs = [
  ['Active letter', alphabetIndexItemClassName, 'data-active:', 'primary', 'primary-foreground'],
  ['Notice', announcementBannerRegionClassName, '', 'card', 'card-foreground'],
  ['Badge', bottomNavigationBadgeClassName, '', 'primary', 'primary-foreground'],
  ['Menu', drillDownMenuClassName, '', 'card', 'card-foreground'],
  ['Row', headerRowClassName, '', 'background', 'foreground'],
  ['Card', linkCardClassName, '', 'card', 'card-foreground'],
  ['Selection', listDetailItemClassName, 'data-selected:', 'primary', 'primary-foreground'],
  ['Save', saveBarSaveClassName, '', 'primary', 'primary-foreground'],
  ['Section link', sectionNavLinkClassName, 'hover:', 'muted', 'foreground'],
  ['Current heading', tableOfContentsLinkClassName, 'data-active:', 'accent', 'foreground'],
] as const

describe.each(themeCases)('Navigation text in $theme $mode', ({ theme, mode }) => {
  const values = themeTokens(theme, mode)
  it.each(pairs)('%s has 4.5:1 contrast', (_, classes, state, background, text) => {
    expect(classes.split(' ')).toContain(state + 'bg-' + background)
    if (text !== 'foreground' || !state)
      expect(classes.split(' ')).toContain(state + 'text-' + text)
    expect(contrast(oklch(values[text]).rgb, oklch(values[background]).rgb)).toBeGreaterThanOrEqual(
      4.5,
    )
  })
})
