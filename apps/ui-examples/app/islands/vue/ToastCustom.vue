<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

interface CustomToastData {
  userId: string
}

// The button and the list read the manager of the provider above them.
const CustomToast = defineComponent(() => {
  const toastManager = useToastManager()

  function action() {
    const data: CustomToastData = {
      userId: '123',
    }

    toastManager.add({
      title: 'Toast with custom data',
      data,
    })
  }

  return () =>
    h('button', { type: 'button', class: 'button', onClick: action }, 'Create custom toast')
})

const ToastList = defineComponent(() => {
  const toastManager = useToastManager<CustomToastData>()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, class: 'toast-stack' }, () =>
        h(Toast.Content, { class: 'toast-stack-content' }, () => [
          h('div', { class: 'toast-stack-text' }, [
            h(Toast.Title, { class: 'toast-stack-title' }, () => toast.title),
            toast.data?.userId !== undefined
              ? h(
                  Toast.Description,
                  { class: 'toast-stack-description' },
                  () => `data.userId is ${toast.data!.userId}`,
                )
              : h(Toast.Description, { class: 'toast-stack-description' }),
          ]),
          h(Toast.Close, { class: 'toast-stack-button' }, () => 'Dismiss'),
        ]),
      ),
    )
})
</script>

<template>
  <Toast.Provider>
    <CustomToast />
    <Toast.Portal>
      <Toast.Viewport class="toast-stack-viewport">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
