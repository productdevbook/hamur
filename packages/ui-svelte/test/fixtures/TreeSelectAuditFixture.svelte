<script lang="ts">
  import { untrack } from 'svelte'
  import { TreeSelect } from '../../src/tree-select'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  const LABELS: Record<string, string> = {
    docs: 'Docs',
    readme: 'Readme.md',
    guide: 'Guide.md',
    license: 'License',
  }
  const CHILDREN: Record<string, string[]> = { docs: ['readme', 'guide'] }

  let {
    variant = 'plain',
    root = {},
    trigger = {},
    valuePart = {},
    icon = {},
    clear = {},
    positioner = {},
    popup = {},
    input = {},
    tree = {},
    item = {},
    group = {},
    empty = {},
    status = {},
    showInput = false,
    showClear = false,
    showEmpty = true,
    renderPart = '',
    placeholder = 'Pick a file',
    valueSnippet = false,
    field = {},
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'trigger',
    'value',
    'icon',
    'clear',
    'positioner',
    'popup',
    'input',
    'tree',
    'item',
    'content',
    'text',
    'toggle',
    'indicator',
    'group',
    'empty',
    'status',
  ]
  let refs = $state<Record<string, any>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
  const base = {
    name: 'file',
    items: ['docs', 'license'],
    getItemChildren: (value: string) => CHILDREN[value],
    itemToStringLabel: (value: string) => LABELS[value],
  }
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.placeholder ?? state.open ?? state.disabled ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet shown(value: any)}<b data-shown="">{JSON.stringify(value)}</b>{/snippet}

{#snippet node(value: string)}
  <TreeSelect.Item
    {value}
    data-testid={`item-${value}`}
    bind:ref={refs.item}
    {...item}
  >
    <TreeSelect.ItemContent data-testid={`content-${value}`} bind:ref={refs.content}>
      <TreeSelect.ItemToggle data-testid={`toggle-${value}`} bind:ref={refs.toggle}>
        &gt;
      </TreeSelect.ItemToggle>
      <TreeSelect.ItemText data-testid={`text-${value}`} bind:ref={refs.text}>
        {LABELS[value]}
      </TreeSelect.ItemText>
      <TreeSelect.ItemIndicator data-testid={`indicator-${value}`} bind:ref={refs.indicator}>
        ok
      </TreeSelect.ItemIndicator>
    </TreeSelect.ItemContent>
    {#if CHILDREN[value]}
      <TreeSelect.Group data-testid={`group-${value}`} bind:ref={refs.group} {...group}>
        {#each CHILDREN[value] as child (child)}
          {@render node(child)}
        {/each}
      </TreeSelect.Group>
    {/if}
  </TreeSelect.Item>
{/snippet}

{#snippet body()}
  <TreeSelect.Trigger
    aria-label="File"
    data-testid="trigger"
    bind:ref={refs.trigger}
    render={renderPart === 'trigger' ? custom : undefined}
    {...trigger}
  >
    <TreeSelect.Value
      data-testid="value"
      {placeholder}
      bind:ref={refs.value}
      render={renderPart === 'value' ? custom : undefined}
      children={valueSnippet ? shown : undefined}
      {...valuePart}
    />
    <TreeSelect.Icon
      data-testid="icon"
      bind:ref={refs.icon}
      render={renderPart === 'icon' ? custom : undefined}
      {...icon}
    />
  </TreeSelect.Trigger>
  {#if showClear}
    <TreeSelect.Clear
      data-testid="clear"
      bind:ref={refs.clear}
      render={renderPart === 'clear' ? custom : undefined}
      {...clear}
    />
  {/if}
  <TreeSelect.Portal>
    <TreeSelect.Positioner data-testid="positioner" bind:ref={refs.positioner} {...positioner}>
      <TreeSelect.Popup
        data-testid="popup"
        bind:ref={refs.popup}
        render={renderPart === 'popup' ? custom : undefined}
        {...popup}
      >
        {#if showInput}
          <TreeSelect.Input
            aria-label="Filter"
            data-testid="input"
            bind:ref={refs.input}
            render={renderPart === 'input' ? custom : undefined}
            {...input}
          />
        {/if}
        <TreeSelect.Tree
          aria-label="Files"
          data-testid="tree"
          bind:ref={refs.tree}
          render={renderPart === 'tree' ? custom : undefined}
          {...tree}
        >
          {@render node('docs')}
          {@render node('license')}
        </TreeSelect.Tree>
        {#if showEmpty}
          <TreeSelect.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>
            No files
          </TreeSelect.Empty>
        {/if}
        <TreeSelect.Status data-testid="status" bind:ref={refs.status} {...status} />
      </TreeSelect.Popup>
    </TreeSelect.Positioner>
  </TreeSelect.Portal>
{/snippet}

{#if variant === 'plain'}
  <TreeSelect.Root {...base} defaultExpanded={['docs']} {...root}>{@render body()}</TreeSelect.Root>
{:else if variant === 'unnamed'}
  <TreeSelect.Root {...base} {...root}>
    <TreeSelect.Trigger aria-label="File" data-testid="trigger" />
    <TreeSelect.Portal>
      <TreeSelect.Positioner>
        <TreeSelect.Popup>
          <TreeSelect.Tree data-testid="tree">
            <TreeSelect.Item value="license" data-testid="item-license" />
          </TreeSelect.Tree>
        </TreeSelect.Popup>
      </TreeSelect.Positioner>
    </TreeSelect.Portal>
  </TreeSelect.Root>
{:else if variant === 'field'}
  <Field.Root name="file" {...field}>
    <Field.Label data-testid="label">Files</Field.Label>
    <TreeSelect.Root {...base} name={undefined} defaultExpanded={['docs']} {...root}>
      <TreeSelect.Trigger data-testid="trigger">
        <TreeSelect.Value data-testid="value" placeholder="Pick a file" />
      </TreeSelect.Trigger>
      <TreeSelect.Portal>
        <TreeSelect.Positioner>
          <TreeSelect.Popup>
            <TreeSelect.Tree data-testid="tree">
              {@render node('docs')}
              {@render node('license')}
            </TreeSelect.Tree>
          </TreeSelect.Popup>
        </TreeSelect.Positioner>
      </TreeSelect.Portal>
    </TreeSelect.Root>
    <Field.Description data-testid="description">Pick a file</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="file">
      <TreeSelect.Root {...base} name={undefined} defaultExpanded={['docs']} {...root}>
        {@render body()}
      </TreeSelect.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <TreeSelect.Trigger data-testid="orphan" />
{:else if variant === 'tree-outside'}
  <TreeSelect.Value data-testid="orphan" />
{/if}
