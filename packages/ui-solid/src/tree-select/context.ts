import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { treeSelectPrimitive } from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi } from '@hamur/ui-dom/tree-select'
import { useRootInstance } from '../internals/primitive'

/** The instance of the TreeSelect the parts are placed in. */
export const useTreeSelectInstance = () => useRootInstance(treeSelectPrimitive, 'TreeSelect')

export const treeSelectApi = (instance: AnyInstance) => instance.api as unknown as TreeSelectApi
