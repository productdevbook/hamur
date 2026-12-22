<script lang="ts">
  import { untrack } from "svelte"
  import { onPageActivated, onPageDeactivated, useData, useRoute } from "../index.ts"
  import { read } from "../../../hamur/src/app/read.ts"
  import { probe } from "./keepalive-probe.ts"

  let props: { name: string } = $props()
  const name = untrack(() => props.name)
  let count = $state(0)
  probe.counts.set(name, () => count)
  probe.setters.set(name, (value) => (count = value))
  const route = useRoute()
  const data = useData()
  const held = useData({ own: read(() => "") })
  $effect(() => void probe.seen.add(`${name} ${route.path} ${String(data.value)} ${String(held.value.own)}`))
  onPageActivated(() => probe.log.push(`+${name}`))
  onPageDeactivated(() => probe.log.push(`-${name}`))
</script>
