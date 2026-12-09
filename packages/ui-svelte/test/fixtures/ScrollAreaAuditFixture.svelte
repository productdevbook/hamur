<script lang="ts">
  import { CSPProvider } from '../../src/csp-provider'
  import { DirectionProvider } from '../../src/direction-provider'
  import { ScrollArea } from '../../src/scroll-area'

  let {
    variant = 'area',
    root = {},
    viewport = {},
    content = {},
    scrollbar = {},
    thumb = {},
    corner = {},
    disableStyleElements = false,
    refs = $bindable({}),
  }: Record<string, any> = $props()
</script>

{#snippet area()}
  <ScrollArea.Root data-testid="root" bind:ref={refs.root} {...root}>
    <ScrollArea.Viewport data-testid="viewport" bind:ref={refs.viewport} {...viewport}>
      <ScrollArea.Content data-testid="content" bind:ref={refs.content} {...content}>
        <div style="width: 1000px; height: 1000px"></div>
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar
      orientation="vertical"
      keepMounted
      data-testid="scrollbar"
      bind:ref={refs.scrollbar}
      {...scrollbar}
    >
      <ScrollArea.Thumb data-testid="thumb" bind:ref={refs.thumb} {...thumb} />
    </ScrollArea.Scrollbar>
    <ScrollArea.Scrollbar orientation="horizontal" keepMounted data-testid="scrollbar-x">
      <ScrollArea.Thumb data-testid="thumb-x" />
    </ScrollArea.Scrollbar>
    <ScrollArea.Corner data-testid="corner" bind:ref={refs.corner} {...corner} />
  </ScrollArea.Root>
{/snippet}

{#if variant === 'area'}
  <CSPProvider {disableStyleElements}>
    {@render area()}
  </CSPProvider>
{:else if variant === 'rtl'}
  <DirectionProvider direction="rtl">
    {@render area()}
  </DirectionProvider>
{:else if variant === 'render'}
  <ScrollArea.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.scrolling}-${state.hasOverflowX}`}>
        <ScrollArea.Viewport data-testid="viewport" />
      </section>
    {/snippet}
  </ScrollArea.Root>
{:else if variant === 'thumb-outside'}
  <ScrollArea.Root>
    <ScrollArea.Thumb />
  </ScrollArea.Root>
{:else if variant === 'content-outside'}
  <ScrollArea.Root>
    <ScrollArea.Content />
  </ScrollArea.Root>
{/if}
