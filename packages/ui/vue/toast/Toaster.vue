<script lang="ts">
import { defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { Toast as ToastPrimitive } from '@hamur/ui-vue/toast'
import type { ToastManager } from '@hamur/ui-vue/toast'
import {
  toastIconClassName,
  toastIconErrorClassName,
  toastIconLoadingClassName,
  toastTextClassName,
} from '../../styles/toast.ts'
import Toast from './Toast.vue'
import ToastAction from './ToastAction.vue'
import ToastClose from './ToastClose.vue'
import ToastContent from './ToastContent.vue'
import ToastDescription from './ToastDescription.vue'
import ToastPortal from './ToastPortal.vue'
import ToastProvider from './ToastProvider.vue'
import ToastTitle from './ToastTitle.vue'
import ToastViewport from './ToastViewport.vue'
import { toast } from '.'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function svg(children: VNode[], className?: string) {
  return h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      class: className,
    },
    children,
  )
}

const path = (d: string) => h('path', { d })
const circle = () => h('circle', { cx: '12', cy: '12', r: '10' })

// The icon of a toast's `type`, as base-vega's: none for a type it does not know.
function typeIcon(type: string | undefined): VNode | null {
  switch (type) {
    case 'success':
      return svg([circle(), path('m9 12 2 2 4-4')])
    case 'info':
      return svg([circle(), path('M12 16v-4'), path('M12 8h.01')])
    case 'warning':
      return svg([
        path('m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'),
        path('M12 9v4'),
        path('M12 17h.01'),
      ])
    case 'error':
      return svg(
        [
          path('m15 9-6 6'),
          path(
            'M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z',
          ),
          path('m9 9 6 6'),
        ],
        toastIconErrorClassName,
      )
    case 'loading':
      return svg([path('M21 12a9 9 0 1 1-6.219-8.56')], toastIconLoadingClassName)
    default:
      return null
  }
}

function ToastIcon(type: string | undefined) {
  const icon = typeIcon(type)
  return icon && h('span', { 'data-slot': 'toast-icon', class: toastIconClassName }, [icon])
}

// The provider's toasts, each as base-vega's list renders it. `toasts` is a getter of Base UI's
// manager, read while rendering so the list follows the store.
const ToastList = defineComponent({
  name: 'ToastList',
  setup() {
    const manager = ToastPrimitive.useToastManager()
    return () =>
      manager.toasts.map((item) =>
        h(Toast, { key: item.id, toast: item }, () =>
          h(ToastContent, null, () => [
            ToastIcon(item.type),
            h('div', { class: toastTextClassName }, [h(ToastTitle), h(ToastDescription)]),
            h(ToastAction),
            h(ToastClose),
          ]),
        ),
      )
  },
})
</script>

<script setup lang="ts">
// `toastManager` defaults to the exported `toast`, so `toast.add({ title })` from anywhere shows a
// toast, as base-vega's does; `limit` and `timeout` fall through to the Base UI provider.
const props = defineProps<{ toastManager?: ToastManager }>()
</script>

<template>
  <ToastProvider :toast-manager="props.toastManager ?? toast">
    <slot />
    <ToastPortal>
      <ToastViewport>
        <ToastList />
      </ToastViewport>
    </ToastPortal>
  </ToastProvider>
</template>
