<script lang="ts">
  import { untrack } from 'svelte'
  import { Tree } from '../../src/tree'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  const DATA = [
    { value: 'docs', children: [{ value: 'readme' }, { value: 'guide' }] },
    { value: 'src', children: [{ value: 'index' }] },
    { value: 'license' },
  ]

  let {
    variant = 'plain',
    root = {},
    item = {},
    content = {},
    toggle = {},
    text = {},
    indicator = {},
    group = {},
    empty = {},
    data = DATA,
    showEmpty = true,
    renderPart = '',
    field = {},
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'item', 'content', 'toggle', 'text', 'indicator', 'group', 'empty']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.expanded ?? state.selected ?? state.empty ?? state.open ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet node(entry: { value: string; children?: any[] })}
  <Tree.Item
    value={entry.value}
    data-testid={`item-${entry.value}`}
    bind:ref={refs.item}
    render={renderPart === 'item' ? custom : undefined}
    {...item}
  >
    <Tree.ItemContent
      data-testid={`content-${entry.value}`}
      bind:ref={refs.content}
      render={renderPart === 'content' ? custom : undefined}
      {...content}
    >
      <Tree.ItemToggle
        data-testid={`toggle-${entry.value}`}
        bind:ref={refs.toggle}
        render={renderPart === 'toggle' ? custom : undefined}
        {...toggle}
      >
        &gt;
      </Tree.ItemToggle>
      <Tree.ItemText data-testid={`text-${entry.value}`} bind:ref={refs.text} {...text}>{entry.value}</Tree.ItemText>
      <Tree.ItemIndicator
        data-testid={`indicator-${entry.value}`}
        bind:ref={refs.indicator}
        render={renderPart === 'indicator' ? custom : undefined}
        {...indicator}
      >
        ok
      </Tree.ItemIndicator>
    </Tree.ItemContent>
    {#if entry.children}
      <Tree.Group
        data-testid={`group-${entry.value}`}
        bind:ref={refs.group}
        render={renderPart === 'group' ? custom : undefined}
        {...group}
      >
        {#each entry.children as child (child.value)}
          {@render node(child)}
        {/each}
      </Tree.Group>
    {/if}
  </Tree.Item>
{/snippet}

{#snippet body()}
  {#each data as entry (entry.value)}
    {@render node(entry)}
  {/each}
  {#if showEmpty}
    <Tree.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>Nothing here</Tree.Empty>
  {/if}
{/snippet}

{#if variant === 'plain'}
  <Tree.Root
    aria-label="Files"
    data-testid="root"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {@render body()}
  </Tree.Root>
{:else if variant === 'unnamed'}
  <Tree.Root data-testid="root" {...root}>{@render body()}</Tree.Root>
{:else if variant === 'field'}
  <Field.Root name="file" {...field}>
    <Field.Label data-testid="label">Files</Field.Label>
    <Tree.Root data-testid="root" {...root}>{@render body()}</Tree.Root>
    <Field.Description data-testid="description">Pick files</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="file">
      <Tree.Root aria-label="Files" data-testid="root" {...root}>{@render body()}</Tree.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <Tree.Item value="x" data-testid="orphan" />
{:else if variant === 'text-outside'}
  <Tree.Root aria-label="Files" data-testid="root">
    <Tree.ItemText data-testid="outside">Text</Tree.ItemText>
  </Tree.Root>
{:else if variant === 'group-outside'}
  <Tree.Root aria-label="Files" data-testid="root">
    <Tree.Group data-testid="group-outside">x</Tree.Group>
  </Tree.Root>
{/if}
