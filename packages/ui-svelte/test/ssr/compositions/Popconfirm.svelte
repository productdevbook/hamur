<script lang="ts">
  import { Popconfirm } from '../../../src/popconfirm'
</script>

<Popconfirm.Root>
  <Popconfirm.Trigger>Delete</Popconfirm.Trigger>
  <Popconfirm.Portal>
    <Popconfirm.Positioner sideOffset={8}>
      <Popconfirm.Popup>
        <Popconfirm.Arrow />
        <Popconfirm.Title>Delete this item?</Popconfirm.Title>
        <Popconfirm.Description>This cannot be undone.</Popconfirm.Description>
        <Popconfirm.Cancel>Cancel</Popconfirm.Cancel>
        <Popconfirm.Confirm>Delete</Popconfirm.Confirm>
      </Popconfirm.Popup>
    </Popconfirm.Positioner>
  </Popconfirm.Portal>
</Popconfirm.Root>
