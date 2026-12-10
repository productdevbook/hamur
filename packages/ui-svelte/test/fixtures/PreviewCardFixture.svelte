<script lang="ts">
  import { PreviewCard } from '../../src/preview-card'

  let { rootProps = {}, delay = 10, closeDelay = 10 }: Record<string, any> = $props()
</script>

<PreviewCard.Root {...rootProps}>
  <PreviewCard.Trigger data-testid="trigger" href="#home" {delay} {closeDelay}>Home</PreviewCard.Trigger>
  <PreviewCard.Portal>
    <PreviewCard.Backdrop data-testid="backdrop" />
    <PreviewCard.Positioner>
      <PreviewCard.Popup data-testid="popup">
        Preview
        <PreviewCard.Arrow data-testid="arrow" />
      </PreviewCard.Popup>
    </PreviewCard.Positioner>
  </PreviewCard.Portal>
</PreviewCard.Root>
<button data-testid="outside">Outside</button>
