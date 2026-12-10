<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

// The button and the list read the manager of the provider above them.
const PromiseDemo = defineComponent(() => {
  const toastManager = useToastManager()

  function runPromise() {
    toastManager
      .promise(
        // Simulate an API request with a promise that resolves after 2 seconds
        new Promise<string>((resolve, reject) => {
          const shouldSucceed = Math.random() > 0.3 // 70% success rate
          setTimeout(() => {
            if (shouldSucceed) {
              resolve('operation completed')
            } else {
              reject(new Error('operation failed'))
            }
          }, 2000)
        }),
        {
          loading: 'Loading data…',
          success: (data: string) => `Success: ${data}`,
          error: (err: Error) => `Error: ${err.message}`,
        },
      )
      // The returned promise rejects with the error, which the toast already shows.
      .catch(() => {})
  }

  return () => h('button', { type: 'button', class: 'button', onClick: runPromise }, 'Run promise')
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
    <PromiseDemo />
    <Toast.Portal>
      <Toast.Viewport class="toast-stack-viewport">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
