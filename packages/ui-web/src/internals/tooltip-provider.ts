import { instanceOf, parentOf } from './primitive'
import { ELEMENT_PREFIX } from './prefix'

const PROVIDER = `${ELEMENT_PREFIX}-tooltip-provider`

/** The instance of the closest `<hamur-tooltip-provider>`, the delay group a trigger joins. */
export function tooltipProviderOf(host: Element) {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === PROVIDER) return instanceOf(node) ?? null
  return null
}
