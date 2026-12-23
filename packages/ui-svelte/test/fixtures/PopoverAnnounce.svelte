<script lang="ts">
  import { Popover } from '../../src/popover'
</script>

<Popover.Root announce>
  <Popover.Trigger data-testid="trigger">More about billing</Popover.Trigger>
  <Popover.Positioner>
    <Popover.Popup data-testid="popup">Charged on the first of each month.</Popover.Popup>
  </Popover.Positioner>
</Popover.Root>
