import type { JsonTreeViewLabelsInput, TreeLabels } from '@hamur/ui-core'
import {
  JsonTreeViewCount,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewRoot,
  JsonTreeViewValue,
} from './parts'
import { JsonTreeViewGroup, JsonTreeViewItemTemplate } from './rowParts'

export {
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemTemplate,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewRoot,
  JsonTreeViewValue,
}
export type {
  JsonTreeViewCountState,
  JsonTreeViewItemContentState,
  JsonTreeViewItemState,
  JsonTreeViewItemToggleState,
  JsonTreeViewKeyState,
  JsonTreeViewRootState,
  JsonTreeViewValueState,
} from './parts'
export type { JsonTreeViewTemplateContext } from './views'
export { injectJsonTreeViewRootContext } from './jsonTreeViewParts'
export type { JsonTreeViewContext } from './jsonTreeViewParts'
export type {
  JsonTreeViewCopyDetails,
  JsonTreeViewLabels,
  JsonTreeViewNode,
  JsonTreeViewPathSegment,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  JsonTreeViewType,
} from '@hamur/ui-core'
export {
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '@hamur/ui-core'

export type JsonTreeViewRootLabels = JsonTreeViewLabelsInput & Partial<TreeLabels>

/** Every part of the JSON tree view, for `imports: [JsonTreeView]`. */
export const JsonTreeView = [
  JsonTreeViewRoot,
  JsonTreeViewItemTemplate,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
  JsonTreeViewCount,
  JsonTreeViewGroup,
] as const
