import { useEffect, useRef, useState } from 'react'
import { hostParent } from '@hamur/ui-behavior-tests/adapter'
import { parentOf } from '../../../src/internals/primitive'
import { Toast as WebToast } from '../../../src/toast/index'

type Provider = HTMLElement & {
  toasts?: unknown[]
  manager?: Record<string, (...args: any[]) => any>
}

const NONE: unknown[] = []

/**
 * The upstream tests read the provider's toasts with a hook inside a function component. An
 * element has none: the hook remembers the node the component renders into and, once the tree
 * is in the document, finds the `<hamur-toast>` around it and follows its `toastschange` event.
 * Its `toasts` and `manager` properties are the provider's.
 */
export function useToastManager() {
  const origin = useRef<Node | null>(null)
  origin.current ??= hostParent()
  const found = useRef<Provider | null>(null)
  const find = () => {
    if (!found.current)
      for (let node = origin.current as Element | null; node; node = parentOf(node))
        if (node.localName === 'hamur-toast') {
          found.current = node as Provider
          break
        }
    return found.current
  }
  const [, update] = useState(0)
  useEffect(() => {
    let off: (() => void) | undefined
    let live = true
    // The tree is built before it is attached: the provider is around the component a microtask later.
    queueMicrotask(() => {
      const provider = find()
      if (!provider || !live) return
      const notify = () => update((count: number) => count + 1)
      provider.addEventListener('toastschange', notify)
      off = () => provider.removeEventListener('toastschange', notify)
      notify()
    })
    return () => {
      live = false
      off?.()
    }
  }, [])
  const call =
    (name: string) =>
    (...args: any[]) =>
      find()!.manager![name](...args)
  return {
    toasts: find()?.toasts ?? NONE,
    add: call('add'),
    close: call('close'),
    update: call('update'),
    promise: call('promise'),
  }
}

export const Toast = { ...WebToast, useToastManager }
