<script lang="ts">
  import { untrack } from 'svelte'
  import { InfiniteScroll } from '../../src/infinite-scroll'

  let {
    root = {},
    feed = {},
    article = {},
    sentinel = {},
    trigger = {},
    count = 3,
    sides = ['end'],
    startTrigger = false,
    withFeed = true,
    articleLabels = true,
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'feed', 'article', 'sentinel', 'trigger', 'loading', 'error', 'end']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.loading ?? state.side ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet customButton(props: Record<string, any>, state: any)}
  <span data-rendered={`${state.side}`} {...props}>{@render props.children?.()}</span>
{/snippet}

<InfiniteScroll.Root
  data-testid="root"
  bind:ref={refs.root}
  render={renderPart === 'root' ? custom : undefined}
  {...root}
>
  {#if sides.includes('start')}
    <InfiniteScroll.Sentinel data-testid="sentinel-start" side="start">
      <InfiniteScroll.Loading data-testid="loading-start">Loading start</InfiniteScroll.Loading>
      <InfiniteScroll.Error data-testid="error-start">Failed start</InfiniteScroll.Error>
      <InfiniteScroll.End data-testid="end-start">Start of the list</InfiniteScroll.End>
      <InfiniteScroll.Trigger data-testid="trigger-start">Load earlier</InfiniteScroll.Trigger>
    </InfiniteScroll.Sentinel>
  {/if}
  {#if withFeed}
    <InfiniteScroll.Feed
      data-testid="feed"
      aria-label="Posts"
      bind:ref={refs.feed}
      render={renderPart === 'feed' ? custom : undefined}
      {...feed}
    >
      {#each Array.from({ length: count }, (_, index) => index) as index (index)}
        <InfiniteScroll.Article
          data-testid={`article-${index}`}
          {index}
          aria-label={articleLabels ? `Post ${index + 1}` : undefined}
          bind:ref={refs.article}
          {...article}
        >
          Post {index + 1}
        </InfiniteScroll.Article>
      {/each}
    </InfiniteScroll.Feed>
  {/if}
  {#if sides.includes('end')}
    <InfiniteScroll.Sentinel
      data-testid="sentinel"
      bind:ref={refs.sentinel}
      render={renderPart === 'sentinel' ? custom : undefined}
      {...sentinel}
    >
      <InfiniteScroll.Loading data-testid="loading" bind:ref={refs.loading}>Loading</InfiniteScroll.Loading>
      <InfiniteScroll.Error data-testid="error" bind:ref={refs.error}>Failed</InfiniteScroll.Error>
      <InfiniteScroll.End data-testid="end" bind:ref={refs.end}>The end</InfiniteScroll.End>
      <InfiniteScroll.Trigger
        data-testid="trigger"
        bind:ref={refs.trigger}
        render={renderPart === 'trigger' ? customButton : undefined}
        {...trigger}
      >
        Load more
      </InfiniteScroll.Trigger>
    </InfiniteScroll.Sentinel>
  {/if}
  {#if startTrigger}
    <InfiniteScroll.Trigger data-testid="plain-trigger" side="start">Start</InfiniteScroll.Trigger>
  {/if}
</InfiniteScroll.Root>
