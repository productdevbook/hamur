import { useIsHydrating } from '../internals/internals.svelte'

export function useLoadingOverlayRootOptions(uid: string) {
  const hydrating = useIsHydrating(uid)
  return () => ({ hydrating: hydrating.value })
}
