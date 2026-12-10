<script lang="ts">
  import type { Component } from 'svelte'
  import { useMentionInputRootState } from './mentionInputParts.svelte'

  // A Combobox part under the Mention Input, its functions given the Root state under its own.
  let {
    part,
    class: className,
    style,
    render,
    ref = $bindable(null),
    ...rest
  }: {
    part: Component<any> | string | null
    class?: any
    style?: any
    render?: any
    ref?: HTMLElement | null
    [attribute: string]: unknown
  } = $props()

  const Part = $derived(part as Component<any>)
  const rootState = useMentionInputRootState()

  const resolvedClass = $derived(
    typeof className === 'function'
      ? (state: object) => className({ ...rootState.value, ...state })
      : className,
  )
  const resolvedStyle = $derived(
    typeof style === 'function'
      ? (state: object) => style({ ...rootState.value, ...state })
      : style,
  )
</script>

{#snippet withRootState(props: any, state: any)}{@render render(props, {
    ...rootState.value,
    ...state,
  })}{/snippet}

<Part
  {...rest}
  class={resolvedClass}
  style={resolvedStyle}
  render={render ? withRootState : undefined}
  bind:ref
/>
