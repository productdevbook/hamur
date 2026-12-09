<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof Button> = $props()
</script>

<Button bind:ref data-slot="alert-dialog-action" class={cn(className)} {...restProps} />
