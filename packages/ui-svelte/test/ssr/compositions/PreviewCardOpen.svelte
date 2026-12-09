<script lang="ts">
  import { PreviewCard } from '../../../src/preview-card'
</script>

<PreviewCard.Root defaultOpen>
  <PreviewCard.Trigger href="#card">Link</PreviewCard.Trigger>
  <PreviewCard.Portal>
    <PreviewCard.Positioner sideOffset={8}>
      <PreviewCard.Popup>
        <PreviewCard.Arrow />
        A preview of the page.
      </PreviewCard.Popup>
    </PreviewCard.Positioner>
  </PreviewCard.Portal>
</PreviewCard.Root>
