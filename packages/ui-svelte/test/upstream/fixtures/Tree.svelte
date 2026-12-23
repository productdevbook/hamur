<script lang="ts" module>
  import type { Snippet } from 'svelte'

  export const Fragment: unique symbol = Symbol('Fragment')

  /** A component defined with `defineComponent`: `setup` runs once, the function it returns renders. */
  export interface SetupComponent {
    __setup: (props: Record<string, any>) => () => any
  }

  export interface VNode {
    type: string | typeof Fragment | SetupComponent | ((...args: any[]) => any)
    props: Record<string, any>
    children: any[]
  }

  export type Child = VNode | string | number | boolean | null | undefined | Child[]
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import { createAttachmentKey } from 'svelte/attachments'
  import { styleToString } from '@hamur/ui-core'
  import Self from './Tree.svelte'
  import Setup from './Setup.svelte'

  let { node }: { node: any } = $props()

  const VOID = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'source',
    'track',
    'wbr',
  ])

  const isVNode = (value: any): value is VNode =>
    value !== null && typeof value === 'object' && !Array.isArray(value) && 'type' in value

  const nodeProps = $derived<Record<string, any>>(isVNode(node) ? node.props : {})
  const kids = $derived<any[]>(isVNode(node) ? node.children : [])
  const type = $derived(isVNode(node) ? node.type : null)

  // `ref` and `render` are adapter props, not attributes.
  const rest = $derived.by(() => {
    const { ref, render, children, key, instance, ...others } = nodeProps
    return others
  })
  // A React element takes an object for `style`; a plain Svelte element takes a string.
  const elementProps = $derived.by(() => {
    const { style } = rest
    return style && typeof style === 'object' ? { ...rest, style: styleToString(style) } : rest
  })
  const refCallback = $derived<((value: any) => void) | undefined>(
    typeof nodeProps.ref === 'function' ? nodeProps.ref : undefined,
  )
  const renderFn = $derived<((props: any, state: any) => any) | undefined>(
    typeof nodeProps.render === 'function' ? nodeProps.render : undefined,
  )
  // A `children` prop that is a snippet (from the props a `render` function receives).
  const snippetChildren = $derived<Snippet | undefined>(
    typeof nodeProps.children === 'function' ? nodeProps.children : undefined,
  )

  const elementAttachments = $derived.by(() => {
    const callback = refCallback
    if (!callback) {
      return {}
    }
    return {
      // Untracked: a ref callback that sets state (`ref={setAnchor}`) would otherwise subscribe the
      // attachment to that state, so each set re-ran it, its cleanup set `null`, and so on until
      // Svelte stopped with `effect_update_depth_exceeded`.
      [createAttachmentKey()]: (element: Element) => {
        untrack(() => callback(element))
        return () => untrack(() => callback(null))
      },
    }
  })

  let boundRef = $state<any>(null)
  let boundInstance = $state<any>(null)
</script>

{#snippet renderSnippet(renderProps: any, state: any)}
  <Self node={renderFn?.(renderProps, state)} />
{/snippet}

<!-- A snippet's arguments are not counted: the index (and a third argument, the Virtualizer's row
props) is passed on only when one was given. -->
{#snippet functionChildrenSnippet(arg: any, index: any, extra: any)}
  {@const fn = nodeProps.children as (...args: any[]) => any}
  <Self
    node={index === undefined ? fn(arg) : extra === undefined ? fn(arg, index) : fn(arg, index, extra)}
  />
{/snippet}

{#snippet childrenSnippet()}
  {#each kids as kid}
    <Self node={kid} />
  {/each}
{/snippet}

{#key isVNode(node) ? node.props.key : undefined}
{#if node === null || node === undefined || typeof node === 'boolean'}
  <!-- nothing -->
{:else if Array.isArray(node)}
  {#each node as item}
    <Self node={item} />
  {/each}
{:else if typeof node === 'string' || typeof node === 'number'}
  {node}
{:else if type === Fragment}
  {#each kids as kid}
    <Self node={kid} />
  {/each}
{:else if typeof type === 'string'}
  {#if VOID.has(type) || (type === 'textarea' && !kids.length)}
    <svelte:element this={type} {...elementProps} {...elementAttachments} />
  {:else}
    <svelte:element this={type} {...elementProps} {...elementAttachments}>
      {#if kids.length}
        {@render childrenSnippet()}
      {:else if snippetChildren}
        {@render snippetChildren()}
      {/if}
    </svelte:element>
  {/if}
{:else if type && '__setup' in type}
  <Setup definition={type} props={nodeProps} children={kids} />
{:else if typeof type === 'function'}
  {@const Component = type as any}
  <Component
    {...rest}
    bind:ref={
      () => boundRef,
      (value: any) => {
        boundRef = value
        refCallback?.(value)
      }
    }
    bind:this={
      () => boundInstance,
      (value: any) => {
        boundInstance = value
        nodeProps.instance?.(value)
      }
    }
    render={renderFn ? renderSnippet : undefined}
    children={kids.length
      ? childrenSnippet
      : typeof nodeProps.children === 'function'
        ? functionChildrenSnippet
        : undefined}
  />
{/if}
{/key}
