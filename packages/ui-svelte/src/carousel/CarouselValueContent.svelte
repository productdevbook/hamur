<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCarouselValueText } from '@hamur/ui-core'
  import { getCarouselStateModel } from '@hamur/ui-dom/carousel'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { CarouselValueState } from './types'

  let { children }: { children?: Snippet<[state: CarouselValueState]> | undefined } = $props()
  const instance = useInstance('carousel')!
  const model = useSelect(instance, getCarouselStateModel)
  const state = $derived<CarouselValueState>({
    value: model.value.value,
    page: model.value.page,
    pageCount: model.value.pageCount,
  })
</script>

{#if children}{@render children(state)}{:else}{getCarouselValueText(
    model.value.labels,
    model.value.page,
    model.value.pageCount,
  )}{/if}
