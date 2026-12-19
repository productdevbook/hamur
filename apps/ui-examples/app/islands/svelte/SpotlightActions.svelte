<script lang="ts">
  import { Spotlight } from '@hamur/ui-svelte/spotlight'
  import { play } from './_play'

  interface Command {
    id: string
    label: string
    keepOpen?: boolean
  }

  const commands: Command[] = [
    { id: 'larger', label: 'Increase font size', keepOpen: true },
    { id: 'smaller', label: 'Decrease font size', keepOpen: true },
    { id: 'reset', label: 'Reset font size' },
    { id: 'copy', label: 'Copy link' },
  ]

  const nextSize = (size: number, command: Command) => {
    if (command.id === 'larger') return Math.min(24, size + 2)
    if (command.id === 'smaller') return Math.max(12, size - 2)
    if (command.id === 'reset') return 16
    return size
  }

  let size = $state(16)
  let lastCommand = $state<Command | null>(null)

  function run(command: Command) {
    lastCommand = command
    size = nextSize(size, command)
  }
</script>

<Spotlight.Root items={commands} {...play('Root')}>
  <div class="stack">
    <div class="row">
      <Spotlight.Trigger class="button" {...play('Trigger')}>Open actions</Spotlight.Trigger>
    </div>
    <p class="muted">Font size: {size} px</p>
    <p class="muted">Last command: {lastCommand ? lastCommand.label : 'none'}</p>
  </div>

  <Spotlight.Portal {...play('Portal')}>
    <Spotlight.Backdrop class="backdrop" {...play('Backdrop')} />
    <Spotlight.Popup class="dialog" {...play('Popup')}>
      <Spotlight.Title class="dialog-title" {...play('Title')}>Actions</Spotlight.Title>
      <Spotlight.Description class="muted" {...play('Description')}>
        Increase and Decrease keep the palette open; the other actions close it.
      </Spotlight.Description>
      <label class="field">
        <span class="select-label">Search actions</span>
        <Spotlight.Input class="input" placeholder="Type an action" {...play('Input')} />
      </label>
      <Spotlight.List class="select-list" {...play('List')}>
        <Spotlight.Collection {...play('Collection')}>
          {#snippet children(command: Command)}
            <Spotlight.Item value={command} closeOnClick={!command.keepOpen} class="select-item plain" onclick={() => run(command)} {...play('Item')}>{command.label}</Spotlight.Item>
          {/snippet}
        </Spotlight.Collection>
      </Spotlight.List>
      <div class="actions">
        <Spotlight.Close class="button" {...play('Close')}>Close</Spotlight.Close>
      </div>
    </Spotlight.Popup>
  </Spotlight.Portal>
</Spotlight.Root>
