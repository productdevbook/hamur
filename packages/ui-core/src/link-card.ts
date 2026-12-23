export interface LinkCardState {
  linked: boolean
}

export interface LinkCardPressFacts {
  type: 'click' | 'auxclick'
  button: number
  defaultPrevented: boolean
  onSurface: boolean
  insideControl: boolean
  textSelected: boolean
  href: boolean
}

export type LinkCardPress = 'click' | 'open' | 'ignore'

export function getLinkCardPress(facts: LinkCardPressFacts): LinkCardPress {
  if (
    facts.defaultPrevented ||
    !facts.onSurface ||
    facts.insideControl ||
    facts.textSelected ||
    !facts.href
  ) {
    return 'ignore'
  }
  if (facts.type === 'click') return facts.button === 0 ? 'click' : 'ignore'
  return facts.button === 1 ? 'open' : 'ignore'
}

export function getLinkCardOpenFeatures(rel: string) {
  return rel.toLowerCase().split(/\s+/).includes('noreferrer') ? 'noopener,noreferrer' : 'noopener'
}

export const LINK_CARD_LINKS_WARNING =
  'LinkCard: a Root has more than one Link, so a press on the surface has more than one place to ' +
  'go and follows the first in document order. Render one <LinkCard.Link> in each Root, and a ' +
  'plain `<a>` for the other links.'
