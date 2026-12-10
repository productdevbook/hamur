<script lang="ts">
  import { Tooltip } from '../../../src/tooltip'
</script>

<Tooltip.Provider>
  <Tooltip.Root defaultOpen>
    <Tooltip.Trigger>Bold</Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner sideOffset={8}>
        <Tooltip.Popup>
          <Tooltip.Arrow />
          Make the text bold
        </Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
</Tooltip.Provider>
