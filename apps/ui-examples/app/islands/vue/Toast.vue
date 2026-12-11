<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'
import { play } from './_play'

// The button and the list read the manager of the provider above them.
const ToastButton = defineComponent(() => {
  const toastManager = useToastManager()
  let count = 0
  const add = () => {
    count += 1
    toastManager.add({
      title: `Draft ${count} saved`,
      description: 'You can find it in your drafts.',
    })
  }
  return () => h('button', { type: 'button', class: 'button', onClick: add }, 'Save draft')
})

const ToastList = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, class: 'toast' }, () =>
        h(Toast.Content, { class: 'toast-content' }, () => [
          h(Toast.Title, { class: 'toast-title' }),
          h(Toast.Description, { class: 'muted' }),
          h(Toast.Close, { class: 'toast-close', 'aria-label': 'Dismiss' }, () => 'Dismiss'),
        ]),
      ),
    )
})
</script>

<template>
  <Toast.Provider v-bind="play('Provider')">
    <ToastButton />
    <Toast.Portal v-bind="play('Portal')">
      <Toast.Viewport class="toast-viewport" v-bind="play('Viewport')">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
