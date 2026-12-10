<script lang="ts">
  import { untrack } from 'svelte'
  import { Marquee } from '../../src/marquee'

  let {
    root = {},
    viewport = {},
    content = {},
    control = {},
    controlText = '',
    showControl = true,
    renderRoot = false,
    renderContent = false,
    attachContent = undefined as ((node: HTMLElement) => void) | undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let viewportRef = $state<HTMLElement | null>(null)
  let contentRef = $state<HTMLElement | null>(null)
  let controlRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = { root: rootRef, viewport: viewportRef, content: contentRef, control: controlRef }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-playing={String(state.playing)} data-rendered-orientation={state.orientation} {...props}>
    {@render props.children?.()}
  </section>
{/snippet}

{#snippet contentRendered(props: Record<string, any>, state: any)}
  <article data-rendered-reverse={String(state.reverse)} {...props}>{@render props.children?.()}</article>
{/snippet}

{#snippet body()}
  {#if showControl}
    <Marquee.PlayControl bind:ref={controlRef} data-testid="control" {...control}>{controlText}</Marquee.PlayControl>
  {/if}
  <Marquee.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
    {#if renderContent}
      <Marquee.Content bind:ref={contentRef} data-testid="content" render={contentRendered} {...content}>
        <a href="#a">A</a>
      </Marquee.Content>
    {:else if attachContent}
      <Marquee.Content data-testid="content" {@attach attachContent} {...content}><a href="#a">A</a></Marquee.Content>
    {:else}
      <Marquee.Content bind:ref={contentRef} data-testid="content" {...content}><a href="#a">A</a></Marquee.Content>
    {/if}
  </Marquee.Viewport>
{/snippet}

{#if renderRoot}
  <Marquee.Root bind:ref={rootRef} aria-label="News" data-testid="root" render={rootRendered} {...root}>
    {@render body()}
  </Marquee.Root>
{:else}
  <Marquee.Root bind:ref={rootRef} aria-label="News" data-testid="root" {...root}>
    {@render body()}
  </Marquee.Root>
{/if}
