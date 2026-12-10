import { defineComponent } from 'vue'
import type { PropType, VNode } from 'vue'
import type { PresenceState } from '@hamur/ui-core'
import { presencePrimitive, presenceTags } from '@hamur/ui-dom/presence'
import { useBarePart, usePrimitive } from '../primitive'
import type { UsePartProps } from '../primitive'
import { isServerRendering, useIsHydrating } from '../server'

export type { PresenceState }
export type { PresenceTransitionStatus } from '@hamur/ui-core'

/**
 * Renders the app's element while `present` is true, plays its enter animation, and keeps it
 * through its exit animation when `present` turns false.
 * Renders a `<div>` element.
 */
export const Presence = /* @__PURE__ */ defineComponent({
  name: 'Presence',
  inheritAttrs: false,
  props: {
    /** Whether the element is shown. When it turns false, the element exits, then leaves. */
    present: { type: Boolean, required: true },
    /** Whether the element stays in the document, hidden, while not present. @default false */
    keepMounted: { type: Boolean, default: false },
    /** Called once the enter or exit animation of a change of `present` has finished. */
    onPresentChangeComplete: Function as PropType<(present: boolean) => void>,
    className: { type: null as unknown as PropType<UsePartProps['className']>, default: undefined },
    style: { type: null, default: undefined },
    render: { type: null as unknown as PropType<UsePartProps['render']>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const hydrating = useIsHydrating()
    const renderer = {
      flushSync: (fn: () => void) => fn(),
      get hydrating() {
        return hydrating.value
      },
    }
    const instance = usePrimitive(presencePrimitive, () => ({
      present: props.present,
      keepMounted: props.keepMounted,
      onPresentChangeComplete: props.onPresentChangeComplete,
      renderer,
    }))
    // The runtime starts the enter as it is made, so the first render already carries the starting style.
    if (!isServerRendering() && instance.awake) void instance.api
    const part = useBarePart(instance, 'presence', presenceTags.presence, undefined, true)
    return () =>
      part(props as UsePartProps, attrs, slots.default as (slot: { state: any }) => VNode[])
  },
})
