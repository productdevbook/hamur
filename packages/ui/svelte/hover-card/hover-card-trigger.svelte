<script lang="ts">
  import {
    PreviewCard as PreviewCardPrimitive,
    type PreviewCardTriggerProps,
  } from '@hamur/ui-svelte/preview-card'

  let { ref = $bindable(null), ...restProps }: PreviewCardTriggerProps = $props()
</script>

<PreviewCardPrimitive.Trigger bind:ref data-slot="hover-card-trigger" {...restProps} />
