<script lang="ts">
  import { Field } from '../../src/field'
  import { Popover } from '../../src/popover'
  import { Switch } from '../../src/switch'

  let {
    long,
    onCheckedChange,
    onOpenChange,
  }: {
    long: string
    onCheckedChange: (checked: boolean, details: { reason: string; source?: string }) => void
    onOpenChange: (open: boolean, details: { reason: string; source?: string }) => void
  } = $props()
</script>

<Field.Root>
  <Field.Label>Email updates</Field.Label>
  <Switch.Root {onCheckedChange} />
</Field.Root>
<Switch.Root aria-label="Locked" disabled />
<div data-agent-secret="">
  <Switch.Root aria-label="Two-factor" defaultChecked />
</div>
<div data-agent-hidden="">
  <Switch.Root aria-label="Internal flag" />
</div>
<div data-agent-confirm="Deletes every message">
  <Switch.Root aria-label="Purge inbox" />
</div>
<div data-agent-hiden="">
  <Switch.Root aria-label="Misspelled" />
</div>
<Switch.Root aria-label="Twin" />
<Switch.Root aria-label="Twin" />
<Switch.Root aria-label={long} />
<Popover.Root {onOpenChange}>
  <Popover.Trigger>Settings</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup aria-label="Settings panel">
        <Switch.Root aria-label="Dark mode" />
        <Popover.Close>Close</Popover.Close>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
