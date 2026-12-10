import { createPartContext } from '../internals/context'

export interface FieldsetContext {
  readonly disabled: boolean
  readonly legendId: string | undefined
  setLegendId(update: (current: string | undefined) => string | undefined): void
}

const { Context, useOptional } = createPartContext<FieldsetContext>(
  'Base UI: FieldsetRootContext is missing. Fieldset parts must be placed within <Fieldset.Root>.',
)

export const FieldsetRootContext = Context
/** The nearest `Fieldset.Root`'s context, or `null` outside one. */
export const useFieldsetContext = useOptional
