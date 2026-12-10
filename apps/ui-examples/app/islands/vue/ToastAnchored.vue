<script setup lang="ts">
import { defineComponent, h, ref, useTemplateRef } from 'vue'
import { Toast, createToastManager, useToastManager } from '@hamur/ui-vue/toast'
import { Button } from '@hamur/ui-vue/button'

const anchoredToastManager = createToastManager()

const copied = ref(false)
// A template ref on a part is the component instance; `$el` is its element.
const button = useTemplateRef<{ $el: HTMLButtonElement }>('button')

function handleCopy() {
  copied.value = true

  anchoredToastManager.add({
    description: 'Copied',
    positionerProps: {
      anchor: button.value?.$el ?? null,
      sideOffset: 10,
    },
    timeout: 1500,
    onClose() {
      copied.value = false
    },
  })
}

// The list reads the manager of the provider above it.
const AnchoredToasts = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    h(Toast.Portal, null, () =>
      h(Toast.Viewport, { class: 'toast-anchored-viewport' }, () =>
        toastManager.toasts.map((toast) =>
          h(Toast.Positioner, { key: toast.id, toast, class: 'toast-anchored-positioner' }, () =>
            h(Toast.Root, { toast, class: 'toast-anchored' }, () =>
              h(Toast.Content, null, () => h(Toast.Description)),
            ),
          ),
        ),
      ),
    )
})
</script>

<template>
  <Toast.Provider :toast-manager="anchoredToastManager">
    <AnchoredToasts />
    <Button
      ref="button"
      class="icon-square"
      aria-label="Copy to clipboard"
      :disabled="copied"
      focusable-when-disabled
      @click="handleCopy"
    >
      <svg
        v-if="copied"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        style="display: block"
      >
        <path d="m2.5 8.5 4 4 7-9" />
      </svg>
      <svg
        v-else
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
    </Button>
  </Toast.Provider>
</template>
