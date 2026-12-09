import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxInput } from '../combobox/ComboboxInput'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { ComboboxInputState } from '../combobox/ComboboxInput'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightInputState extends ComboboxInputState {}

export interface SpotlightInputProps extends PartProps<SpotlightInputState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

/**
 * A text input to search the commands. It is a combobox that controls the list, and the
 * popup's initial focus.
 * Renders an `<input>` element.
 */
export function SpotlightInput(props: SpotlightInputProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxInput, props as never)
}
