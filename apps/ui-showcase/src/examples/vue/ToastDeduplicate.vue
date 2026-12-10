<script setup lang="ts">
import { defineComponent, h } from 'vue'
import { Toast, useToastManager } from '@hamur/ui-vue/toast'

// The button and the list read the manager of the provider above them.
const PulseToastButton = defineComponent(() => {
  const toastManager = useToastManager()

  function createToast() {
    toastManager.add({
      id: 'save-status',
      title: 'Draft saved',
      description: 'Click again while it is visible to replay the pulse.',
    })
  }

  return () => h('button', { type: 'button', class: 'button', onClick: createToast }, 'Save draft')
})

// New toasts start with `updateKey: 0`, so the first add skips the replay pulse.
const classOf = (updateKey: number | undefined) =>
  updateKey ? `toast-stack ${updateKey % 2 === 0 ? 'pulse-even' : 'pulse-odd'}` : 'toast-stack'

const ToastList = defineComponent(() => {
  const toastManager = useToastManager()
  return () =>
    toastManager.toasts.map((toast) =>
      h(Toast.Root, { key: toast.id, toast, class: classOf(toast.updateKey) }, () =>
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
    <PulseToastButton />
    <Toast.Portal>
      <Toast.Viewport class="toast-stack-viewport">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
</template>
