import { resolveFormatLocale } from '../internals/formatLocale'
import { useIdScope, useIsHydrating } from '../internals/internals.svelte'
import { nameComponent } from '../internals/primitive.svelte'

nameComponent('rating-display', 'RatingDisplay')

/** The `locale` its label is formatted in: a fixed one until hydrated, so the hydration renders what the server did. */
export function useRatingDisplayRootOptions(uid: string, authored: () => Record<string, any>) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  return () => ({ locale: resolveFormatLocale(authored().locale, hydrating.value) })
}
