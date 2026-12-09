import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'
import { ComboboxPortalContext } from './store'

export interface ComboboxPortalState {}

export interface ComboboxPortalProps extends PartProps<ComboboxPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is closed.
   * Ensures that the popup is rendered when the combobox is closed so the items can register.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** A parent element to render the portal element into. */
  container?: any
  [attribute: string]: any
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPortal(props: ComboboxPortalProps): JSX.Element {
  return createComponent(ComboboxPortalContext, {
    value: {
      get keepMounted() {
        return Boolean(props.keepMounted)
      },
    },
    get children() {
      return createComponent(parts.Portal, props as never)
    },
  })
}
