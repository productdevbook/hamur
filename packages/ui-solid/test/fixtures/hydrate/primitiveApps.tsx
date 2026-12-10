import { Dynamic } from '@solidjs/web'

/** A root and its parts, each given as `[part name, props]`, through JSX (so hydration keys scope). */
export function page(
  Parts: Record<string, any>,
  root: Record<string, unknown>,
  children: [string, Record<string, unknown>][],
) {
  return () => (
    <Parts.Root {...root}>
      {children.map(([name, props]) => (
        <Dynamic component={Parts[name]} {...props} />
      ))}
    </Parts.Root>
  )
}
