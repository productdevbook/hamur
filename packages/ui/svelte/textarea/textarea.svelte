<script lang="ts" module>
  import { textareaClassName } from '../../styles/textarea.ts'
</script>

<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: HTMLTextareaAttributes & { ref?: HTMLTextAreaElement | null } = $props()
</script>

<textarea
  bind:this={ref}
  data-slot="textarea"
  class={cn(textareaClassName, className)}
  {...restProps}
></textarea>
