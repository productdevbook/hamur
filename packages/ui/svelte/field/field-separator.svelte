<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import {
    fieldSeparatorClassName,
    fieldSeparatorContentClassName,
    fieldSeparatorLineClassName,
  } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'
  import { Separator } from '../separator'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  data-slot="field-separator"
  data-content={!!children}
  class={cn(fieldSeparatorClassName, className)}
  {...restProps}
>
  <Separator class={fieldSeparatorLineClassName} />
  {#if children}
    <span class={fieldSeparatorContentClassName} data-slot="field-separator-content">
      {@render children()}
    </span>
  {/if}
</div>
