<script lang="ts">
  import { Autocomplete } from '../../src/autocomplete'
  import { Field } from '../../src/field'

  let {
    variant = 'list',
    root = {},
    refs = $bindable({}),
    items = ['apple', 'apricot', 'banana'],
  }: Record<string, any> = $props()
</script>

{#if variant === 'list'}
  <Autocomplete.Root {items} {...root}>
    <Autocomplete.InputGroup data-testid="group-input" bind:ref={refs['group-input']}>
      <Autocomplete.Input data-testid="input" bind:ref={refs.input} />
      <Autocomplete.Clear data-testid="clear" keepMounted bind:ref={refs.clear} />
      <Autocomplete.Trigger data-testid="trigger" bind:ref={refs.trigger}>
        <Autocomplete.Icon data-testid="icon" bind:ref={refs.icon} />
      </Autocomplete.Trigger>
    </Autocomplete.InputGroup>
    <span data-testid="value"><Autocomplete.Value /></span>
    <Autocomplete.Portal data-testid="portal" bind:ref={refs.portal}>
      <Autocomplete.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      <Autocomplete.Positioner data-testid="positioner" bind:ref={refs.positioner}>
        <Autocomplete.Popup data-testid="popup" bind:ref={refs.popup}>
          <Autocomplete.Status data-testid="status" bind:ref={refs.status}>Status</Autocomplete.Status>
          <Autocomplete.Empty data-testid="empty" bind:ref={refs.empty}>Nothing</Autocomplete.Empty>
          <Autocomplete.List data-testid="list" bind:ref={refs.list}>
            <Autocomplete.Collection>
              {#snippet children(item: string)}
                <Autocomplete.Item value={item} data-testid={`item-${item}`}>{item}</Autocomplete.Item>
              {/snippet}
            </Autocomplete.Collection>
            <Autocomplete.Separator data-testid="separator" bind:ref={refs.separator} />
          </Autocomplete.List>
          <Autocomplete.Arrow data-testid="arrow" bind:ref={refs.arrow} />
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
{:else if variant === 'groups'}
  <Autocomplete.Root
    items={[
      { value: 'F', items: ['apple', 'apricot'] },
      { value: 'V', items: ['carrot'] },
    ]}
    {...root}
  >
    <Autocomplete.Input data-testid="input" />
    <Autocomplete.Portal>
      <Autocomplete.Positioner>
        <Autocomplete.Popup>
          <Autocomplete.List>
            <Autocomplete.Collection>
              {#snippet children(group: { value: string; items: string[] })}
                <Autocomplete.Group items={group.items} data-testid={`group-${group.value}`}>
                  <Autocomplete.GroupLabel data-testid={`label-${group.value}`}>
                    {group.value}
                  </Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {#snippet children(item: string)}
                      <Autocomplete.Item value={item} data-testid={`item-${item}`}>
                        {item}
                      </Autocomplete.Item>
                    {/snippet}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              {/snippet}
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
{:else if variant === 'field'}
  <Field.Root name="query">
    <Field.Label data-testid="field-label">Query</Field.Label>
    <Autocomplete.Root {items} {...root}>
      <Autocomplete.Input data-testid="input" />
    </Autocomplete.Root>
  </Field.Root>
{:else if variant === 'item-outside'}
  <Autocomplete.Item value="a">a</Autocomplete.Item>
{:else if variant === 'input-outside'}
  <Autocomplete.Input />
{/if}
