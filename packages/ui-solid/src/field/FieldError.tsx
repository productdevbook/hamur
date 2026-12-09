import { For, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import { apiOf, useFieldParts } from './FieldRoot'
import type { TransitionStatus } from '../internals/transition'

function renderMessage(value: string | string[] | undefined | null): JSX.Element {
  if (Array.isArray(value)) {
    return value.length > 1 ? (
      <ul>
        <For each={value}>{(item) => <li>{item}</li>}</For>
      </ul>
    ) : (
      value[0]
    )
  }
  return value
}

/**
 * An error message displayed if the field control fails validation.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldError(props: FieldErrorProps): JSX.Element {
  const { instance, scope } = useFieldParts()
  const key = useBaseUiId()()
  return usePart(
    instance,
    'error',
    merge(props, {
      key,
      get id() {
        return props.id ?? key
      },
      get scope() {
        return scope()
      },
      // The message follows the Error's state, which changes with the validity data.
      get children() {
        return (
          props.children ??
          ((state: FieldErrorState) => {
            void state.valid
            return renderMessage(apiOf(instance).errorMessage(key, props.match))
          })
        )
      },
    }) as never,
    'div',
  )
}

export interface FieldErrorState extends FieldRootState {
  transitionStatus: TransitionStatus
}

export interface FieldErrorProps
  extends
    PartProps<FieldErrorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The id of the error element; a generated one is used otherwise.
   */
  id?: string | undefined
  /**
   * Determines whether to show the error message according to the field's `ValidityState`.
   * Specifying `true` will always show the error message, and lets external libraries
   * control the visibility.
   */
  match?: boolean | keyof ValidityState | undefined
}

export namespace FieldError {
  export type State = FieldErrorState
  export type Props = FieldErrorProps
}
