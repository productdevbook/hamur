<script lang="ts">
  import {
    MentionInput as MentionInputPrimitive,
    type MentionInputPortalProps,
  } from '@hamur/ui-svelte/mention-input'

  let {
    ref = $bindable(null),
    ...restProps
  }: MentionInputPortalProps = $props()
</script>

<MentionInputPrimitive.Portal
  bind:ref
  data-slot="mention-input-portal"
  {...restProps}
/>
