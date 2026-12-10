/**
 * The locale a part formats with. The server can't know the visitor's locale, so the server and
 * the hydration of its markup format with a fixed one (`hydrating`, see `useIsHydrating`); after
 * that, and in a client-only render, a part uses the given locale or the browser's.
 */
export function resolveFormatLocale(locale: Intl.LocalesArgument | undefined, hydrating: boolean) {
  return locale ?? (hydrating ? 'en-US' : undefined)
}
