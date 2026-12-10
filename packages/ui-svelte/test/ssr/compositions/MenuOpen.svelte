<script lang="ts">
  import { Menu } from '../../../src/menu'
</script>

<Menu.Root defaultOpen>
  <Menu.Trigger>Song</Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner sideOffset={8}>
      <Menu.Popup>
        <Menu.Arrow />
        <Menu.Item>Add to library</Menu.Item>
        <Menu.Separator />
        <Menu.Group>
          <Menu.GroupLabel>Sort</Menu.GroupLabel>
          <Menu.RadioGroup defaultValue="date">
            <Menu.RadioItem value="date">
              <Menu.RadioItemIndicator />
              Date
            </Menu.RadioItem>
            <Menu.RadioItem value="name">
              <Menu.RadioItemIndicator />
              Name
            </Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu.Group>
        <Menu.CheckboxItem defaultChecked>
          <Menu.CheckboxItemIndicator />
          Shuffle
        </Menu.CheckboxItem>
        <Menu.SubmenuRoot>
          <Menu.SubmenuTrigger>Add to playlist</Menu.SubmenuTrigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>Get Up!</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.SubmenuRoot>
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
