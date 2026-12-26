<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DrillDownMenu as DrillDownMenuPrimitive,
    type DrillDownMenuBackProps,
  } from '@hamur/ui-svelte/drill-down-menu'
  import { drillDownMenuBackClassName } from '../../styles/drill-down-menu.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'sm',
    ...restProps
  }: DrillDownMenuBackProps & { class?: ClassValue } & ButtonVariants = $props()
</script>

<DrillDownMenuPrimitive.Back
  bind:ref
  data-slot="drill-down-menu-level-back"
  class={cn(buttonVariants({ variant, size }), drillDownMenuBackClassName, className)}
  {...restProps}
/>
