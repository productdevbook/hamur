import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { clipboardParts } from './ClipboardRoot'
import type { ClipboardRootState } from './ClipboardRoot'

/**
 * Names the Input and, with its own text, the Trigger.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardLabel(props: ClipboardLabelProps): JSX.Element {
  return createComponent(clipboardParts.Label, props as never)
}

export interface ClipboardLabelState extends ClipboardRootState {}

export interface ClipboardLabelProps
  extends
    PartProps<ClipboardLabelState>,
    Omit<JSX.LabelHTMLAttributes<HTMLLabelElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace ClipboardLabel {
  export type State = ClipboardLabelState
  export type Props = ClipboardLabelProps
}

/**
 * A read-only text field holding the value, selected on focus so it can be copied by hand.
 * A copy from it counts as `copied`. Stays focusable while the component is disabled.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardInput(props: ClipboardInputProps): JSX.Element {
  return createComponent(clipboardParts.Input, props as never)
}

export interface ClipboardInputState extends ClipboardRootState {}

export interface ClipboardInputProps
  extends
    PartProps<ClipboardInputState>,
    Omit<
      JSX.InputHTMLAttributes<HTMLInputElement>,
      'class' | 'style' | 'ref' | 'children' | 'value' | 'defaultValue' | 'type' | 'id'
    > {
  id?: string | undefined
}

export namespace ClipboardInput {
  export type State = ClipboardInputState
  export type Props = ClipboardInputProps
}

/**
 * The Trigger's icon or text for each status, hidden from assistive technology: the status region
 * says the result. Pick its content from the state with `render` or `className`, or with CSS on
 * the data attributes.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardIndicator(props: ClipboardIndicatorProps): JSX.Element {
  return createComponent(clipboardParts.Indicator, props as never)
}

export interface ClipboardIndicatorState extends ClipboardRootState {}

export interface ClipboardIndicatorProps
  extends
    PartProps<ClipboardIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ClipboardIndicator {
  export type State = ClipboardIndicatorState
  export type Props = ClipboardIndicatorProps
}
