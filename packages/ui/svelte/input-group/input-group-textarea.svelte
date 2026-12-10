<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { inputGroupTextareaClassName } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'
  import { Textarea } from '../textarea'

  let { ref = $bindable(null), class: className, ...restProps }: ComponentProps<typeof Textarea> =
    $props()
</script>

<Textarea
  bind:ref
  data-slot="input-group-control"
  class={cn(inputGroupTextareaClassName, className)}
  {...restProps}
/>
