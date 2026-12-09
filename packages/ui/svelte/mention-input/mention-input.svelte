<script lang="ts">
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputRootProps,
  } from '@hamur/ui-svelte/mention-input'

  // No shadcn item: one name per Base UI part. The app writes the popup as `MentionInputPortal` >
  // `MentionInputPositioner` > `MentionInputPopup`, as the headless anatomy has it.
  let restProps: MentionInputRootProps = $props()
</script>

<MentionInputPrimitive.Root {...restProps} />
