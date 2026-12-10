<script lang="ts">
  import { PreviewCard } from '../../src/preview-card'

  let { count }: { count: number } = $props()
</script>

{#each Array.from({ length: count }, (_, index) => index) as index (index)}
  <PreviewCard.Root>
    <PreviewCard.Trigger data-testid={`trigger-${index}`} href="#home" delay={0}>
      Trigger
    </PreviewCard.Trigger>
    <PreviewCard.Portal>
      <PreviewCard.Positioner>
        <PreviewCard.Popup data-testid={`popup-${index}`}>Content</PreviewCard.Popup>
      </PreviewCard.Positioner>
    </PreviewCard.Portal>
  </PreviewCard.Root>
{/each}
