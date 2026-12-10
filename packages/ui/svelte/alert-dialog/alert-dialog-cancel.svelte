<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import {
    AlertDialog as AlertDialogPrimitive,
    type AlertDialogCloseProps,
  } from '@hamur/ui-svelte/alert-dialog'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'default',
    ...restProps
  }: AlertDialogCloseProps & { class?: ClassValue } & Pick<
      ComponentProps<typeof Button>,
      'variant' | 'size'
    > = $props()
</script>

<AlertDialogPrimitive.Close
  bind:ref
  data-slot="alert-dialog-cancel"
  class={cn(className)}
  {...restProps}
>
  {#snippet render(props)}
    <Button {...props} {variant} {size} />
  {/snippet}
</AlertDialogPrimitive.Close>
