<script lang="ts">
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputCollectionProps,
  } from '@hamur/ui-svelte/mention-input'

  // `MentionInput.Collection` renders no element, so it has no `data-slot`.
  let restProps: MentionInputCollectionProps = $props()
</script>

<MentionInputPrimitive.Collection {...restProps} />
