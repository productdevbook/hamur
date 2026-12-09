/** The upstream Toolbar tests provide a stub composite root: on web the toolbar around is the root. */
export const CompositeRootContext = {
  Provider: ({ children }: { children?: unknown }) => children,
}
