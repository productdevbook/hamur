'use client'
import type * as React from 'react'
import { fieldsetPrimitive, fieldsetTags } from '@hamur/ui-core/fieldset'
import type { FieldsetApi } from '@hamur/ui-core/fieldset'
import { createParts, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { FieldsetRootContext, useFieldsetRootContext } from './FieldsetRootContext'

/** The Root's Fieldset context (today's contract, which Field and the group controls read). */
const fieldsetRoot: RootCapability = (instance, _, { children, ...props }) => {
  const api = instance.api as FieldsetApi
  const context = useSelect(instance, api.context) as FieldsetRootContext
  return {
    props: {
      ...props,
      children: (
        <FieldsetRootContext.Provider value={context}>
          {children as React.ReactNode}
        </FieldsetRootContext.Provider>
      ),
    },
  }
}

const parts = createParts(fieldsetPrimitive, fieldsetTags, fieldsetRoot)
const Root = parts.Root as unknown as React.FC<FieldsetRoot.Props & { parentDisabled?: boolean }>

/**
 * Groups a shared legend with related controls.
 * Renders a `<fieldset>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function FieldsetRoot(componentProps: FieldsetRoot.Props) {
  return <Root {...componentProps} parentDisabled={useFieldsetRootContext(true)?.disabled} />
}

/**
 * An accessible label that is automatically associated with the fieldset.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export const FieldsetLegend = parts.Legend as unknown as React.FC<FieldsetLegend.Props>

export interface FieldsetRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FieldsetRootProps extends BaseUIComponentProps<'fieldset', FieldsetRootState> {}

export namespace FieldsetRoot {
  export type State = FieldsetRootState
  export type Props = FieldsetRootProps
}

export interface FieldsetLegendState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FieldsetLegendProps extends BaseUIComponentProps<'div', FieldsetLegendState> {}

export namespace FieldsetLegend {
  export type State = FieldsetLegendState
  export type Props = FieldsetLegendProps
}
