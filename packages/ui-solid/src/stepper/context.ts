import { createContext, createUniqueId, merge, useContext } from 'solid-js'
import type { StepperItemRef } from '@hamur/ui-dom/stepper'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useBaseUiId } from '../internals/ids'
import { useStepperInstance } from './StepperRoot'

/** The Item's `{ value, disabled, optional }`, which its parts read. */
export const StepperItemContext = createContext<(() => StepperItemRef) | null>(null)

export function useStepperItem(optional?: boolean) {
  const item = useContext(StepperItemContext)
  if (!item && !optional) {
    throw new Error(
      'Base UI: StepperItemContext is missing. Stepper.Trigger, Indicator, Title, Description ' +
        'and Separator must be placed within <Stepper.Item>.',
    )
  }
  return item
}

interface ItemPartOptions {
  /** The part is a roving item or names an element: it takes a key of its own. */
  key?: boolean
  /** The part reads its id from the author or generates one, as React's `useBaseUiId`. */
  id?: boolean
  /** The part may be placed outside an Item. */
  optional?: boolean
}

/** A part of an Item: the Item's ref, a key of its own and, when asked, its id. */
export function useItemPart(
  slot: string,
  props: object,
  tag: string,
  { key, id, optional }: ItemPartOptions = {},
  instance = useStepperInstance(),
) {
  const item = useStepperItem(optional)
  const partKey = createUniqueId()
  const generated = useBaseUiId(() => (props as { id?: string }).id)
  // `merge`, not a copy of the props: a prop the author adds later (an Item's `disabled`) reaches the part.
  const own: Record<string, unknown> = {
    partKey,
    get item() {
      return item?.()
    },
  }
  if (key) own.key = partKey
  if (id) Object.defineProperty(own, 'id', { get: generated, enumerable: true })
  return usePart(instance, slot, merge(props, own) as UsePartProps, tag)
}
