<script lang="ts">
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandShortcut,
  } from '../../../svelte/command'

  type Group = { value: string; items: string[] }

  let { class: className, groups }: { class?: string; groups: Group[] } = $props()
</script>

<Command items={groups} class={className}>
  <CommandInput placeholder="Type a command or search..." />
  <CommandEmpty>No results found.</CommandEmpty>
  <CommandList>
    {#snippet children(group: Group)}
      <CommandGroup items={group.items} heading={group.value}>
        {#each group.items as item (item)}
          <CommandItem value={item}>
            {item}{#if item === 'Profile'}<CommandShortcut>⌘P</CommandShortcut>{/if}
          </CommandItem>
        {/each}
      </CommandGroup>
    {/snippet}
  </CommandList>
</Command>
