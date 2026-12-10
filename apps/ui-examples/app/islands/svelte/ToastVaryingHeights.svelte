<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastVaryingHeightsList from './_ToastVaryingHeightsList.svelte'

  const TEXTS = [
    'Short message.',
    'A bit longer message that spans two lines.',
    'This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.',
    'An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.',
  ]

  const toastManager = createToastManager()
  let count = 0

  function createToast() {
    count += 1
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)]
    toastManager.add({
      title: `Toast ${count} created`,
      description,
    })
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={createToast}>Create varying height toast</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport">
      <ToastVaryingHeightsList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
