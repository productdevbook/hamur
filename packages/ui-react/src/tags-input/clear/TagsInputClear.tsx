'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

const Context = instanceContext(tagsInputPrimitive)

/**
 * Removes every removable tag and the Input's text, then focuses the Input. Rendered while there
 * is something to clear. It has no default name: give it one.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputClear = function TagsInputClear(componentProps: TagsInputClear.Props) {
  return usePart(
    useRootInstance(Context, 'TagsInput'),
    'clear',
    componentProps as UsePartProps,
    'button',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TagsInputClearState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether there is something to clear.
   */
  visible: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface TagsInputClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TagsInputClearState> {
  /**
   * Whether the component should remain mounted in the DOM when there is nothing to clear.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TagsInputClear {
  export type State = TagsInputClearState
  export type Props = TagsInputClearProps
}
