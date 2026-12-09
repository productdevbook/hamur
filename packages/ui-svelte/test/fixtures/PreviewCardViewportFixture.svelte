<script lang="ts">
  import { PreviewCard } from '../../src/preview-card'
</script>

<PreviewCard.Root>
  <PreviewCard.Trigger data-testid="trigger" href="#home" delay={10} closeDelay={10}>
    Home
  </PreviewCard.Trigger>
  <PreviewCard.Portal>
    <PreviewCard.Positioner>
      <PreviewCard.Popup data-testid="popup">
        <PreviewCard.Arrow data-testid="arrow" />
        <PreviewCard.Viewport data-testid="viewport">Preview</PreviewCard.Viewport>
      </PreviewCard.Popup>
    </PreviewCard.Positioner>
  </PreviewCard.Portal>
</PreviewCard.Root>
