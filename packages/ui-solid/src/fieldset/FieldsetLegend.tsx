import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './FieldsetRoot'

/**
 * An accessible label that is automatically associated with the fieldset.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function FieldsetLegend(props: FieldsetLegendProps): JSX.Element {
  return createComponent(parts.Legend, props as never)
}

export interface FieldsetLegendState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FieldsetLegendProps
  extends
    PartProps<FieldsetLegendState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The id of the legend; a generated one is used otherwise.
   */
  id?: string | undefined
}

export namespace FieldsetLegend {
  export type State = FieldsetLegendState
  export type Props = FieldsetLegendProps
}
