import { SECTION_NAV_DEFAULTS } from '@hamur/ui-core'
import { getIndicatorPrehydrationScript } from './indicator-prehydration'

/**
 * The inline script of `SectionNav.Indicator`'s `renderBeforeHydration`, rendered right after it in
 * server HTML: it places the Indicator over the active Link and, unless the Root turned it off,
 * scrolls the row to that Link, before the first paint.
 */
export function getSectionNavPrehydrationScript(
  options: { scrollActiveIntoView?: boolean | undefined } = {},
) {
  return getIndicatorPrehydrationScript({
    container: 'ul,ol,[role="list"]',
    find: 'Array.prototype.find.call(e.querySelectorAll("[aria-current][data-active]"),function(o){return!o.closest("[hidden]")})',
    marker: 'data-active',
    prefix: '--active-link-',
    follow: true,
    scroll: options.scrollActiveIntoView ?? SECTION_NAV_DEFAULTS.scrollActiveIntoView,
  })
}
