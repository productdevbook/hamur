import { createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isSelectItemSelected, selectValueOf } from '@hamur/ui-dom/select'
import type {
  ValueItemIndicatorProps,
  ValueItemIndicatorState,
} from '../internals/popups/ValueItemIndicator'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSelectInstance, useSelectItemValue } from './store'

export type SelectItemIndicatorState = ValueItemIndicatorState

export interface SelectItemIndicatorProps extends ValueItemIndicatorProps {
  /** Whether to keep the HTML element in the DOM when the item is not selected. */
  keepMounted?: boolean | undefined
}

/**
 * Indicates whether the select item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItemIndicator(props: SelectItemIndicatorProps): JSX.Element {
  const instance = useSelectInstance()
  const value = useSelectItemValue()
  const current = useSelect(instance, selectValueOf)
  const selected = createMemo(() => {
    current()
    return isSelectItemSelected(instance.state as never, instance.options as never, value())
  })
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(selected, ref)
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      partKey: createUniqueId(),
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get value() {
        return value()
      },
      get keepMounted() {
        return props.keepMounted || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
      get children() {
        return props.children ?? '✔️'
      },
    }) as UsePartProps,
    'span',
  )
}
