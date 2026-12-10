import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TagsInputError } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getTagsInputCount, tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { invoke, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TagsInputRootState } from './TagsInputRoot'

const RESTORING = ['onInput', 'onPaste', 'onDrop', 'onCompositionEnd']

/** A controlled or canceled change leaves the text as it was: the DOM gets it back, as React's controlled input. */
const restoreText = (instance: AnyInstance, props: object) =>
  Object.fromEntries(
    RESTORING.map((name) => [
      name,
      (event: Event) => {
        invoke((props as Record<string, unknown>)[name], event)
        const element = event.currentTarget as HTMLInputElement
        queueMicrotask(() => {
          const text = (instance.state as unknown as { inputValue: string }).inputValue
          if (element.value !== text) element.value = text
        })
      },
    ]),
  )

/**
 * The text field new tags are typed into. Place it after the List. It is described by the count
 * of tags, rendered as its next sibling.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputInput(props: TagsInputInputProps): JSX.Element {
  const instance = useRootInstance(tagsInputPrimitive, 'TagsInput')
  const count = useSelect(instance, getTagsInputCount as (state: any, options: any) => string)
  const countId = useBaseUiId()
  const own = merge(props, restoreText(instance, props), {
    get 'aria-describedby'() {
      return (props as Record<string, unknown>)['aria-describedby'] ?? countId()
    },
  }) as UsePartProps
  return [
    usePart(instance, 'input', own, 'input'),
    usePart(
      instance,
      'count',
      {
        id: countId(),
        get children() {
          return count()
        },
      },
      'span',
    ),
  ]
}

export interface TagsInputInputState extends TagsInputRootState {
  /**
   * The first error of the last refused entry, until the text changes.
   */
  rejected: TagsInputError | null
}

export interface TagsInputInputProps
  extends
    PartProps<TagsInputInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagsInputInput {
  export type State = TagsInputInputState
  export type Props = TagsInputInputProps
}
