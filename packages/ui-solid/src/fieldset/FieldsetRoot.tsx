import { createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fieldsetPrimitive, fieldsetTags } from '@hamur/ui-core/fieldset'
import type { FieldsetApi } from '@hamur/ui-core/fieldset'
import type { PartProps } from '../internals/Element'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { createLive, withState } from '../internals/state'
import { FieldsetRootContext, useFieldsetContext } from './context'
import type { FieldsetContext } from './context'

const fieldsetRoot: RootCapability = (instance, _, props) => {
  const context = createLive(
    useSelect(instance, (instance.api as FieldsetApi).context),
  ) as FieldsetContext
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(FieldsetRootContext, {
          value: context,
          get children() {
            return withState(props.children, context) as JSX.Element
          },
        })
      },
    }),
  }
}

export const parts = createParts(fieldsetPrimitive, fieldsetTags, fieldsetRoot, () => {
  const parent = useFieldsetContext()
  return () => ({ parentDisabled: Boolean(parent?.disabled) })
})

/**
 * Groups a shared legend with related controls.
 * Renders a `<fieldset>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function FieldsetRoot(props: FieldsetRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface FieldsetRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FieldsetRootProps
  extends
    PartProps<FieldsetRootState>,
    Omit<JSX.FieldsetHTMLAttributes<HTMLFieldSetElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace FieldsetRoot {
  export type State = FieldsetRootState
  export type Props = FieldsetRootProps
}
