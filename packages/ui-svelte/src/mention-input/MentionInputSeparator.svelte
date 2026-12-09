<script lang="ts">
  import ComboboxSeparator from '../combobox/ComboboxSeparator.svelte'
  import MentionInputPart from './MentionInputPart.svelte'
  import type { MentionInputSeparatorProps } from './types'

  let { ref = $bindable(null), ...rest }: MentionInputSeparatorProps = $props()
</script>

<MentionInputPart part={ComboboxSeparator} {...rest} bind:ref />
