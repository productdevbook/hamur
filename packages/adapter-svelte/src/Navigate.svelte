<script lang="ts" generics="T extends string = string">
  import { onMount, untrack } from "svelte"
  import { navigateTo, redirect, type NavigateOptions, type RouteLocation } from "hamur/app"
  import type { CheckedTarget } from "hamur/adapter"

  let {
    to,
    replace,
    state,
  }: { to: CheckedTarget<T, false> | RouteLocation; replace?: boolean; state?: NavigateOptions["state"] } = $props()

  if (typeof document === "undefined") throw redirect<string>(untrack(() => to) as string | RouteLocation)
  onMount(() => void navigateTo<string>(to as string | RouteLocation, { replace, state }))
</script>
