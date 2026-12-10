<script lang="ts">
  import { Spotlight } from '../../src/spotlight'

  interface Command {
    id: string
    label: string
  }

  let {
    root = {},
    trigger = {},
    popup = {},
    status = {},
    item = {},
    keepOpen = [],
    title = true,
    close = true,
    label = true,
    viewport = false,
    customItem = false,
    onRun,
    handle,
    refs = $bindable({}),
  }: Record<string, any> = $props()

  const commands = [
    {
      value: 'Navigation',
      items: [
        { id: 'go-dashboard', label: 'Go to Dashboard' },
        { id: 'go-projects', label: 'Go to Projects' },
        { id: 'go-settings', label: 'Go to Settings' },
      ],
    },
    {
      value: 'Actions',
      items: [
        { id: 'create-project', label: 'Create project' },
        { id: 'invite', label: 'Invite teammate' },
        { id: 'toggle-theme', label: 'Toggle theme' },
        { id: 'copy-link', label: 'Copy link' },
      ],
    },
  ]
</script>

{#snippet custom({ children, ...props }: any, state: any)}
  <li {...props} data-custom data-highlighted-state={state.highlighted ? 'yes' : 'no'}>
    {@render children?.()}
  </li>
{/snippet}

{#snippet palette()}
  <Spotlight.Popup data-testid="popup" bind:ref={refs.popup} {...popup}>
    {#if title}
      <Spotlight.Title data-testid="title" bind:ref={refs.title}>Command palette</Spotlight.Title>
    {/if}
    <Spotlight.Description data-testid="description" bind:ref={refs.description}>
      Type to filter.
    </Spotlight.Description>
    {#if label}
      <label>
        Search commands
        <Spotlight.Input data-testid="input" bind:ref={refs.input} />
      </label>
    {:else}
      <Spotlight.Input data-testid="input" bind:ref={refs.input} />
    {/if}
    <Spotlight.Empty data-testid="empty" bind:ref={refs.empty}>No commands match.</Spotlight.Empty>
    <Spotlight.Status data-testid="status" bind:ref={refs.status} {...status}>Results</Spotlight.Status>
    <Spotlight.List data-testid="list" bind:ref={refs.list}>
      <Spotlight.Collection>
        {#snippet children(group: { value: string; items: Command[] })}
          <Spotlight.Group items={group.items} data-testid={`group-${group.value}`} bind:ref={refs[`group-${group.value}`]}>
            <Spotlight.GroupLabel data-testid={`label-${group.value}`} bind:ref={refs[`label-${group.value}`]}>
              {group.value}
            </Spotlight.GroupLabel>
            <Spotlight.Collection>
              {#snippet children(command: Command)}
                <Spotlight.Item
                  value={command}
                  closeOnClick={!keepOpen.includes(command.id)}
                  onclick={() => onRun?.(command.id)}
                  data-testid={`item-${command.id}`}
                  render={customItem ? custom : undefined}
                  bind:ref={refs[command.id]}
                  {...item}
                >
                  {command.label}
                </Spotlight.Item>
              {/snippet}
            </Spotlight.Collection>
          </Spotlight.Group>
        {/snippet}
      </Spotlight.Collection>
      <Spotlight.Separator data-testid="separator" bind:ref={refs.separator} />
    </Spotlight.List>
    {#if close}
      <Spotlight.Close data-testid="close" bind:ref={refs.close}>Close</Spotlight.Close>
    {/if}
  </Spotlight.Popup>
{/snippet}

<button data-testid="before">Before</button>
<Spotlight.Root items={commands} {handle} {...root}>
  {#snippet children({ payload }: any)}
    <Spotlight.Trigger data-testid="trigger" bind:ref={refs.trigger} {handle} {...trigger}>
      Open command palette
    </Spotlight.Trigger>
    <span data-testid="payload">{payload ?? ''}</span>
    <Spotlight.Portal data-testid="portal" bind:ref={refs.portal}>
      <Spotlight.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      {#if viewport}
        <Spotlight.Viewport data-testid="viewport" bind:ref={refs.viewport}>
          {@render palette()}
        </Spotlight.Viewport>
      {:else}
        {@render palette()}
      {/if}
    </Spotlight.Portal>
  {/snippet}
</Spotlight.Root>
