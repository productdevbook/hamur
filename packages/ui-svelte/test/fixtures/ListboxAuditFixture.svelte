<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { Listbox } from '../../src/listbox'

  let {
    variant = 'list',
    root = {},
    item = {},
    refs = $bindable({}),
    items = ['a', 'b', 'c'],
    value = $bindable(undefined),
  }: Record<string, any> = $props()
</script>

{#snippet list()}
  <Listbox.Root aria-label="Letters" data-testid="root" bind:ref={refs.root} {...root}>
    {#each items as letter (letter)}
      <Listbox.Item
        value={letter}
        data-testid={`item-${letter}`}
        bind:ref={refs[`item-${letter}`]}
        {...item}
      >
        <Listbox.ItemText data-testid={`text-${letter}`} bind:ref={refs[`text-${letter}`]}
          >{letter}</Listbox.ItemText
        >
        <Listbox.ItemIndicator
          data-testid={`indicator-${letter}`}
          bind:ref={refs[`indicator-${letter}`]}
        />
      </Listbox.Item>
    {/each}
    <Listbox.Separator data-testid="separator" bind:ref={refs.separator} />
    <Listbox.Group data-testid="group" bind:ref={refs.group}>
      <Listbox.GroupLabel data-testid="group-label" bind:ref={refs['group-label']}
        >More</Listbox.GroupLabel
      >
      <Listbox.Item value="z" data-testid="item-z">z</Listbox.Item>
    </Listbox.Group>
    <Listbox.Empty data-testid="empty" bind:ref={refs.empty}>Nothing</Listbox.Empty>
  </Listbox.Root>
{/snippet}

{#if variant === 'list'}
  {@render list()}
{:else if variant === 'bound'}
  <Listbox.Root aria-label="Letters" data-testid="root" bind:value>
    <Listbox.Item value="a" data-testid="item-a">a</Listbox.Item>
    <Listbox.Item value="b" data-testid="item-b">b</Listbox.Item>
  </Listbox.Root>
  <span data-testid="bound">{String(value)}</span>
{:else if variant === 'render'}
  <Listbox.Root aria-label="Letters" data-testid="root" defaultValue="a">
    <Listbox.Item
      value="a"
      data-testid="item-a"
      class={(state: any) => (state.selected ? 'on' : 'off')}
      style={(state: any) => ({ opacity: state.selected ? '1' : '0.5' })}
    >
      a
    </Listbox.Item>
    <Listbox.Item value="b" data-testid="item-b">
      {#snippet render(props: any, state: any)}
        <li {...props} data-seen={String(state.selected)}>b</li>
      {/snippet}
    </Listbox.Item>
  </Listbox.Root>
{:else if variant === 'field'}
  <Field.Root name="letter">
    <Field.Label data-testid="label">Letter</Field.Label>
    <Listbox.Root data-testid="root" defaultValue="b">
      <Listbox.Item value="a" data-testid="item-a">a</Listbox.Item>
      <Listbox.Item value="b" data-testid="item-b">b</Listbox.Item>
    </Listbox.Root>
  </Field.Root>
{:else if variant === 'form'}
  <Form data-testid="form">
    <Listbox.Root
      aria-label="Letters"
      data-testid="root"
      name="letters"
      multiple
      defaultValue={['a', 'c']}
    >
      <Listbox.Item value="a" data-testid="item-a">a</Listbox.Item>
      <Listbox.Item value="b" data-testid="item-b">b</Listbox.Item>
      <Listbox.Item value="c" data-testid="item-c">c</Listbox.Item>
    </Listbox.Root>
  </Form>
{:else if variant === 'virtual'}
  <Listbox.Root aria-label="Letters" data-testid="root" items={['a', 'b', 'c', 'd']} virtualized>
    <Listbox.Item value="c" index={2} data-testid="item-c">c</Listbox.Item>
    <Listbox.Item value="d" index={3} data-testid="item-d">d</Listbox.Item>
  </Listbox.Root>
{:else if variant === 'empty'}
  <Listbox.Root aria-label="Letters" data-testid="root">
    <Listbox.Empty data-testid="empty">Nothing</Listbox.Empty>
  </Listbox.Root>
{:else if variant === 'item-outside'}
  <Listbox.Item value="a">a</Listbox.Item>
{:else if variant === 'indicator-outside'}
  <Listbox.Root aria-label="Letters"><Listbox.ItemIndicator /></Listbox.Root>
{:else if variant === 'group-label-outside'}
  <Listbox.Root aria-label="Letters"><Listbox.GroupLabel>Label</Listbox.GroupLabel></Listbox.Root>
{/if}
