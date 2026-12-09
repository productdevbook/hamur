import { defineComponent, provide, shallowRef } from 'vue'
import type { PropType } from 'vue'
import { NumberFieldScrubAreaKey } from '../../../src/number-field'

interface ScrubAreaStub {
  isScrubbing: boolean
  isTouchInput: boolean
  isPointerLockDenied: boolean
  scrubAreaCursorRef: { current: HTMLElement | null }
}

/**
 * The upstream ScrubAreaCursor conformance tests provide a stub context: the same key here, with
 * the stub's booleans as refs.
 */
export const NumberFieldScrubAreaContext = {
  Provider: defineComponent({
    name: 'TestNumberFieldScrubAreaContext',
    props: { value: Object as PropType<ScrubAreaStub> },
    setup(props, { slots }) {
      const stub = props.value as ScrubAreaStub
      provide(NumberFieldScrubAreaKey, {
        isScrubbing: shallowRef(stub.isScrubbing),
        isTouchInput: shallowRef(stub.isTouchInput),
        isPointerLockDenied: shallowRef(stub.isPointerLockDenied),
        scrubAreaRef: { current: null },
        scrubAreaCursorRef: stub.scrubAreaCursorRef,
      })
      return () => slots.default?.()
    },
  }),
}
