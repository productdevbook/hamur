<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    ...restProps
  }: ComponentProps<typeof Button> = $props()
</script>

<Button bind:ref data-slot="attachment-action" {variant} {size} class={cn(className)} {...restProps} />
