import type {
  CompositeChangeEventDetails,
  CompositeChangeReason,
  CompositeItemState as CoreItemState,
  CompositeMapEntry,
  CompositeOrientation,
  CompositeRootState as CoreRootState,
} from '@hamur/ui-core'
import { compositePrimitive, compositeTags, guessCompositeIndex } from '@hamur/ui-dom/composite'
import type { CompositeApi } from '@hamur/ui-dom/composite'
import type { CompositeGridItemSize } from '@hamur/ui-dom/popups/gridNavigation'
import type { ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import { useDirection } from '../direction'
import { useBaseUiId } from '../internals'
import { createParts, modelChange, withoutModels } from '../primitive'
import type { PartLife, RootCapability, WithProps } from '../primitive'
import { withoutAttrs } from '../primitive-form'

export type CompositeRootState = CoreRootState
export type CompositeItemState = CoreItemState
export type CompositeRootOrientation = CompositeOrientation
export type CompositeRootChangeEventReason = CompositeChangeReason
export type CompositeRootChangeEventDetails = CompositeChangeEventDetails
export type CompositeRootMapEntry<Metadata = unknown> = CompositeMapEntry<Metadata>
export type CompositeRootItemSize = CompositeGridItemSize
export type CompositeRootModifierKey = ModifierKey

export const CompositeRootDataAttributes = {
  /** Indicates the orientation of the composite: `horizontal`, `vertical` or `both`. */
  orientation: 'data-orientation',
} as const

export const CompositeItemDataAttributes = {
  /** Present when the item is disabled. */
  disabled: 'data-disabled',
  /** Present when the item remains focusable when disabled. */
  focusable: 'data-focusable',
  /** Indicates the orientation of the composite: `horizontal`, `vertical` or `both`. */
  orientation: 'data-orientation',
} as const

/** The roving focus follows the text direction; `v-model:highlightedIndex` follows its changes. */
const root: RootCapability = {
  props: {},
  before(props, attrs) {
    const onHighlightedIndexChange = modelChange(props, attrs, 'highlightedIndex')
    return () => ({ onHighlightedIndexChange })
  },
  setup(instance) {
    const direction = useDirection()
    return {
      attrs(rest) {
        ;(instance.api as CompositeApi).setRtl(direction.value === 'rtl')
        return withoutModels(rest, ['highlightedIndex'])
      },
      after: () => [],
    }
  },
}

/**
 * An Item's roving key, its guessed index until the first map, and the roving tab stop in place of
 * the author's `tabindex`.
 */
const itemLife: PartLife = (instance, props, attrs) => {
  const key = useBaseUiId().value
  return {
    attrs: withoutAttrs(attrs, ['tabindex', 'tabIndex']),
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'partKey'
          ? key
          : name === 'guess'
            ? props.index === undefined
              ? guessCompositeIndex(instance, key)
              : undefined
            : Reflect.get(target, name, receiver),
    }),
  }
}

const parts = createParts(compositePrimitive, compositeTags, root, { item: itemLife })

/**
 * Groups items into one tab stop and moves focus between them with the arrow keys.
 * Renders a `<div>` element.
 */
export const CompositeRoot: WithProps<
  typeof parts.Root,
  {
    onHighlightedIndexChange?:
      | ((index: number, eventDetails: CompositeChangeEventDetails) => void)
      | undefined
  }
> = parts.Root

/**
 * An item of the composite: the one that holds the tab stop has `tabindex="0"`, the others `-1`.
 * Renders a `<div>` element.
 */
export const CompositeItem = parts.Item

export const Composite = {
  Root: CompositeRoot,
  Item: CompositeItem,
}
