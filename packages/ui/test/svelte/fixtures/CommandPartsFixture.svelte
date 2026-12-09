<script lang="ts">
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
    CommandShortcut,
  } from '../../../svelte/command'
</script>

<Command>
  <CommandInput class="mt-7" />
  <CommandEmpty class="mt-7" />
  <CommandList class="mt-7">
    <CommandGroup class="mt-7">
      <CommandItem value="Calendar" class="mt-7">
        Calendar<CommandShortcut class="mt-7">⌘C</CommandShortcut>
      </CommandItem>
    </CommandGroup>
    <CommandSeparator class="mt-7" />
  </CommandList>
</Command>
