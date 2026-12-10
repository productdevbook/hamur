<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from '../play'

  const channels = [
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'SMS' },
    { value: 'push', label: 'Push' },
  ]
  let value = $state<string[]>(['email'])
</script>

<div class="field">
  <div id="listbox-notify-label" class="listbox-label">Notify me by</div>
  <Listbox.Root
    class="listbox"
    multiple
    disallowEmptySelection
    {value}
    aria-labelledby="listbox-notify-label" {...play('Root', { onValueChange: (next: string[]) => (value = next) })}
  >
    {#each channels as channel (channel.value)}
      <Listbox.Item value={channel.value} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{channel.label}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">Selected: {value.join(', ')}</p>
</div>
