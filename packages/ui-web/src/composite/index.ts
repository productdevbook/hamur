import { compositePrimitive, compositeTags, guessCompositeIndex } from '@hamur/ui-dom/composite'
import type { CompositeApi } from '@hamur/ui-dom/composite'
import { keyOf, watchRtl } from '../internals/composite'
import { changeEvents } from '../internals/own-parts'
import { defineParts, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

export type {
  CompositeChangeEventDetails,
  CompositeChangeReason,
  CompositeItemState,
  CompositeMapEntry,
  CompositeOrientation,
  CompositeRootState,
} from '@hamur/ui-core'

/** An item's key, and its guessed index (its render order) until the first map. */
const item: PartHooks = {
  options(host) {
    const key = keyOf(host)
    const root = host.parentElement?.closest(`${ELEMENT_PREFIX}-composite`)
    const instance = root && instanceOf(root)
    return {
      key,
      guess:
        instance && (host as { index?: number }).index === undefined
          ? guessCompositeIndex(instance, key)
          : undefined,
    }
  },
}

const parts = defineParts(compositePrimitive, compositeTags, {
  parts: {
    // The roving focus follows the direction of the closest DirectionProvider, not `dir`.
    root: {
      options: changeEvents('onHighlightedIndexChange', 'onMapChange'),
      bind: (_, instance, { host }) =>
        watchRtl(host, instance.api as CompositeApi, true),
    },
    item,
  },
})

/**
 * Groups items into one tab stop and moves focus between them with the arrow keys:
 * `<hamur-composite>` around `<hamur-composite-item>`s.
 */
export const Composite = { Root: parts.Root, Item: parts.Item }
