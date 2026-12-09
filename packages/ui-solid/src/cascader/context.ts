import { createContext, useContext } from 'solid-js'
import type { CascaderColumn } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { cascaderPrimitive, warnCascaderPartOutsideRoot } from '@hamur/ui-dom/cascader'
import type { CascaderApi, CascaderItemRow } from '@hamur/ui-dom/cascader'
import { instanceContext } from '../internals/primitive'

export const CascaderInstanceContext = instanceContext(cascaderPrimitive)

/** The instance of the Cascader a part is placed in; outside a Root it warns and returns `null`. */
export function useCascaderInstance(part: string): AnyInstance | null {
  const instance = useContext(CascaderInstanceContext)
  if (!instance) warnCascaderPartOutsideRoot(part)
  return instance
}

export const cascaderApi = (instance: AnyInstance) => instance.api as unknown as CascaderApi

/** Whether the parts render inside `Cascader.Popup` (the columns are inline otherwise). */
export const CascaderPopupContext = createContext(false)

/** The id of `Cascader.Columns`, which its columns and items name their ARIA after. */
export const CascaderColumnsContext = createContext<{ readonly treeId: string | undefined }>({
  treeId: undefined,
})

/** The column a `Cascader.Column` renders: a getter, so an item follows a column kept in place. */
export const CascaderColumnContext = createContext<(() => CascaderColumn) | null>(null)

/** The item (and its column) the parts inside a `Cascader.Item` render for. */
export const CascaderRowContext = createContext<(() => CascaderItemRow) | null>(null)
