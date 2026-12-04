<script lang="ts">
  import { untrack } from "svelte"
  import { onPageActivated, onPageDeactivated, useData, useRoute } from "../index.ts"
  import { probe } from "./keepalive-probe.ts"

  let props: { name: string } = $props()
  const name = untrack(() => props.name)
  let count = $state(0)
  probe.counts.set(name, () => count)
  probe.setters.set(name, (value) => (count = value))
  const route = useRoute()
  const data = useData()
  $effect(() => void probe.seen.add(`${name} ${route.path} ${String(data.value)}`))
  onPageActivated(() => probe.log.push(`+${name}`))
  onPageDeactivated(() => probe.log.push(`-${name}`))
</script>
