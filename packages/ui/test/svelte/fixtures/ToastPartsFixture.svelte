<script lang="ts">
  import type { ToastManager } from '@hamur/ui-svelte/toast'
  import {
    Toast,
    ToastClose,
    ToastContent,
    ToastDescription,
    ToastPortal,
    ToastProvider,
    ToastTitle,
    ToastViewport,
  } from '../../../svelte/toast'
  import ToastPartsList from './ToastPartsList.svelte'

  // The parts composed by hand, each with a class.
  let { toastManager }: { toastManager: ToastManager } = $props()
</script>

<ToastProvider {toastManager}>
  <ToastPortal>
    <ToastViewport class="mt-7">
      <ToastPartsList>
        {#snippet children(item)}
          <Toast toast={item} class="mt-7">
            <ToastContent class="mt-7">
              <ToastTitle class="mt-7" />
              <ToastDescription class="mt-7" />
              <ToastClose class="mt-7" />
            </ToastContent>
          </Toast>
        {/snippet}
      </ToastPartsList>
    </ToastViewport>
  </ToastPortal>
</ToastProvider>
