<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Tabs, TabsList } from '../../../svelte/tabs'

  let { children }: { children?: Snippet } = $props()
</script>

<Tabs defaultValue="a">
  <TabsList>{@render children?.()}</TabsList>
</Tabs>
