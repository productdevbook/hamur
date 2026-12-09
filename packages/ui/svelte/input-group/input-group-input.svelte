<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { inputGroupInputClassName } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'
  import { Input } from '../input'

  let { ref = $bindable(null), class: className, ...restProps }: ComponentProps<typeof Input> =
    $props()
</script>

<Input
  bind:ref
  data-slot="input-group-control"
  class={cn(inputGroupInputClassName, className)}
  {...restProps}
/>
