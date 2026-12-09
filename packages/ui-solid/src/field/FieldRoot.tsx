import { createComponent, createEffect, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState, FieldValidate, FormValidationMode } from '@hamur/ui-core'
import { fieldPrimitive, fieldTags } from '@hamur/ui-dom/field'
import type { FieldApi, FieldScope } from '@hamur/ui-dom/field'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { PartProps } from '../internals/Element'
import { createPartContext } from '../internals/context'
import { FieldRootContext, LabelableRootContext, useFormContext } from '../internals/field'
import type { LabelableContext } from '../internals/field'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefObject } from '../internals/refs'
import { createLive, withState } from '../internals/state'
import { useFieldsetContext } from '../fieldset/context'
import { createLabelable, scopeOf } from '../internals/labelable'
import { createFieldContext } from './provide'

/** What a Field part reads of its Field: the instance, the scope it sits in and its Item's disabled. */
export interface FieldParts {
  readonly instance: AnyInstance
  readonly scope: () => FieldScope
  readonly itemDisabled: () => boolean
}

export const { Context: FieldPartsContext, use: useFieldParts } = createPartContext<FieldParts>(
  'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
)

export const apiOf = (instance: AnyInstance) => instance.api as FieldApi

const fieldRoot: RootCapability = (instance, _, props) => {
  const api = apiOf(instance)
  const labelable = (instance.options as { labelable: LabelableContext }).labelable
  const field = createFieldContext(useSelect(instance, api.context), api.validate)
  const state = createLive(() => field.state)
  const parts: FieldParts = { instance, scope: scopeOf(labelable), itemDisabled: () => false }
  createEffect(
    () => props.actionsRef as RefObject<FieldRootActions> | undefined,
    (actionsRef) => {
      if (actionsRef) actionsRef.current = { validate: api.validate }
    },
  )
  return {
    props: merge(omit(props, 'actionsRef', 'children'), {
      get children() {
        return createComponent(LabelableRootContext, {
          value: labelable,
          get children() {
            return createComponent(FieldPartsContext, {
              value: parts,
              get children() {
                return createComponent(FieldRootContext, {
                  value: field,
                  get children() {
                    return withState(props.children, state) as JSX.Element
                  },
                })
              },
            })
          },
        })
      },
    }),
  }
}

// The labelable scope is an option of the instance: the stable object its parts and controls read.
const parts = createParts(fieldPrimitive, fieldTags, fieldRoot, () => {
  const form = useFormContext()
  const fieldset = useFieldsetContext()
  const labelable = createLabelable()
  return () => ({ form: form.snapshot, fieldsetDisabled: fieldset?.disabled, labelable })
})

/**
 * Groups all parts of the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldRoot(props: FieldRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type { FieldRootState }

export interface FieldRootActions {
  validate: () => void
}

export interface FieldRootProps
  extends
    PartProps<FieldRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Identifies the field when a form is submitted.
   * Takes precedence over the `name` prop on the `<Field.Control>` component.
   */
  name?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the field is forcefully marked as invalid.
   */
  invalid?: boolean | undefined
  /**
   * Whether the field's value has changed from its initial value.
   * Useful when the field state is controlled by an external library.
   */
  dirty?: boolean | undefined
  /**
   * Whether the field has been touched.
   * Useful when the field state is controlled by an external library.
   */
  touched?: boolean | undefined
  /**
   * A function for custom validation. Return a string or an array of strings with the error
   * message(s) when the value is invalid, or `null` when it is valid. It can return a promise.
   */
  validate?: FieldValidate | undefined
  /**
   * Determines when the field should be validated.
   * This takes precedence over the `validationMode` prop on `<Form>`.
   */
  validationMode?: FormValidationMode | undefined
  /**
   * How long to wait between `validate` callbacks if `validationMode="onChange"` is used.
   * Specified in milliseconds.
   * @default 0
   */
  validationDebounceTime?: number | undefined
  /**
   * A ref to imperative actions.
   *
   * - `validate`: Validates the field when called.
   */
  actionsRef?: RefObject<FieldRootActions> | undefined
}

export namespace FieldRoot {
  export type State = FieldRootState
  export type Props = FieldRootProps
  export type Actions = FieldRootActions
}
