/**
 * Stand-ins for React's `CompositeRoot` and `CompositeItem` components, which upstream's tests
 * render around other parts. They are React components (`useRenderElement`), so the layer cannot
 * run them: a test that renders one fails with this error, and is listed in `divergences.ts`.
 */
export function CompositeRoot(): never {
  throw new Error('Not reachable in Angular: `CompositeRoot` is a React component.')
}

export function CompositeItem(): never {
  throw new Error('Not reachable in Angular: `CompositeItem` is a React component.')
}
