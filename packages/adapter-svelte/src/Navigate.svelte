<script lang="ts" generics="T extends string = string">
  import { onMount, untrack } from "svelte"
  import { navigateTo, redirect, type RouteLocation } from "hamur/app"
  import type { CheckedTarget, NavigateOptions } from "hamur/adapter"

  let {
    to,
    replace,
    state: entryState,
  }: { to: CheckedTarget<T, false> | RouteLocation; replace?: boolean; state?: NavigateOptions["state"] } = $props()

  if (typeof document === "undefined") throw redirect<string>(untrack(() => to) as string | RouteLocation)
  onMount(
    () =>
      void navigateTo<string>(to as string | RouteLocation, {
        replace,
        state: entryState === undefined ? undefined : $state.snapshot(entryState),
      }),
  )
</script>
