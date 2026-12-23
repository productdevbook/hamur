import { createTextVNode } from 'vue'
import type { InjectionKey, VNode } from 'vue'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import { useBaseUiId } from './internals'
import { useOption, usePart } from './primitive'

export const COMPLETION_ROOT: InjectionKey<AnyInstance> = Symbol('inline-completion')

export function useCompletionKeyHint(root: AnyInstance) {
  const id = useBaseUiId()
  const hint = useOption(root, inlineCompletionKeyHint)
  const part = usePart(root, 'keyHint', 'span')
  return {
    id: () => (hint.value ? id.value : undefined),
    render: () => part({}, { id: id.value }, () => [createTextVNode(hint.value)]) as VNode,
  }
}
