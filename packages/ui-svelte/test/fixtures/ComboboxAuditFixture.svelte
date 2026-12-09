<script lang="ts">
  import { Combobox } from '../../src/combobox'
  import { Field } from '../../src/field'
  import ComboboxStoreProbe from './ComboboxStoreProbe.svelte'

  let {
    variant = 'list',
    root = {},
    input = {},
    value = {},
    refs = $bindable({}),
    letters = ['a', 'b', 'c'],
    onStore = undefined,
  }: Record<string, any> = $props()
</script>

{#snippet list()}
  <Combobox.Root items={letters} {...root}>
    <Combobox.InputGroup data-testid="group-input" bind:ref={refs['group-input']}>
      <Combobox.Input data-testid="input" bind:ref={refs.input} {...input} />
      <Combobox.Clear data-testid="clear" keepMounted bind:ref={refs.clear} />
      <Combobox.Trigger data-testid="trigger" bind:ref={refs.trigger}>
        <Combobox.Icon data-testid="icon" bind:ref={refs.icon} />
      </Combobox.Trigger>
    </Combobox.InputGroup>
    <span data-testid="value"><Combobox.Value {...value} /></span>
    <Combobox.Portal data-testid="portal" bind:ref={refs.portal}>
      <Combobox.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      <Combobox.Positioner data-testid="positioner" bind:ref={refs.positioner}>
        <Combobox.Popup data-testid="popup" bind:ref={refs.popup}>
          <Combobox.Status data-testid="status" bind:ref={refs.status}>Status</Combobox.Status>
          <Combobox.Empty data-testid="empty" bind:ref={refs.empty}>Nothing</Combobox.Empty>
          <Combobox.List data-testid="list" bind:ref={refs.list}>
            <Combobox.Collection>
              {#snippet children(letter: string)}
                <Combobox.Item
                  value={letter}
                  data-testid={`item-${letter}`}
                  bind:ref={refs[`item-${letter}`]}
                >
                  {letter}
                  <Combobox.ItemIndicator
                    data-testid={`indicator-${letter}`}
                    bind:ref={refs[`indicator-${letter}`]}
                  />
                </Combobox.Item>
              {/snippet}
            </Combobox.Collection>
            <Combobox.Separator data-testid="separator" bind:ref={refs.separator} />
          </Combobox.List>
          <Combobox.Arrow data-testid="arrow" bind:ref={refs.arrow} />
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{/snippet}

{#if variant === 'list'}
  {@render list()}
{:else if variant === 'field'}
  <Field.Root name="letter">
    <Field.Label data-testid="field-label">Letter</Field.Label>
    <Combobox.Root items={letters} {...root}>
      <Combobox.Input data-testid="input" />
    </Combobox.Root>
  </Field.Root>
{:else if variant === 'placeholder'}
  <Combobox.Root items={letters} {...root}>
    <Combobox.Trigger data-testid="trigger">
      <Combobox.Value>
        {#snippet placeholder()}Pick one{/snippet}
      </Combobox.Value>
    </Combobox.Trigger>
  </Combobox.Root>
{:else if variant === 'string-placeholder'}
  <Combobox.Root items={letters} {...root}>
    <Combobox.Trigger data-testid="trigger"><Combobox.Value placeholder="Choose" /></Combobox.Trigger>
  </Combobox.Root>
{:else if variant === 'format'}
  <Combobox.Root items={letters} {...root}>
    <Combobox.Input data-testid="input" />
    <span data-testid="value">
      <Combobox.Value>
        {#snippet children(selected: any)}<b>{String(selected)}!</b>{/snippet}
      </Combobox.Value>
    </span>
  </Combobox.Root>
{:else if variant === 'render'}
  <Combobox.Root items={['a', 'b']} defaultValue="a" defaultOpen>
    <Combobox.Input
      data-testid="input"
      class={(state: any) => (state.open ? 'open' : 'shut')}
      style={(state: any) => ({ opacity: state.open ? '1' : '0.5' })}
    />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List>
            <Combobox.Collection>
              {#snippet children(letter: string)}
                {#if letter === 'a'}
                  <Combobox.Item
                    value="a"
                    data-testid="item-a"
                    class={(state: any) => (state.selected ? 'on' : 'off')}
                  >
                    a
                  </Combobox.Item>
                {:else}
                  <Combobox.Item value="b" data-testid="item-b">
                    {#snippet render(props: any, state: any)}
                      <li {...props} data-seen={String(state.selected)}>b</li>
                    {/snippet}
                  </Combobox.Item>
                {/if}
              {/snippet}
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'popup-input'}
  <Combobox.Root items={letters} {...root}>
    <Combobox.Label data-testid="label">Letter</Combobox.Label>
    <Combobox.Trigger data-testid="trigger"><Combobox.Value /></Combobox.Trigger>
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup data-testid="popup">
          <Combobox.Input data-testid="input" />
          <Combobox.List>
            <Combobox.Collection>
              {#snippet children(letter: string)}
                <Combobox.Item value={letter} data-testid={`item-${letter}`}>{letter}</Combobox.Item>
              {/snippet}
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'groups'}
  <Combobox.Root
    items={[
      { value: 'F', items: ['a', 'b'] },
      { value: 'V', items: ['c'] },
    ]}
    {...root}
  >
    <Combobox.Input data-testid="input" />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List data-testid="list">
            <Combobox.Collection>
              {#snippet children(group: { value: string; items: string[] })}
                <Combobox.Group items={group.items} data-testid={`group-${group.value}`}>
                  <Combobox.GroupLabel data-testid={`label-${group.value}`}>
                    {group.value}
                  </Combobox.GroupLabel>
                  <Combobox.Collection>
                    {#snippet children(letter: string)}
                      <Combobox.Item value={letter} data-testid={`item-${letter}`}>
                        {letter}
                      </Combobox.Item>
                    {/snippet}
                  </Combobox.Collection>
                </Combobox.Group>
              {/snippet}
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'chips'}
  <Combobox.Root items={letters} multiple {...root}>
    <Combobox.Chips data-testid="chips" bind:ref={refs.chips}>
      <Combobox.Value>
        {#snippet children(selected: string[])}
          {#each selected as letter (letter)}
            <Combobox.Chip data-testid={`chip-${letter}`} bind:ref={refs[`chip-${letter}`]}>
              {letter}
              <Combobox.ChipRemove
                data-testid={`remove-${letter}`}
                aria-label={`Remove ${letter}`}
                bind:ref={refs[`remove-${letter}`]}
              />
            </Combobox.Chip>
          {/each}
        {/snippet}
      </Combobox.Value>
      <Combobox.Input data-testid="input" />
    </Combobox.Chips>
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List>
            <Combobox.Collection>
              {#snippet children(letter: string)}
                <Combobox.Item value={letter} data-testid={`item-${letter}`}>{letter}</Combobox.Item>
              {/snippet}
            </Combobox.Collection>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'plain'}
  <Combobox.Root {...root}>
    <Combobox.Input data-testid="input" />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List data-testid="list">
            {#each letters as letter (letter)}
              <Combobox.Item value={letter} data-testid={`item-${letter}`}>{letter}</Combobox.Item>
            {/each}
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'row'}
  <Combobox.Root items={letters} grid {...root}>
    <Combobox.Input data-testid="input" />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.List data-testid="list">
            <Combobox.Row data-testid="row">
              <Combobox.Item value="a" data-testid="item-a">a</Combobox.Item>
              <Combobox.Item value="b" data-testid="item-b">b</Combobox.Item>
            </Combobox.Row>
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
{:else if variant === 'store'}
  <Combobox.Root items={letters} {...root}>
    <ComboboxStoreProbe {onStore} />
    <Combobox.Input data-testid="input" />
  </Combobox.Root>
{:else if variant === 'item-outside'}
  <Combobox.Item value="a">a</Combobox.Item>
{:else if variant === 'input-outside'}
  <Combobox.Input />
{:else if variant === 'trigger-outside'}
  <Combobox.Trigger>x</Combobox.Trigger>
{:else if variant === 'popup-outside'}
  <Combobox.Root><Combobox.Popup>x</Combobox.Popup></Combobox.Root>
{:else if variant === 'positioner-outside'}
  <Combobox.Root><Combobox.Positioner>x</Combobox.Positioner></Combobox.Root>
{/if}
