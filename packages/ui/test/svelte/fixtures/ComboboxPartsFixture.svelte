<script lang="ts">
  import {
    Combobox,
    ComboboxContent,
    ComboboxGroup,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
    ComboboxSeparator,
    ComboboxValue,
  } from '../../../svelte/combobox'
</script>

<Combobox items={['Apple', 'Banana', 'Cherry']} defaultValue="Apple" defaultOpen>
  <span data-testid="value"><ComboboxValue /></span>
  <ComboboxContent>
    <ComboboxList>
      <ComboboxGroup>
        <ComboboxLabel>Fruits</ComboboxLabel>
        <ComboboxItem value="Apple">Apple</ComboboxItem>
      </ComboboxGroup>
      <ComboboxSeparator />
    </ComboboxList>
  </ComboboxContent>
</Combobox>
