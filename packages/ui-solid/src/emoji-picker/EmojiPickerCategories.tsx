import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * The toolbar of buttons that scroll to a group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerCategories(props: EmojiPickerCategoriesProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'categories', props as UsePartProps, 'div')
}

export interface EmojiPickerCategoriesState {}

export interface EmojiPickerCategoriesProps
  extends
    PartProps<EmojiPickerCategoriesState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerCategories {
  export type State = EmojiPickerCategoriesState
  export type Props = EmojiPickerCategoriesProps
}
