<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { SaveBar as SaveBarPrimitive, type SaveBarSaveProps } from '@hamur/ui-svelte/save-bar'
  import { saveBarSaveClassName } from '../../styles/save-bar.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps
  }: SaveBarSaveProps & { ref?: HTMLButtonElement | null; class?: ClassValue } & ButtonVariants = $props()
</script>

<SaveBarPrimitive.Save
  bind:ref
  data-slot="save-bar-save"
  class={cn(buttonVariants({ variant, size }), saveBarSaveClassName, className)}
  {...restProps}
/>
