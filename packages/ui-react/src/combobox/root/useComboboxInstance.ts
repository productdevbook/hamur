'use client'
import { comboboxPrimitive } from '@hamur/ui-dom/combobox-primitive'
import { instanceContext, useRootInstance } from '../../internals/primitive'

/** The instance of the enclosing Combobox.Root or Autocomplete.Root (one family, `nest`). */
export const useComboboxInstance = () =>
  useRootInstance(instanceContext(comboboxPrimitive), 'Combobox')
