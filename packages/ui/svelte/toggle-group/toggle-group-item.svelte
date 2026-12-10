<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Toggle as TogglePrimitive, type ToggleProps } from '@hamur/ui-svelte/toggle'
  import { toggleGroupItemClassName } from '../../styles/toggle-group.ts'
  import { cn } from '../../styles/utils.ts'
  import { toggleVariants } from '../toggle'
  import { getToggleGroupContext } from './toggle-group.svelte'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    ...restProps
  }: ToggleProps & { class?: ClassValue } & VariantProps<typeof toggleVariants> = $props()

  const context = getToggleGroupContext()
</script>

<TogglePrimitive
  bind:ref
  data-slot="toggle-group-item"
  data-variant={context.variant || variant}
  data-size={context.size || size}
  data-spacing={context.spacing}
  class={cn(
    toggleGroupItemClassName,
    toggleVariants({
      variant: context.variant || variant,
      size: context.size || size,
    }),
    className,
  )}
  {...restProps}
/>
