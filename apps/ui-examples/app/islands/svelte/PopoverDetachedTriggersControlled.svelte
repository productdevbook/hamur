<script lang="ts">
  import { Popover, type PopoverChangeEventDetails } from '@hamur/ui-svelte/popover'

  const demoPopover = Popover.createHandle()

  let open = $state(false)
  let triggerId = $state<string | null>(null)

  const handleOpenChange = (isOpen: boolean, eventDetails: PopoverChangeEventDetails) => {
    open = isOpen
    triggerId = eventDetails.trigger?.id ?? null
  }
</script>

<div class="row">
  <Popover.Trigger class="button" handle={demoPopover} id="trigger-1">Trigger 1</Popover.Trigger>

  <Popover.Trigger class="button" handle={demoPopover} id="trigger-2">Trigger 2</Popover.Trigger>

  <Popover.Trigger class="button" handle={demoPopover} id="trigger-3">Trigger 3</Popover.Trigger>

  <button
    type="button"
    class="button"
    onclick={() => {
      triggerId = 'trigger-2'
      open = true
    }}
  >
    Open programmatically
  </button>
</div>

<Popover.Root handle={demoPopover} {open} onOpenChange={handleOpenChange} {triggerId}>
  <Popover.Portal>
    <Popover.Positioner sideOffset={8}>
      <Popover.Popup class="popover">
        <Popover.Arrow class="arrow" />
        <Popover.Title class="popover-title">Notifications</Popover.Title>
        <Popover.Description class="muted">You are all caught up. Good job!</Popover.Description>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
