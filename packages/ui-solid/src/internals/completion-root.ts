import { createContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import { useBaseUiId } from './ids'
import { usePart, useSelect } from './primitive'

export const CompletionRootContext = createContext<AnyInstance | null>(null)

export function useCompletionKeyHint(root: AnyInstance) {
  const id = useBaseUiId()
  const hint = useSelect(root, inlineCompletionKeyHint)
  return {
    id: () => (hint() ? id() : undefined),
    render: (): JSX.Element =>
      usePart(
        root,
        'keyHint',
        {
          id: id(),
          get children() {
            return hint()
          },
        },
        'span',
      ) as unknown as JSX.Element,
  }
}
