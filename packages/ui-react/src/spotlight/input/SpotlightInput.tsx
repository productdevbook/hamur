'use client'
import type * as React from 'react'
import { ComboboxInput } from '../../combobox/input/ComboboxInput'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { ComboboxInputState } from '../../combobox/input/ComboboxInput'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A text input to search the commands. It is a combobox that controls the list, and the
 * popup's initial focus.
 * Renders an `<input>` element.
 */
export const SpotlightInput = spotlightCommandPart(ComboboxInput) as unknown as SpotlightInput

export interface SpotlightInput {
  (componentProps: SpotlightInputProps & React.RefAttributes<HTMLInputElement>): React.JSX.Element
}

export interface SpotlightInputState extends ComboboxInputState {}

export interface SpotlightInputProps extends BaseUIComponentProps<'input', SpotlightInputState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace SpotlightInput {
  export type State = SpotlightInputState
  export type Props = SpotlightInputProps
}
