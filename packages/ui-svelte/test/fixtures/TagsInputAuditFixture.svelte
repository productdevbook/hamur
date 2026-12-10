<script lang="ts">
  import { untrack } from 'svelte'
  import { Field } from '../../src/field'
  import { TagsInput } from '../../src/tags-input'

  let {
    root = {},
    list = {},
    tag = {},
    content = {},
    text = {},
    editInput = {},
    remove = {},
    input = {},
    clear = {},
    initial = ['react', 'vue'],
    controlled = true,
    withField = false,
    showClear = true,
    editable = false,
    renderRoot = false,
    renderTag = false,
    attachTag = undefined as ((node: HTMLElement) => void) | undefined,
    onTags = (_: readonly string[]) => {},
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let tags = $state<string[]>(untrack(() => [...initial]))
  let rootRef = $state<HTMLElement | null>(null)
  let listRef = $state<HTMLElement | null>(null)
  let tagRef = $state<HTMLElement | null>(null)
  let contentRef = $state<HTMLElement | null>(null)
  let textRef = $state<HTMLElement | null>(null)
  let removeRef = $state<HTMLElement | null>(null)
  let inputRef = $state<HTMLElement | null>(null)
  let clearRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = {
      root: rootRef,
      list: listRef,
      tag: tagRef,
      content: contentRef,
      text: textRef,
      remove: removeRef,
      input: inputRef,
      clear: clearRef,
    }
    untrack(() => record('refs', refs))
  })
  const change = (next: string[], details: any) => {
    root.onValueChange?.(next, details)
    if (details.isCanceled) return
    tags = next
    onTags(next)
  }
  const valueProps = $derived(
    controlled ? { value: tags } : { defaultValue: untrack(() => [...initial]) },
  )
</script>

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-empty={String(state.empty)} {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet tagRendered(props: Record<string, any>, state: any)}
  <article data-rendered-editing={String(state.editing)} {...props}>{@render props.children?.()}</article>
{/snippet}

{#snippet body(value: string)}
  <TagsInput.TagContent bind:ref={contentRef} data-testid={`content-${value}`} {...content}>
    <TagsInput.TagText bind:ref={textRef} data-testid={`text-${value}`} {...text} />
    <TagsInput.TagEditInput data-testid={`edit-${value}`} {...editInput} />
    <TagsInput.TagRemove bind:ref={removeRef} data-testid={`remove-${value}`} {...remove}>×</TagsInput.TagRemove>
  </TagsInput.TagContent>
{/snippet}

{#snippet parts()}
  <TagsInput.List bind:ref={listRef} aria-label="Topics" data-testid="list" {...list}>
    {#each tags as value, index (`${index}:${value}`)}
      {#if renderTag}
        <TagsInput.Tag bind:ref={tagRef} {value} data-testid={`tag-${value}`} render={tagRendered} {...tag}>{@render body(value)}</TagsInput.Tag>
      {:else if attachTag}
        <TagsInput.Tag {value} data-testid={`tag-${value}`} {@attach attachTag} {...tag}>{@render body(value)}</TagsInput.Tag>
      {:else}
        <TagsInput.Tag bind:ref={tagRef} {value} data-testid={`tag-${value}`} {...tag}>{@render body(value)}</TagsInput.Tag>
      {/if}
    {/each}
  </TagsInput.List>
  <TagsInput.Input bind:ref={inputRef} data-testid="input" {...input} />
  {#if showClear}
    <TagsInput.Clear bind:ref={clearRef} aria-label="Clear all" data-testid="clear" {...clear}>Clear</TagsInput.Clear>
  {/if}
{/snippet}

{#snippet rootBody()}
  {#if renderRoot}
    <TagsInput.Root
      bind:ref={rootRef}
      {...valueProps}
      {editable}
      data-testid="root"
      render={rootRendered}
      {...root}
      onValueChange={change}
    >
      {@render parts()}
    </TagsInput.Root>
  {:else}
    <TagsInput.Root
      bind:ref={rootRef}
      {...valueProps}
      {editable}
      data-testid="root"
      {...root}
      onValueChange={change}
    >
      {@render parts()}
    </TagsInput.Root>
  {/if}
{/snippet}

{#if withField}
  <Field.Root name="topics" data-testid="field">
    <Field.Label data-testid="label">Topics</Field.Label>
    {@render rootBody()}
    <Field.Description data-testid="description">Pick some</Field.Description>
  </Field.Root>
{:else}
  {@render rootBody()}
{/if}
