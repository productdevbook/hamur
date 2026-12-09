<script lang="ts">
  import type { Snippet } from 'svelte'
  import { isTreeSelectEmpty, treeSelectValueText } from '@hamur/ui-dom/tree-select'
  import { treeValueOf } from '@hamur/ui-dom/tree'
  import ValueLabel from '../internals/ValueLabel.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { useTreeSelectInstance } from './treeSelectParts.svelte'

  let {
    children,
    placeholder,
  }: { children?: Snippet<[value: any]> | undefined; placeholder?: unknown } = $props()

  const instance = useTreeSelectInstance()
  const value = useSelect(instance, (state, options) => treeValueOf(state, options))
  const text = useSelect(instance, treeSelectValueText)
  const empty = useSelect(instance, isTreeSelectEmpty)
</script>

{#if children}{@render children(value.value)}{:else if empty.value}<ValueLabel
    label={placeholder}
  />{:else}{text.value}{/if}
