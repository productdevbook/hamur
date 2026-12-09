<script lang="ts">
  import { Listbox } from '../../../src/listbox'
</script>

<Listbox.Root aria-label="Fruits" defaultValue="banana" name="fruit">
  <Listbox.Group>
    <Listbox.GroupLabel>Fruit</Listbox.GroupLabel>
    <Listbox.Item value="apple"><Listbox.ItemText>Apple</Listbox.ItemText></Listbox.Item>
    <Listbox.Item value="banana">
      <Listbox.ItemText>Banana</Listbox.ItemText>
      <Listbox.ItemIndicator />
    </Listbox.Item>
  </Listbox.Group>
  <Listbox.Separator />
  <Listbox.Item value="cherry" disabled>Cherry</Listbox.Item>
</Listbox.Root>
