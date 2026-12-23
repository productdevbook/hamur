'use client'
import * as React from 'react'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart, useSelect } from './primitive'

export const CompletionRootContext = React.createContext<AnyInstance | null>(null)

export function CompletionKeyHint(props: { root: AnyInstance; id: string | undefined }) {
  const hint = useSelect(props.root, inlineCompletionKeyHint)
  return usePart(props.root, 'keyHint', { id: props.id, children: hint }, 'span')
}
