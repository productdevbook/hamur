import { createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldValidityData } from '@hamur/ui-core'
import { useSelect } from '../internals/primitive'
import { apiOf, useFieldParts } from './FieldRoot'
import type { TransitionStatus } from '../internals/transition'

/**
 * Used to display a custom message based on the field's validity.
 * Requires `children` to be a function that accepts field validity state as an argument.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldValidity(props: FieldValidityProps): JSX.Element {
  const { instance } = useFieldParts()
  const validity = useSelect(instance, apiOf(instance).validity)
  return createMemo(() =>
    props.children(validity() as FieldValidityState),
  ) as unknown as JSX.Element
}

export interface FieldValidityState extends Omit<FieldValidityData, 'state'> {
  validity: FieldValidityData['state']
  transitionStatus: TransitionStatus
}

export interface FieldValidityProps {
  children: (state: FieldValidityState) => JSX.Element
}

export namespace FieldValidity {
  export type State = FieldValidityState
  export type Props = FieldValidityProps
}
