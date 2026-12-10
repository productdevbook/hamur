<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    TransferList as TransferListPrimitive,
    type TransferListActionProps,
  } from '@hamur/ui-svelte/transfer-list'
  import {
    transferListActionClassName,
    transferListActionIconClassName,
  } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>
  type TransferListActionName = TransferListActionProps['action']

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    action,
    children,
    ...restProps
  }: TransferListActionProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  } = $props()

  const actionIcons: Record<TransferListActionName, string[]> = {
    moveToTarget: ['m9 18 6-6-6-6'],
    moveAllToTarget: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
    moveToSource: ['m15 18-6-6 6-6'],
    moveAllToSource: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
    moveUp: ['m18 15-6-6-6 6'],
    moveDown: ['m6 9 6 6 6-6'],
  }
</script>

<TransferListPrimitive.Action
  bind:ref
  {action}
  data-slot="transfer-list-action"
  class={cn(buttonVariants({ variant, size }), transferListActionClassName, className)}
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
      class={action === 'moveUp' || action === 'moveDown'
        ? undefined
        : transferListActionIconClassName}
    >
      {#each actionIcons[action] as d (d)}
        <path {d} />
      {/each}
    </svg>
  {/if}
</TransferListPrimitive.Action>
