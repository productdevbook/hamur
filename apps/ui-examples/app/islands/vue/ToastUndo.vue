<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

// The button and the list read the manager of the provider above them.
const Form = defineComponent(() => {
  const toastManager = useToastManager()

  function action() {
    const id = toastManager.add({
      title: 'Action performed',
      description: 'You can undo this action.',
      type: 'success',
      timeout: 10000,
      actionProps: {
        children: 'Undo',
        onClick() {
          toastManager.close(id)
          toastManager.add({
            title: 'Action undone',
          })
        },
      },
    })
  }

  return () => h('button', { type: 'button', class: 'button', onClick: action }, 'Perform action')
})

const ToastList = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, class: 'toast-stack' }, () =>
        h(Toast.Content, { class: 'toast-stack-content' }, () =>
          h('div', { class: 'toast-stack-text with-action' }, [
            h('div', { class: 'toast-stack-message' }, [
              h(Toast.Title, { class: 'toast-stack-title' }),
              h(Toast.Description, { class: 'toast-stack-description' }),
            ]),
            h(Toast.Action, { class: 'toast-stack-button' }),
          ]),
        ),
      ),
    )
})
</script>

<template>
  <Toast.Provider>
    <Form />
    <Toast.Portal>
      <Toast.Viewport class="toast-stack-viewport">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
