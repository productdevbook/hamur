<script lang="ts">
  import type { HTMLOptionAttributes } from 'svelte/elements'
  import { nativeSelectOptionClassName } from '../../styles/native-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLOptionAttributes & { ref?: HTMLOptionElement | null } = $props()
</script>

<option
  bind:this={ref}
  data-slot="native-select-option"
  class={cn(nativeSelectOptionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</option>
