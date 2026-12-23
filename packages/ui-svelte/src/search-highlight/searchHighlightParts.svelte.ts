import {
  provideDefaultFieldContext,
  provideDefaultFormContext,
  provideDefaultLabelableContext,
  provideNoFieldset,
} from '../internals/internals.svelte'
import { nameComponent } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

nameComponent('search-highlight', 'SearchHighlight')

/** The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it. */
export function provideSearchBoundary() {
  provideDefaultFieldContext()
  provideDefaultLabelableContext()
  provideDefaultFormContext()
  provideNoFieldset()
}

export function useSearchHighlightStep(slotProps: () => Props, restProps: () => Props) {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': restProps()['aria-label'],
      'aria-labelledby': restProps()['aria-labelledby'],
    }),
    rest: restProps,
  }
}
