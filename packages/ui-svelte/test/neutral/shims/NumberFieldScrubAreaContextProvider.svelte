<script lang="ts">
  import type { Snippet } from 'svelte'
  import { setNumberFieldScrubAreaContext } from '../../../src/number-field/context'
  import type { NumberFieldScrubAreaContext } from '../../../src/number-field/context'

  let { value, children }: { value: NumberFieldScrubAreaContext; children?: Snippet } = $props()

  setNumberFieldScrubAreaContext({
    get isScrubbing() {
      return value.isScrubbing
    },
    get isTouchInput() {
      return value.isTouchInput
    },
    get isPointerLockDenied() {
      return value.isPointerLockDenied
    },
    get scrubAreaCursorRef() {
      return value.scrubAreaCursorRef
    },
  })
</script>

{@render children?.()}
