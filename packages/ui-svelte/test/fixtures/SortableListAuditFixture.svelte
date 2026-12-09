<script lang="ts">
  import { untrack } from 'svelte'
  import { SortableList } from '../../src/sortable-list'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  const FRUITS = ['Apples', 'Bananas', 'Cherries']

  let {
    variant = 'plain',
    root = {},
    list = {},
    item = {},
    handle = {},
    move = {},
    field = {},
    withHandle = true,
    withMove = true,
    renderPart = '',
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const rootProps = $derived(root.value !== undefined ? root : { defaultValue: FRUITS, ...root })
  const names = ['root', 'list', 'item', 'handle', 'move']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.dragging ?? state.sorting ?? state.to ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet body()}
  <SortableList.List
    data-testid="list"
    bind:ref={refs.list}
    render={renderPart === 'list' ? custom : undefined}
    {...list}
  >
    {#snippet children(entry: string)}
      <SortableList.Item
        value={entry}
        data-testid={`item-${entry}`}
        bind:ref={refs.item}
        render={renderPart === 'item' ? custom : undefined}
        {...item}
      >
        {#if withHandle}
          <SortableList.Handle
            data-testid={`handle-${entry}`}
            bind:ref={refs.handle}
            render={renderPart === 'handle' ? custom : undefined}
            {...handle}
          />
        {/if}
        <span data-testid={`text-${entry}`}>{entry}</span>
        {#if withMove}
          <SortableList.MoveButton
            to="previous"
            data-testid={`previous-${entry}`}
            bind:ref={refs.move}
            render={renderPart === 'move' ? custom : undefined}
            {...move}
          />
          <SortableList.MoveButton
            to="next"
            data-testid={`next-${entry}`}
            render={renderPart === 'move' ? custom : undefined}
            {...move}
          />
        {/if}
      </SortableList.Item>
    {/snippet}
  </SortableList.List>
{/snippet}

{#if variant === 'plain'}
  <SortableList.Root
    data-testid="root"
    name="fruit"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...rootProps}
  >
    {@render body()}
  </SortableList.Root>
{:else if variant === 'field'}
  <Field.Root name="fruit" {...field}>
    <Field.Label data-testid="label">Fruit</Field.Label>
    <SortableList.Root data-testid="root" {...rootProps}>
      {@render body()}
    </SortableList.Root>
    <Field.Description data-testid="description">Order them</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="fruit">
      <SortableList.Root data-testid="root" {...rootProps}>
        {@render body()}
      </SortableList.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <SortableList.List data-testid="list">{#snippet children()}{/snippet}</SortableList.List>
{:else if variant === 'outside-item'}
  <SortableList.Root data-testid="root" {...rootProps}>
    <SortableList.Handle data-testid="handle-outside" />
  </SortableList.Root>
{/if}
