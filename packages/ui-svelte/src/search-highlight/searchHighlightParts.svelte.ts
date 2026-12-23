import {
  provideDefaultFieldContext,
  provideDefaultFormContext,
  provideDefaultLabelableContext,
  provideNoFieldset,
} from '../internals/internals.svelte'
import { nameComponent } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

nameComponent('search-highlight', 'SearchHighlight')

/** The Root's controls are its own: they take nothing of a Field, Form or Fieldset around it. */
export function useSearchHighlightRoot(_uid: string) {
  provideDefaultFieldContext()
  provideDefaultLabelableContext()
  provideDefaultFormContext()
  provideNoFieldset()
  return () => ({})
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
