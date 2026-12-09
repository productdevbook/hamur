<script lang="ts">
  import { Field } from '../../src/field'
  import { Select } from '../../src/select'
  import SelectStoreProbe from './SelectStoreProbe.svelte'

  let {
    variant = 'list',
    root = {},
    trigger = {},
    value = {},
    refs = $bindable({}),
    letters = ['a', 'b', 'c'],
    onStore = undefined,
  }: Record<string, any> = $props()
</script>

{#snippet list()}
  <Select.Root {...root}>
    <Select.Label data-testid="label" bind:ref={refs.label}>Letter</Select.Label>
    <Select.Trigger data-testid="trigger" bind:ref={refs.trigger} {...trigger}>
      <Select.Value data-testid="value" bind:ref={refs.value} {...value} />
      <Select.Icon data-testid="icon" bind:ref={refs.icon}>v</Select.Icon>
    </Select.Trigger>
    <Select.Portal data-testid="portal" bind:ref={refs.portal}>
      <Select.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      <Select.Positioner data-testid="positioner" bind:ref={refs.positioner}>
        <Select.Popup data-testid="popup" bind:ref={refs.popup}>
          <Select.ScrollUpArrow data-testid="up" keepMounted bind:ref={refs.up} />
          <Select.List data-testid="list" bind:ref={refs.list}>
            {#each letters as letter (letter)}
              <Select.Item
                value={letter}
                data-testid={`item-${letter}`}
                bind:ref={refs[`item-${letter}`]}
              >
                <Select.ItemText data-testid={`text-${letter}`} bind:ref={refs[`text-${letter}`]}
                  >{letter}</Select.ItemText
                >
                <Select.ItemIndicator
                  data-testid={`indicator-${letter}`}
                  bind:ref={refs[`indicator-${letter}`]}
                />
              </Select.Item>
            {/each}
            <Select.Separator data-testid="separator" bind:ref={refs.separator} />
            <Select.Group data-testid="group" bind:ref={refs.group}>
              <Select.GroupLabel data-testid="group-label" bind:ref={refs['group-label']}
                >More</Select.GroupLabel
              >
              <Select.Item value="z" data-testid="item-z">z</Select.Item>
            </Select.Group>
          </Select.List>
          <Select.ScrollDownArrow data-testid="down" keepMounted bind:ref={refs.down} />
          <Select.Arrow data-testid="arrow" bind:ref={refs.arrow} />
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
{/snippet}

{#if variant === 'list'}
  {@render list()}
{:else if variant === 'field'}
  <Field.Root name="letter">
    <Field.Label data-testid="field-label">Letter</Field.Label>
    <Select.Root {...root}>
      <Select.Trigger data-testid="trigger"><Select.Value data-testid="value" /></Select.Trigger>
    </Select.Root>
  </Field.Root>
{:else if variant === 'placeholder'}
  <Select.Root {...root}>
    <Select.Trigger data-testid="trigger">
      <Select.Value data-testid="value">
        {#snippet placeholder()}Pick one{/snippet}
      </Select.Value>
    </Select.Trigger>
  </Select.Root>
{:else if variant === 'format'}
  <Select.Root {...root}>
    <Select.Trigger data-testid="trigger">
      <Select.Value data-testid="value">
        {#snippet children(selected: any)}<b>{String(selected)}!</b>{/snippet}
      </Select.Value>
    </Select.Trigger>
  </Select.Root>
{:else if variant === 'render'}
  <Select.Root defaultValue="a" defaultOpen>
    <Select.Trigger
      data-testid="trigger"
      class={(state: any) => (state.open ? 'open' : 'shut')}
      style={(state: any) => ({ opacity: state.open ? '1' : '0.5' })}
    >
      <Select.Value data-testid="value" />
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner>
        <Select.Popup>
          <Select.Item value="a" data-testid="item-a" class={(state: any) => (state.selected ? 'on' : 'off')}>
            a
          </Select.Item>
          <Select.Item value="b" data-testid="item-b">
            {#snippet render(props: any, state: any)}
              <li {...props} data-seen={String(state.selected)}>b</li>
            {/snippet}
          </Select.Item>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
{:else if variant === 'store'}
  <Select.Root {...root}>
    <SelectStoreProbe {onStore} />
    <Select.Trigger data-testid="trigger"><Select.Value /></Select.Trigger>
  </Select.Root>
{:else if variant === 'item-outside'}
  <Select.Item value="a">a</Select.Item>
{:else if variant === 'trigger-outside'}
  <Select.Trigger>x</Select.Trigger>
{:else if variant === 'indicator-outside'}
  <Select.Root><Select.ItemIndicator /></Select.Root>
{:else if variant === 'text-outside'}
  <Select.Root><Select.ItemText>x</Select.ItemText></Select.Root>
{:else if variant === 'group-label-outside'}
  <Select.Root><Select.GroupLabel>x</Select.GroupLabel></Select.Root>
{:else if variant === 'positioner-outside'}
  <Select.Root><Select.Popup>x</Select.Popup></Select.Root>
{/if}
