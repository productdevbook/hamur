<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

// The button and the list read the manager of the provider above them.
const ToastButton = defineComponent(() => {
  const toastManager = useToastManager()
  let count = 0

  function createToast() {
    count += 1
    toastManager.add({
      title: `Toast ${count} created`,
      description: 'This is a toast notification.',
    })
  }

  return () =>
    h('button', { type: 'button', class: 'button', onClick: createToast }, 'Create toast')
})

const ToastList = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, swipeDirection: 'up', class: 'toast-stack top' }, () =>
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
      <Toast.Viewport class="toast-stack-viewport top">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
