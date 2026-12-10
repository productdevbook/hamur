<script lang="ts" module>
  import { createToastManager } from '@hamur/ui-svelte/toast'

  // The manager `Toaster` uses unless given another: `toast.add({ title })` from anywhere shows a
  // toast, as base-vega's does. It is Base UI's `createToastManager`, not state of this file's own.
  export const toast = createToastManager()
</script>

<script lang="ts">
  import { useToastManager, type ToastProviderProps } from '@hamur/ui-svelte/toast'
  import {
    toastIconClassName,
    toastIconErrorClassName,
    toastIconLoadingClassName,
    toastTextClassName,
  } from '../../styles/toast.ts'
  import Toast from './toast.svelte'
  import ToastAction from './toast-action.svelte'
  import ToastClose from './toast-close.svelte'
  import ToastContent from './toast-content.svelte'
  import ToastDescription from './toast-description.svelte'
  import ToastPortal from './toast-portal.svelte'
  import ToastProvider from './toast-provider.svelte'
  import ToastTitle from './toast-title.svelte'
  import ToastViewport from './toast-viewport.svelte'

  let { children, toastManager = toast, ...restProps }: ToastProviderProps = $props()
</script>

<!-- React's `ToastList`: the manager's toasts, read inside the provider, each with the icon of its
`type` (none for a type it does not know), its text, action and close button. -->
<ToastProvider {toastManager} {...restProps}>
  {@render children?.()}
  <ToastPortal>
    <ToastViewport>
      {@const manager = useToastManager()}
      {#each manager.toasts as toastItem (toastItem.id)}
        <Toast toast={toastItem}>
          <ToastContent>
            {#if ['success', 'info', 'warning', 'error', 'loading'].includes(toastItem.type ?? '')}
              <span data-slot="toast-icon" class={toastIconClassName}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  class={toastItem.type === 'error'
                    ? toastIconErrorClassName
                    : toastItem.type === 'loading'
                      ? toastIconLoadingClassName
                      : undefined}
                >
                  {#if toastItem.type === 'success'}
                    <circle cx="12" cy="12" r="10" />
                    <path d="m9 12 2 2 4-4" />
                  {:else if toastItem.type === 'info'}
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                  {:else if toastItem.type === 'warning'}
                    <path
                      d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
                    />
                    <path d="M12 9v4" />
                    <path d="M12 17h.01" />
                  {:else if toastItem.type === 'error'}
                    <path d="m15 9-6 6" />
                    <path
                      d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z"
                    />
                    <path d="m9 9 6 6" />
                  {:else}
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  {/if}
                </svg>
              </span>
            {/if}
            <div class={toastTextClassName}>
              <ToastTitle />
              <ToastDescription />
            </div>
            <ToastAction />
            <ToastClose />
          </ToastContent>
        </Toast>
      {/each}
    </ToastViewport>
  </ToastPortal>
</ToastProvider>
