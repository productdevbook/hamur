<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    cascaderPathsOf,
    cascaderValueOf,
    cascaderValueText,
    isCascaderEmpty,
  } from '@hamur/ui-dom/cascader'
  import ValueLabel from '../internals/ValueLabel.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { useCascaderInstance } from './cascaderParts.svelte'

  let {
    children,
    placeholder,
  }: {
    children?: Snippet<[value: any, paths: any[][]]> | undefined
    placeholder?: unknown
  } = $props()

  const instance = useCascaderInstance('Value')!
  const value = useSelect(instance, (state, options) => cascaderValueOf(state, options))
  const text = useSelect(instance, (state, options) => {
    void state.revision
    return cascaderValueText(state, options)
  })
  const paths = useSelect(instance, (state, options) => {
    void state.revision
    return cascaderPathsOf(state, options)
  })
  const empty = useSelect(instance, isCascaderEmpty)
</script>

{#if children}{@render children(value.value, paths.value)}{:else if empty.value}<ValueLabel
    label={placeholder}
  />{:else}{text.value}{/if}
