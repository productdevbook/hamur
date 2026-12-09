import { createComponent, merge, onSettled, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { markInitialLiveRegionText } from '@hamur/ui-dom/popups/filterDropdown'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxStatusState {}

export interface ComboboxStatusProps extends PartProps<ComboboxStatusState> {
  [attribute: string]: any
}

/**
 * A status element that announces filtering results to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxStatus(props: ComboboxStatusProps): JSX.Element {
  let element: HTMLElement | null = null
  onSettled(() => untrack(() => markInitialLiveRegionText(element)))
  return createComponent(
    parts.Status,
    merge(props, {
      get ref() {
        return [(target: HTMLElement) => (element = target), props.ref]
      },
    }) as never,
  )
}
