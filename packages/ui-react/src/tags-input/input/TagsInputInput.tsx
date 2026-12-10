'use client'
import * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { TagsInputError } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagsInputRootState } from '../root/TagsInputRoot'
import { getTagsInputCount } from '@hamur/ui-dom/tags-input'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import { NOOP } from '../../internals/noop'
import { useBaseUiId } from '../../internals/useBaseUiId'

const Context = instanceContext(tagsInputPrimitive)

/**
 * The text field new tags are typed into. Place it after the List. It is described by the count
 * of tags, rendered as its next sibling.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputInput = function TagsInputInput(componentProps: TagsInputInput.Props) {
  const instance = useRootInstance(Context, 'TagsInput')
  const count = useSelect(instance, getTagsInputCount as (state: any, options: any) => string)
  const countId = useBaseUiId()
  const own = componentProps as { onChange?: unknown; 'aria-describedby'?: string }
  const onChange = own.onChange ?? NOOP
  const describedBy = own['aria-describedby'] ?? countId
  return (
    <React.Fragment>
      {usePart(
        instance,
        'input',
        // Bound before a wrapping part (an Autocomplete's Input): its skip of its own handlers
        // on the native event must not skip the Input's.
        { ...componentProps, onChange, 'aria-describedby': describedBy, bindFirst: true },
        'input',
      )}
      {usePart(instance, 'count', { id: countId, children: count }, 'span')}
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface TagsInputInputState extends TagsInputRootState {
  /**
   * The first error of the last refused entry, until the text changes.
   */
  rejected: TagsInputError | null
}

export interface TagsInputInputProps extends BaseUIComponentProps<'input', TagsInputInputState> {}

export namespace TagsInputInput {
  export type State = TagsInputInputState
  export type Props = TagsInputInputProps
}
