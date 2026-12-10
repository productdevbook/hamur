'use client'
/**
 * The renderer's public surface (`@hamur/ui-react/primitive`, 02 · Generic renderers,
 * Extension): parts for any primitive, a built-in one extended with `withBehavior` among them,
 * and `usePart` for a part written by hand.
 */
import type * as React from 'react'
import type { Primitive, SlotName } from '@hamur/ui-core/primitive/index'
import {
  createParts as createPrimitiveParts,
  instanceContext,
  pascal,
  usePart as renderPart,
  useRootInstance,
} from './internals/primitive'
import type { PartProps, Parts, Tags, UsePartProps } from './internals/primitive'
import { anchoredPopupParts } from './internals/primitive-popup-anchored'

export type { PartProps, Parts, Tags }

/**
 * The parts of `primitive`: `Root`, and one part per slot of `tags`, rendered as that tag. A
 * popup primitive (Popover, extended or not) gets the popup layer's parts.
 */
export function createParts<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
): Parts<P, T> {
  return (
    primitive.capabilities.popup
      ? anchoredPopupParts(primitive, tags as Record<string, string>, pascal(primitive.name))
      : createPrimitiveParts(primitive, tags)
  ) as never
}

/**
 * Renders the part of `slot` of the instance of `primitive`'s Root around it, as `tag` unless
 * `render` says otherwise: a part written by hand, for a built-in slot or one a behavior added.
 */
export function usePart<P extends Primitive, K extends SlotName<P>>(
  primitive: P,
  slot: K,
  props: PartProps<P, K>,
  tag?: string,
): React.ReactElement | null {
  const name = pascal(primitive.name)
  return renderPart(
    useRootInstance(instanceContext(primitive), name),
    slot,
    props as UsePartProps,
    tag,
  )
}
