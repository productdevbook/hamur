<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '#lib/components/ui/dropdown-menu/index.js'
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
