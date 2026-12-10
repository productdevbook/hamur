import * as React from 'react'

/** The text that children carry before they render, for a name check on the server. */
export function getChildrenText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(getChildrenText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return getChildrenText(children.props.children)
  }
  return ''
}
