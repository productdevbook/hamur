<script lang="ts">
  import { useRender } from '../../src/use-render'
  import type { UseRenderParameters } from '../../src/use-render'

  let {
    defaultTagName,
    enabled,
    state,
    stateAttributesMapping,
    props,
    ref,
    withRender = false,
  }: {
    defaultTagName?: string
    enabled?: boolean
    state?: Record<string, unknown>
    stateAttributesMapping?: UseRenderParameters<any, any, any>['stateAttributesMapping']
    props?: Record<string, unknown>
    ref?: UseRenderParameters<any, any, any>['ref']
    withRender?: boolean
  } = $props()

  // Getters keep the hook's result in step with the fixture's props, which change after setup.
  const element = useRender({
    get defaultTagName() {
      return defaultTagName
    },
    get enabled() {
      return enabled
    },
    get state() {
      return state
    },
    get stateAttributesMapping() {
      return stateAttributesMapping
    },
    get props() {
      return props
    },
    get ref() {
      return ref
    },
    get render() {
      return withRender ? renderLink : undefined
    },
  })
</script>

{#snippet renderLink(props: Record<string, unknown>, state: Record<string, unknown>)}
  <a {...props} data-rendered={String(Object.keys(state).length)}>link</a>
{/snippet}

{#if element}
  <element.component {...element.props}>
    {#snippet children()}content{/snippet}
  </element.component>
{/if}
