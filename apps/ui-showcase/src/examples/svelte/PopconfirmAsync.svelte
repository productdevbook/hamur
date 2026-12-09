<script lang="ts">
  import { Popconfirm } from '@hamur/ui-svelte/popconfirm'
  import { play } from '../play'

  let status = $state('Nothing deleted yet')

  function remove() {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        status = 'Deleted'
        resolve()
      }, 1200)
    })
  }
</script>

<div class="stack">
  <Popconfirm.Root {...play('Root', { onConfirm: remove })}>
    <Popconfirm.Trigger class="button danger" {...play('Trigger')}>Delete</Popconfirm.Trigger>
    <Popconfirm.Portal {...play('Portal')}>
      <Popconfirm.Positioner sideOffset={8} {...play('Positioner')}>
        <Popconfirm.Popup class="popover" {...play('Popup')}>
          <Popconfirm.Arrow class="arrow" {...play('Arrow')} />
          <Popconfirm.Title class="popover-title" {...play('Title')}>Delete this item?</Popconfirm.Title>
          <Popconfirm.Description class="muted" {...play('Description')}>Deleting takes a moment. You can still cancel.</Popconfirm.Description>
          <div class="actions">
            <Popconfirm.Cancel class="button" {...play('Cancel')}>Cancel</Popconfirm.Cancel>
            <Popconfirm.Confirm class="button danger" {...play('Confirm')}>Delete</Popconfirm.Confirm>
          </div>
        </Popconfirm.Popup>
      </Popconfirm.Positioner>
    </Popconfirm.Portal>
  </Popconfirm.Root>
  <p class="muted">{status}</p>
</div>
