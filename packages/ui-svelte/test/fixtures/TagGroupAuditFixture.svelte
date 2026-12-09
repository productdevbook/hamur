<script lang="ts">
  import { untrack } from 'svelte'
  import { TagGroup } from '../../src/tag-group'

  let {
    root = {},
    tag = {},
    content = {},
    text = {},
    remove = {},
    empty = {},
    items = ['open', 'bug', 'docs'],
    showEmpty = true,
    renderRoot = false,
    renderTag = false,
    attachTag = undefined as ((node: HTMLElement) => void) | undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let tagRef = $state<HTMLElement | null>(null)
  let contentRef = $state<HTMLElement | null>(null)
  let textRef = $state<HTMLElement | null>(null)
  let removeRef = $state<HTMLElement | null>(null)
  let emptyRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = {
      root: rootRef,
      tag: tagRef,
      content: contentRef,
      text: textRef,
      remove: removeRef,
      empty: emptyRef,
    }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-empty={String(state.empty)} {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet tagRendered(props: Record<string, any>, state: any)}
  <article data-rendered-selected={String(state.selected)} {...props}>{@render props.children?.()}</article>
{/snippet}

{#snippet body(value: string)}
  <TagGroup.TagContent bind:ref={contentRef} data-testid={`content-${value}`} {...content}>
    <TagGroup.TagText bind:ref={textRef} data-testid={`text-${value}`} {...text} />
    <TagGroup.TagRemove bind:ref={removeRef} data-testid={`remove-${value}`} {...remove}>×</TagGroup.TagRemove>
  </TagGroup.TagContent>
{/snippet}

{#snippet group()}
  {#each items as value (value)}
    {#if renderTag}
      <TagGroup.Tag bind:ref={tagRef} {value} data-testid={`tag-${value}`} render={tagRendered} {...tag}>{@render body(value)}</TagGroup.Tag>
    {:else if attachTag}
      <TagGroup.Tag {value} data-testid={`tag-${value}`} {@attach attachTag} {...tag}>{@render body(value)}</TagGroup.Tag>
    {:else}
      <TagGroup.Tag bind:ref={tagRef} {value} data-testid={`tag-${value}`} {...tag}>{@render body(value)}</TagGroup.Tag>
    {/if}
  {/each}
  {#if showEmpty}
    <TagGroup.Empty bind:ref={emptyRef} data-testid="empty" {...empty}>No tags</TagGroup.Empty>
  {/if}
{/snippet}

{#if renderRoot}
  <TagGroup.Root bind:ref={rootRef} aria-label="Filters" data-testid="root" render={rootRendered} {...root}>
    {@render group()}
  </TagGroup.Root>
{:else}
  <TagGroup.Root bind:ref={rootRef} aria-label="Filters" data-testid="root" {...root}>
    {@render group()}
  </TagGroup.Root>
{/if}
