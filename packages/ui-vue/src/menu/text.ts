import type { VNode } from 'vue'

/** Text of slot content, for an item that is filtered out and has no DOM node. */
export function vnodeText(nodes: unknown): string {
  if (typeof nodes === 'string' || typeof nodes === 'number') {
    return String(nodes)
  }
  if (Array.isArray(nodes)) {
    return nodes.map(vnodeText).join('')
  }
  if (nodes && typeof nodes === 'object') {
    const vnode = nodes as VNode
    const children = vnode.children as unknown
    if (typeof children === 'string') {
      return children
    }
    if (Array.isArray(children)) {
      return vnodeText(children)
    }
    if (
      children &&
      typeof children === 'object' &&
      typeof (children as any).default === 'function'
    ) {
      try {
        return vnodeText((children as any).default())
      } catch {
        return ''
      }
    }
  }
  return ''
}
