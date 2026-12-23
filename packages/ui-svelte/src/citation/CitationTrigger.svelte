<script lang="ts">
  import { citationPrimitive, getCitationText, getCitationTriggerTag } from '@hamur/ui-dom/citation'
  import Part from '../internals/Part.svelte'
  import { requireInstance, usePopupTrigger } from '../internals/primitive-popup.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import type { CitationTriggerProps } from './types'

  let { id, disabled, nativeButton, sources, occurrence, openOnHover, delay, closeDelay, children, ref = $bindable(null), ...rest }: CitationTriggerProps = $props()
  const uid = $props.id()
  const instance = requireInstance('citation')
  const tag = useSelect(instance, (_, options) => getCitationTriggerTag(options, { sources }))
  const text = useSelect(instance, (state, options) => getCitationText('trigger', state, options, { sources }))
  const part = usePopupTrigger(
    citationPrimitive,
    () => undefined,
    () => ({ key: id ?? `base-ui-${uid}`, id, disabled, nativeButton, sources, occurrence, openOnHover, delay, closeDelay, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'] }),
    () => ({ ...rest, children: content }),
    { ref: (node) => (ref = node) },
  )
</script>

{#snippet content()}{#if children}{@render children()}{:else}{text.value}{/if}{/snippet}<Part {part} tag={tag.value} />
