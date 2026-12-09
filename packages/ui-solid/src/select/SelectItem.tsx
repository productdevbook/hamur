import { createComponent, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import { SelectItemContext, useSelectInstance } from './store'

export interface SelectItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
}

export interface SelectItemProps extends PartProps<SelectItemState> {
  /**
   * A unique value that identifies this select item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Specifies the text label to use when the item is matched during keyboard text navigation.
   *
   * Defaults to the item text content if not provided.
   */
  label?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * An individual option in the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItem(props: SelectItemProps): JSX.Element {
  const instance = useSelectInstance()
  const row = useVirtualizerItem()
  const own = merge(untrack(() => row?.elementProps) ?? {}, props, {
    key: createUniqueId(),
    get index() {
      return row?.index
    },
  })
  return createComponent(SelectItemContext, {
    value: () => props.value ?? null,
    get children() {
      return usePart(instance, 'item', own as UsePartProps, 'div')
    },
  })
}
