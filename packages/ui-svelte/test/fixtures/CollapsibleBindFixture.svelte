<script lang="ts">
  import { Collapsible } from '../../src/collapsible'

  let { open = $bindable(false), onOpenChange }: { open?: boolean; onOpenChange?: (open: boolean, details: any) => void } = $props()
</script>

<span data-testid="out">{String(open)}</span>
<Collapsible.Root bind:open {onOpenChange}>
  <Collapsible.Trigger data-testid="trigger">Toggle</Collapsible.Trigger>
  <Collapsible.Panel data-testid="panel" keepMounted>Panel content</Collapsible.Panel>
</Collapsible.Root>
