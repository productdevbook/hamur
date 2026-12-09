import { Teleport, defineComponent, h, shallowRef } from 'vue'
import { usePortalBubbling } from '../src/portal-bubbling'

/** Teleported content whose presses reach the popups above it, as in a popup's Portal part. */
export const BubblingPortal = defineComponent({
  setup(_, { slots }) {
    const node = shallowRef<HTMLElement | null>(null)
    usePortalBubbling(node)
    return () => h(Teleport, { to: 'body' }, h('div', { ref: node }, slots.default?.()))
  },
})
