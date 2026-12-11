<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  import { Button } from '@hamur/ui-svelte/button'
  // The toasts read the provider's list, so they are a component inside it.
  import ToastAnchoredList from './_ToastAnchoredList.svelte'

  const anchoredToastManager = createToastManager()

  let copied = $state(false)
  let button = $state<HTMLElement | null>(null)

  function handleCopy() {
    copied = true

    anchoredToastManager.add({
      description: 'Copied',
      positionerProps: {
        anchor: button,
        sideOffset: 10,
      },
      timeout: 1500,
      onClose() {
        copied = false
      },
    })
  }
</script>

<Toast.Provider toastManager={anchoredToastManager}>
  <ToastAnchoredList />
  <Button
    bind:ref={button}
    class="icon-square"
    onclick={handleCopy}
    aria-label="Copy to clipboard"
    disabled={copied}
    focusableWhenDisabled
  >
    {#if copied}
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        style="display: block"
      >
        <path d="m2.5 8.5 4 4 7-9" />
      </svg>
    {:else}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        style="display: block"
      >
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      </svg>
    {/if}
  </Button>
</Toast.Provider>
