<script lang="ts" module>
  import type { Snippet } from 'svelte'
  import type { Props, PropsInput, StateAttributesMapping } from '@hamur/ui-core'
  import { ATTRS } from './render'

  /** The `render` snippet: spread `props` on the element, which carries events, ARIA and `ref`. */
  export type RenderSnippet<State> = Snippet<[props: RenderProps, state: State]>

  /** Props handed to `render`. `children` is the part's own content, to render or ignore. */
  export interface RenderProps extends Props {
    children?: Snippet | undefined
  }

  export type ClassValue = string | undefined | null | false | Record<string, unknown> | ClassValue[]

  /** Props every Base UI part accepts beside its own. */
  export interface PartProps<State, Element extends HTMLElement = HTMLElement> {
    render?: RenderSnippet<State> | undefined
    class?: ClassValue | ((state: State) => ClassValue)
    style?: string | Record<string, unknown> | ((state: State) => string | Record<string, unknown>)
    ref?: Element | null
    children?: Snippet | undefined
    [attribute: string]: unknown
  }

  const VOID_TAGS = new Set(['input', 'hr', 'br', 'img', 'meta', 'link', 'source', 'wbr'])
  // Shared for the props a part leaves out. A default in the props destructuring costs a prop
  // accessor (and a derived for an object default) in every element.
  const NO_OBJECT = Object.freeze({})
  const NO_LIST = Object.freeze([]) as never[]

  export interface ElementOptions<State> {
    props?: (PropsInput | typeof ATTRS)[] | undefined
    mapping?: StateAttributesMapping<State> | undefined
  }
</script>

<script lang="ts" generics="State extends Record<string, any>">
  import { useElementProps } from './elementProps.svelte'

  // Renders a part's element, or hands the merged props to `render` (see `useElementProps`).
  let {
    tag,
    state,
    attrs,
    render,
    props,
    mapping,
    ref = $bindable(null),
    refs,
    styleOnCreate,
    children,
  }: {
    tag: string
    state?: State | undefined
    /** The part's rest props: `class`, `style`, events and attributes. */
    attrs?: Props | undefined
    render?: RenderSnippet<State> | undefined
    props?: (PropsInput | typeof ATTRS)[] | undefined
    mapping?: StateAttributesMapping<State> | undefined
    ref?: HTMLElement | null
    /** Internal element refs. Called with the element, then `null` on teardown. */
    refs?: ((element: any) => void)[] | undefined
    /** Writes the first style before the element is inserted (see `useElementProps`). */
    styleOnCreate?: boolean | undefined
    children?: Snippet | undefined
  } = $props()

  // No part changes its tag, so whether it is a void element is decided once.
  // svelte-ignore state_referenced_locally
  const isVoid = VOID_TAGS.has(tag)

  const element = useElementProps({
    // svelte-ignore state_referenced_locally
    tag,
    state: () => state ?? (NO_OBJECT as State),
    attrs: () => attrs ?? NO_OBJECT,
    render: () => render,
    props: () => props ?? NO_LIST,
    mapping: () => mapping,
    refs: () => refs ?? NO_LIST,
    setRef: (node) => {
      ref = node
    },
    // svelte-ignore state_referenced_locally
    styleOnCreate,
  })
</script>

<!-- The common tags are compiled templates (cloned, not created at runtime); the others go through
`svelte:element`. The ref is an attachment in the spread props (`useElementProps`), which runs
before the refs of the parts inside. -->
{#if render}
  {@render render({ ...element.props, children }, state ?? (NO_OBJECT as State))}
{:else if tag === 'div'}
  <div {...element.props}>{@render children?.()}</div>
{:else if tag === 'span'}
  <span {...element.props}>{@render children?.()}</span>
{:else if tag === 'button'}
  <button {...element.props}>{@render children?.()}</button>
{:else if isVoid}
  <svelte:element this={tag} {...element.props} />
{:else}
  <svelte:element this={tag} {...element.props}>{@render children?.()}</svelte:element>
{/if}
