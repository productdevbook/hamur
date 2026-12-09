import { createContext, useContext } from 'solid-js'

export interface FieldItemContext {
  readonly disabled: boolean
}

export const FieldItemContext = createContext<FieldItemContext | null>(null)

const defaultFieldItemContext: FieldItemContext = { disabled: false }

/** The nearest `Field.Item`'s disabled state; never disabled outside one. */
export function useFieldItemContext(): FieldItemContext {
  return useContext(FieldItemContext) ?? defaultFieldItemContext
}
