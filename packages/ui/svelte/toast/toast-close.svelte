<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastCloseProps } from '@hamur/ui-svelte/toast'
  import { toastCloseClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // A `ghost` `icon-sm` Button unless given another `render`, with lucide's X unless given
  // children.
  let {
    ref = $bindable(null),
    class: className,
    render,
    children,
    ...restProps
  }: ToastCloseProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['button'] | null } = $props()
</script>

{#snippet button(props: Record<string, any>)}
  <Button {...props} variant="ghost" size="icon-sm" />
{/snippet}

<ToastPrimitive.Close
  bind:ref
  data-slot="toast-close"
  aria-label="Close toast"
  render={render ?? button}
  class={cn(toastCloseClassName, className)}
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
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  {/if}
</ToastPrimitive.Close>
