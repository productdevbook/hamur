<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import type { VariantProps } from 'class-variance-authority'
  import { inputGroupButtonVariants } from '../../styles/input-group.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    type = 'button',
    variant = 'ghost',
    size = 'xs',
    ...restProps
  }: ComponentProps<typeof Button> &
    VariantProps<typeof inputGroupButtonVariants> & {
      type?: 'button' | 'submit' | 'reset'
    } = $props()
</script>

<Button
  bind:ref
  data-size={size}
  {variant}
  class={cn(inputGroupButtonVariants({ size }), className)}
  {...restProps}
  {...{ type }}
/>
