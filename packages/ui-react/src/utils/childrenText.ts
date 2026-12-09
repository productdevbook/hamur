import * as React from 'react'

/**
 * The text a trigger's children carry, outside `aria-hidden` elements and elements of type
 * `skip`: what names it on the server and while hydrating, before its element is read.
 */
export function getChildrenText(children: React.ReactNode, skip?: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map((child) => getChildrenText(child, skip)).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode; 'aria-hidden'?: unknown }>(children)) {
    const hidden = children.props['aria-hidden']
    return children.type === skip || hidden === true || hidden === 'true'
      ? ''
      : getChildrenText(children.props.children, skip)
  }
  return ''
}
