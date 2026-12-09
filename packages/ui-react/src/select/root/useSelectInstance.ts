'use client'
import { selectPrimitive } from '@hamur/ui-dom/select'
import { instanceContext, useRootInstance } from '../../internals/primitive'

/** The instance of the enclosing Select.Root. */
export const useSelectInstance = () => useRootInstance(instanceContext(selectPrimitive), 'Select')
