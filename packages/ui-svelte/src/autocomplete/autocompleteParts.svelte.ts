import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { autocompleteKind } from '@hamur/ui-dom/autocomplete'
import { useRootLink, useRootOptions } from '../combobox/comboboxParts.svelte'

/** An Autocomplete is a combobox without a selection: its parts are the Combobox's, on its own root. */
export const useAutocompleteRootOptions = useRootOptions

export const useAutocompleteRoot = (
  instance: AnyInstance,
  _uid: string,
  options: () => Record<string, any>,
) => useRootLink(autocompleteKind, instance, options)
