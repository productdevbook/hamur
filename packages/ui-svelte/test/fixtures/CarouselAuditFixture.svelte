<script lang="ts">
  import { untrack } from 'svelte'
  import { Carousel } from '../../src/carousel'

  let {
    root = {},
    viewport = {},
    slide = {},
    previous = {},
    next = {},
    autoplayControl = {},
    tabList = {},
    tab = {},
    count = 4,
    tabs = false,
    autoplay = false,
    valueSnippet = false,
    tabText = false,
    renderRoot = false,
    renderSlide = false,
    attachSlide = undefined as ((node: HTMLElement) => void) | undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const slides = $derived(Array.from({ length: count }, (_, index) => index))
  let rootRef = $state<HTMLElement | null>(null)
  let viewportRef = $state<HTMLElement | null>(null)
  let slideRef = $state<HTMLElement | null>(null)
  let previousRef = $state<HTMLElement | null>(null)
  let nextRef = $state<HTMLElement | null>(null)
  let autoplayRef = $state<HTMLElement | null>(null)
  let tabListRef = $state<HTMLElement | null>(null)
  let tabRef = $state<HTMLElement | null>(null)
  let valueRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = {
      root: rootRef,
      viewport: viewportRef,
      slide: slideRef,
      previous: previousRef,
      next: nextRef,
      autoplay: autoplayRef,
      tabList: tabListRef,
      tab: tabRef,
      value: valueRef,
    }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-playing={String(state.playing)} data-rendered-orientation={state.orientation} {...props}>
    {@render props.children?.()}
  </section>
{/snippet}

{#snippet slideRendered(props: Record<string, any>, state: any)}
  <article data-rendered-index={String(state.index)} data-rendered-active={String(state.active)} {...props}>
    {@render props.children?.()}
  </article>
{/snippet}

{#snippet valueBody(state: any)}<b data-testid="value-text">{state.value}/{state.page}/{state.pageCount}</b>{/snippet}

{#snippet pagesBody(pages: readonly { index: number; start: number; end: number }[])}
  {#each pages as page (page.index)}
    {#if page.index === 0 && tabText}
      <Carousel.Tab bind:ref={tabRef} page={page.index} data-testid={`tab-${page.index}`} {...tab}>Page {page.index + 1}</Carousel.Tab>
    {:else if page.index === 0}
      <Carousel.Tab bind:ref={tabRef} page={page.index} data-testid={`tab-${page.index}`} {...tab} />
    {:else if tabText}
      <Carousel.Tab page={page.index} data-testid={`tab-${page.index}`}>Page {page.index + 1}</Carousel.Tab>
    {:else}
      <Carousel.Tab page={page.index} data-testid={`tab-${page.index}`} />
    {/if}
  {/each}
{/snippet}

{#snippet body()}
  <Carousel.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
    {#each slides as index (index)}
      {#if index === 0 && renderSlide}
        <Carousel.Slide bind:ref={slideRef} data-testid="slide-0" render={slideRendered} {...slide}>Slide 0</Carousel.Slide>
      {:else if index === 0 && attachSlide}
        <Carousel.Slide data-testid="slide-0" {@attach attachSlide} {...slide}>Slide 0</Carousel.Slide>
      {:else if index === 0}
        <Carousel.Slide bind:ref={slideRef} data-testid="slide-0" {...slide}>Slide 0</Carousel.Slide>
      {:else}
        <Carousel.Slide data-testid={`slide-${index}`}>Slide {index}</Carousel.Slide>
      {/if}
    {/each}
  </Carousel.Viewport>
  <Carousel.Previous bind:ref={previousRef} data-testid="previous" {...previous}>Prev</Carousel.Previous>
  <Carousel.Next bind:ref={nextRef} data-testid="next" {...next}>Next</Carousel.Next>
  {#if autoplay}
    <Carousel.AutoplayControl bind:ref={autoplayRef} data-testid="autoplay" {...autoplayControl} />
  {/if}
  {#if tabs}
    <Carousel.TabList bind:ref={tabListRef} data-testid="tablist" {...tabList}>
      {#snippet children(pages)}{@render pagesBody(pages)}{/snippet}
    </Carousel.TabList>
  {/if}
  {#if valueSnippet}
    <Carousel.Value bind:ref={valueRef} data-testid="value">
      {#snippet children(state)}{@render valueBody(state)}{/snippet}
    </Carousel.Value>
  {:else}
    <Carousel.Value bind:ref={valueRef} data-testid="value" />
  {/if}
{/snippet}

{#if renderRoot}
  <Carousel.Root bind:ref={rootRef} aria-label="Gallery" {autoplay} data-testid="root" render={rootRendered} {...root}>
    {@render body()}
  </Carousel.Root>
{:else}
  <Carousel.Root bind:ref={rootRef} aria-label="Gallery" {autoplay} data-testid="root" {...root}>
    {@render body()}
  </Carousel.Root>
{/if}
