import { createComponent, createMemo, merge, omit, onSettled, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { markInitialLiveRegionText } from '@hamur/ui-dom/popups/filterDropdown'
import type { PartProps } from '../internals/Element'
import { useSelect } from '../internals/primitive'
import { parts } from './ComboboxRoot'
import { useComboboxInstance } from './store'

export interface ComboboxEmptyState {}

export interface ComboboxEmptyProps extends PartProps<ComboboxEmptyState> {
  [attribute: string]: any
}

const emptyOf = (state: { empty: boolean }) => state.empty

/**
 * Renders its children only when the list is empty.
 * Keep it mounted to announce changes to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxEmpty(props: ComboboxEmptyProps): JSX.Element {
  const empty = useSelect(useComboboxInstance(), emptyOf)
  let element: HTMLElement | null = null
  onSettled(() => untrack(() => markInitialLiveRegionText(element)))
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => (empty() ? props.children : null))
  return createComponent(
    parts.Empty,
    merge(omit(props, 'children'), {
      get ref() {
        return [(target: HTMLElement) => (element = target), props.ref]
      },
      get children() {
        return children()
      },
    }) as never,
  )
}
