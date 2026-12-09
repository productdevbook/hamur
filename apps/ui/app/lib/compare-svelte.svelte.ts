/**
 * A Svelte example's Root props on Compare: a `$state` object, so the example's
 * `{...play('Root')}` reads `open` reactively and follows when the page sets it.
 */
export function svelteProps<T extends Record<string, unknown>>(initial: T): T {
  const props = $state(initial)
  return props
}
