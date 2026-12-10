<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '@hamur/ui/svelte/dropdown-menu/index.js'
</script>

<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Open
  </DropdownMenuTrigger>
  <DropdownMenuContent class="w-56">
    <DropdownMenuGroup>
      <DropdownMenuLabel>Appearance</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem defaultChecked>Status Bar</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem disabled>Activity Bar</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem>Panel</DropdownMenuCheckboxItem>
    </DropdownMenuGroup>
  </DropdownMenuContent>
</DropdownMenu>
