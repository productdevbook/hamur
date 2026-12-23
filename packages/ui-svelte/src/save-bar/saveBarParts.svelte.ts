import { onMount } from 'svelte'
import type { SaveBarActions } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useIsHydrating } from '../internals/internals.svelte'

type Rest = () => Record<string, any>

export function useSaveBarRootOptions(uid: string, _rest: Rest) {
  let hydrating = $state(useIsHydrating(uid).value)
  // The forms are read in a microtask after the parts bind, which a hydration delays.
  onMount(() => {
    if (hydrating) setTimeout(() => (hydrating = false))
  })
  return () => ({ hydrating })
}

export function useSaveBarRoot(instance: AnyInstance, _options: unknown, rest: Rest) {
  const { save, discard, check, commit, isDirty } = instance.api as unknown as SaveBarActions
  const actions = { save, discard, check, commit, isDirty }
  $effect(() => {
    const ref = rest().actionsRef as { current: SaveBarActions | null } | undefined
    if (ref) ref.current = actions
  })
}
