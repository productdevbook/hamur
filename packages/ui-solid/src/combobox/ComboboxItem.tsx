import { createComponent, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import {
  ComboboxItemContext,
  useCollectionIndexContext,
  useComboboxInstance,
  useComboboxRowContext,
} from './store'

export interface ComboboxItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
}

export interface ComboboxItemProps extends PartProps<ComboboxItemState> {
  /**
   * The index of the item in the list. Improves performance when specified by avoiding the need to calculate the index automatically from the DOM.
   */
  index?: number | undefined
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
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
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItem(props: ComboboxItemProps): JSX.Element {
  const instance = useComboboxInstance()
  const row = useVirtualizerItem()
  const isRow = useComboboxRowContext()
  const collection = useCollectionIndexContext()
  const own = merge(untrack(() => row?.elementProps) ?? {}, props, {
    partKey: createUniqueId(),
    get index() {
      const given = props.index
      // The template is called once per item: an index it handed on follows the item.
      if (collection && given === collection.initial) return collection.index()
      return given ?? row?.index
    },
    isRow,
  })
  return createComponent(ComboboxItemContext, {
    value: () => props.value ?? null,
    get children() {
      return usePart(instance, 'item', own as UsePartProps, 'div')
    },
  })
}
