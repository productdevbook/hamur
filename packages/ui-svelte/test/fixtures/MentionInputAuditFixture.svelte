<script lang="ts">
  import { Field } from '../../src/field'
  import { MentionInput } from '../../src/mention-input'

  const PEOPLE = ['Alice', 'Alan', 'Bob', 'Carol']

  let {
    root = {},
    input = {},
    popup = {},
    positioner = {},
    item = {},
    empty = {},
    refs = $bindable({}),
    withField = false,
    grouped = false,
    renderInput = false,
    renderItem = false,
    items = PEOPLE,
  }: Record<string, any> = $props()
</script>

{#snippet inputRendered(props: Record<string, any>, state: any)}
  <input data-rendered-open={String(state.open)} {...props} />
{/snippet}

{#snippet itemRendered(props: Record<string, any>, state: any)}
  <li data-rendered-trigger={String(state.trigger)} {...props}>{@render props.children?.()}</li>
{/snippet}

{#snippet field()}
  {#if renderInput}
    <MentionInput.Input data-testid="input" aria-label={withField ? undefined : 'Message'} bind:ref={refs.input} render={inputRendered} {...input} />
  {:else}
    <MentionInput.Input data-testid="input" aria-label={withField ? undefined : 'Message'} bind:ref={refs.input} {...input} />
  {/if}
{/snippet}

{#snippet people(person: string)}
  {#if renderItem}
    <MentionInput.Item value={person} data-testid={`item-${person}`} bind:ref={refs.item} render={itemRendered} {...item}>{person}</MentionInput.Item>
  {:else}
    <MentionInput.Item value={person} data-testid={`item-${person}`} bind:ref={refs.item} {...item}>{person}</MentionInput.Item>
  {/if}
{/snippet}

{#snippet body()}
  <MentionInput.Root {items} {...root}>
    {@render field()}
    <MentionInput.Portal data-testid="portal" bind:ref={refs.portal}>
      <MentionInput.Positioner data-testid="positioner" bind:ref={refs.positioner} {...positioner}>
        <MentionInput.Popup data-testid="popup" bind:ref={refs.popup} {...popup}>
          <MentionInput.Empty data-testid="empty" bind:ref={refs.empty} {...empty}>No match</MentionInput.Empty>
          <MentionInput.List data-testid="list" bind:ref={refs.list}>
            {#if grouped}
              <MentionInput.Collection>
                {#snippet children(group: { value: string; items: string[] })}
                  <MentionInput.Group items={group.items} data-testid="group" bind:ref={refs.group}>
                    <MentionInput.GroupLabel data-testid="group-label" bind:ref={refs.groupLabel}>{group.value}</MentionInput.GroupLabel>
                    <MentionInput.Collection>
                      {#snippet children(person: string)}{@render people(person)}{/snippet}
                    </MentionInput.Collection>
                  </MentionInput.Group>
                {/snippet}
              </MentionInput.Collection>
              <MentionInput.Separator data-testid="separator" bind:ref={refs.separator} />
            {:else}
              <MentionInput.Collection>
                {#snippet children(person: string)}{@render people(person)}{/snippet}
              </MentionInput.Collection>
              <MentionInput.Separator data-testid="separator" bind:ref={refs.separator} />
            {/if}
          </MentionInput.List>
          <MentionInput.Arrow data-testid="arrow" bind:ref={refs.arrow} />
        </MentionInput.Popup>
      </MentionInput.Positioner>
    </MentionInput.Portal>
  </MentionInput.Root>
{/snippet}

{#if withField}
  <Field.Root name="message" data-testid="field">
    <Field.Label data-testid="label">Message</Field.Label>
    {@render body()}
    <Field.Description data-testid="description">Mention people</Field.Description>
  </Field.Root>
{:else}
  {@render body()}
{/if}
