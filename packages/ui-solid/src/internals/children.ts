import type { JSX } from '@solidjs/web'

/** A part's `children` followed by `extra`; a function child of the part's state is still called with it. */
export function followedBy(children: unknown, extra: JSX.Element) {
  return typeof children === 'function' && children.length
    ? (state: unknown) => [children(state), extra]
    : [children, extra]
}
