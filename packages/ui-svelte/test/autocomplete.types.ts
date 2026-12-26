import type { AutocompleteRootProps } from '../src/autocomplete/types'

type Absent<Key extends never> = Key

export type AutocompleteSelectionActions = Absent<
  Extract<keyof AutocompleteRootProps, 'valueChangeAction' | 'onActionError'>
>
