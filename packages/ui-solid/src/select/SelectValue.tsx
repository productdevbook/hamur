import { createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  hasNullItemLabel,
  hasSelectedValue,
  resolveSelectedLabel,
  resolveSelectedLabels,
} from '@hamur/ui-core'
import { selectValueOf } from '@hamur/ui-dom/select'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { renderLabel } from '../internals/popups/valuePopup'
import { useSelectInstance } from './store'

export interface SelectValueState {
  /** The value of the currently selected item. */
  value: any
  /** Whether the placeholder is being displayed. */
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectValueProps extends Omit<PartProps<SelectValueState>, 'children'> {
  /**
   * Accepts a function that returns JSX to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   * @example
   * ```tsx
   * <Select.Value>
   *   {(value: string | null) => value ? labels[value] : 'No value'}
   * </Select.Value>
   * ```
   */
  children?: JSX.Element | ((value: any) => JSX.Element)
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: JSX.Element | (() => JSX.Element)
  [attribute: string]: any
}

/**
 * A text label of the currently selected item.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectValue(props: SelectValueProps): JSX.Element {
  const instance = useSelectInstance()
  const value = useSelect(instance, selectValueOf)
  const items = useSelect(instance, (_, options) => options.items)
  const itemToStringLabel = useSelect(instance, (_, options) => options.itemToStringLabel)
  const filled = useSelect(instance, (state, options) =>
    hasSelectedValue(
      selectValueOf(state, options),
      options.multiple ? 'multiple' : 'single',
      options.itemToStringValue,
    ),
  )
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)

  // What upstream renders as the `children` prop of the span. A function child is called with the
  // value, not with the state, so the content is resolved here.
  const content = (): JSX.Element => {
    const child = children()
    if (typeof child === 'function') return (child as (value: any) => JSX.Element)(value())
    if (child != null) return child
    if (!filled() && props.placeholder != null && !hasNullItemLabel(items() as never)) {
      return renderLabel(props.placeholder)
    }
    const current = value()
    if (Array.isArray(current)) {
      const labels = resolveSelectedLabels(current, items() as never, itemToStringLabel())
      return labels.flatMap((label, index) =>
        index > 0 ? [', ', renderLabel(label)] : [renderLabel(label)],
      ) as JSX.Element
    }
    return renderLabel(resolveSelectedLabel(current, items() as never, itemToStringLabel()))
  }

  return usePart(
    instance,
    'value',
    merge(omit(props, 'children', 'placeholder'), {
      get children() {
        return content()
      },
    }) as UsePartProps,
    'span',
  )
}
