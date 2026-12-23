<script lang="ts">
  import { getContext, setContext } from "svelte"
  import { DiagnosticError, noteOutlet } from "hamur/adapter"
  import { interceptedRoute } from "./context.ts"
  import { LEVEL_KEY, OUTLET_VALUE_KEY, useAppState } from "./contexts.ts"
  import type { Level } from "./contexts.ts"
  import Nest from "./Nest.svelte"
  import { HAMUR_E4202 } from "./diagnostics/HAMUR_E4202.ts"

  let { context, name }: { context?: unknown; name?: string } = $props()
  const level = getContext<Level | undefined>(LEVEL_KEY)
  if (!level) throw new DiagnosticError(HAMUR_E4202, { name: "Outlet" })
  const above = getContext<{ readonly value: unknown } | undefined>(OUTLET_VALUE_KEY)
  setContext(OUTLET_VALUE_KEY, {
    get value() {
      return context !== undefined ? context : above?.value
    },
  })
  const slot = $derived(name === undefined ? undefined : level.components[level.index]?.outlets?.[name])
  const read = useAppState("Outlet")
  const route = $derived(slot?.route ? interceptedRoute(read(), slot) : undefined)
  const isDev = (import.meta as { dev?: boolean }).dev === true
  if (isDev && name === undefined) noteOutlet(level.id)
  if (isDev && name !== undefined && !slot) console.warn(`Outlet name "${name}" has no slot in ${level.id}`)
</script>

{#if name !== undefined}
  {#if slot?.components.length}
    <Nest components={slot.components} {route} index={0} />
  {/if}
{:else if level.index < level.components.length - 1}
  <Nest components={level.components} index={level.index + 1} />
{/if}
