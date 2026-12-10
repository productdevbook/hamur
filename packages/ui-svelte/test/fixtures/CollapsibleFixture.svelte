<script lang="ts">
  import { Collapsible } from '../../src/collapsible'

  let {
    open = undefined,
    defaultOpen = false,
    disabled = false,
    keepMounted = undefined,
    hiddenUntilFound = undefined,
    panelClass = undefined,
    panelStyle = undefined,
    panelId = undefined,
    onOpenChange = undefined,
  }: {
    open?: boolean | undefined
    defaultOpen?: boolean
    disabled?: boolean
    keepMounted?: boolean | undefined
    hiddenUntilFound?: boolean | undefined
    panelClass?: string | undefined
    panelStyle?: string | undefined
    panelId?: string | undefined
    onOpenChange?: ((open: boolean, details: any) => void) | undefined
  } = $props()
</script>

<Collapsible.Root data-testid="root" {open} {defaultOpen} {disabled} {onOpenChange}>
  <Collapsible.Trigger data-testid="trigger">Toggle</Collapsible.Trigger>
  <Collapsible.Panel
    data-testid="panel"
    {keepMounted}
    {hiddenUntilFound}
    class={panelClass}
    style={panelStyle}
    id={panelId}
  >
    Panel content
  </Collapsible.Panel>
</Collapsible.Root>
