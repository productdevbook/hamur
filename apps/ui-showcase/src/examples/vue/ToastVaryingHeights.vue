<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

const TEXTS = [
  'Short message.',
  'A bit longer message that spans two lines.',
  'This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.',
  'An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.',
]

// The button and the list read the manager of the provider above them.
const ToastButton = defineComponent(() => {
  const toastManager = useToastManager()
  let count = 0

  function createToast() {
    count += 1
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)]
    toastManager.add({
      title: `Toast ${count} created`,
      description,
    })
  }

  return () =>
    h(
      'button',
      { type: 'button', class: 'button', onClick: createToast },
      'Create varying height toast',
    )
})

const ToastList = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, class: 'toast-stack' }, () =>
        h(Toast.Content, { class: 'toast-stack-content' }, () => [
          h('div', { class: 'toast-stack-text' }, [
            h(Toast.Title, { class: 'toast-stack-title' }),
            h(Toast.Description, { class: 'toast-stack-description' }),
          ]),
          h(Toast.Close, { class: 'toast-stack-button' }, () => 'Dismiss'),
        ]),
      ),
    )
})
</script>

<template>
  <Toast.Provider>
    <ToastButton />
    <Toast.Portal>
      <Toast.Viewport class="toast-stack-viewport">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
