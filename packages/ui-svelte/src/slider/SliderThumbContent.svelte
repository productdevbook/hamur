<script lang="ts">
  import type { Snippet } from 'svelte'
  import { sliderThumbPrehydrationScript } from '@hamur/ui-dom'
  import { getSliderThumbIndex, getSliderViewValues } from '@hamur/ui-dom/slider'
  import { useCSPContext } from '../internals/csp.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import SliderInput from './parts/SliderInput.svelte'
  import { useSliderThumbInput } from './sliderParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const uid = $props.id()
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  const thumb = useSliderThumbInput()
  // Rendered with the last thumb, so all the preceding thumbs are in the DOM; removed once mounted.
  const prehydrate = useSelect(
    useInstance('slider')!,
    (state, options) =>
      options.thumbAlignment === 'edge' &&
      getSliderThumbIndex(state, options, { key: thumb.key(), index: thumb.index() }) ===
        getSliderViewValues(state, options).values.length - 1,
  )
</script>

{@render children?.()}<SliderInput {...thumb.props()} {@attach thumb.attach} />{#if hydrating.value && prehydrate.value}{@html `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${sliderThumbPrehydrationScript}</` + 'script>'}{/if}
