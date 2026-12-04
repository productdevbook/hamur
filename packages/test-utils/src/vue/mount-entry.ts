import { defineComponent, h, reactive, shallowRef, type Component } from "vue"

const target = shallowRef<Component | undefined>()
const props = reactive<Record<string, unknown>>({})

export default defineComponent({
  name: "HamurTestMount",
  inheritAttrs: false,
  setup() {
    return () => (target.value ? h(target.value, { ...props }) : null)
  },
})

export function show(component: unknown, next: Record<string, unknown>): void {
  Object.assign(props, next)
  target.value = component as Component
}

export function setProps(next: Record<string, unknown>): void {
  Object.assign(props, next)
}

export function unmount(): void {
  target.value = undefined
}
