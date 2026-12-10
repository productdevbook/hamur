<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    Editable as EditablePrimitive,
    type EditableSubmitTriggerProps,
  } from '@hamur/ui-svelte/editable'
  import { editableTriggerClassName } from '../../styles/editable.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-xs',
    children,
    ...restProps
  }: EditableSubmitTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<EditablePrimitive.SubmitTrigger
  bind:ref
  data-slot="editable-submit-trigger"
  class={cn(buttonVariants({ variant, size }), editableTriggerClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  {/if}
</EditablePrimitive.SubmitTrigger>
