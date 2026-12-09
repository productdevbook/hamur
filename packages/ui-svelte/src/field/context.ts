import { getContext, setContext } from 'svelte'

const ItemKey = Symbol('FieldItem')

export interface FieldItemContext {
  readonly disabled: boolean
}

export const provideFieldItem = (context: FieldItemContext) => setContext(ItemKey, context)
export const useFieldItem = () =>
  getContext<FieldItemContext | undefined>(ItemKey) ?? { disabled: false }
