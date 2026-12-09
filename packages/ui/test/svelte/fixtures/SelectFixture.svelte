<script lang="ts">
  import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
  } from '../../../svelte/select'

  const items = [
    { label: 'Apple', value: 'apple' },
    { label: 'Banana', value: 'banana' },
    { label: 'Cherry', value: 'cherry', disabled: true },
  ]

  let {
    open,
    size,
    class: className,
    value,
  }: { open?: boolean; size?: 'sm' | 'default'; class?: string; value?: string } = $props()
</script>

<Select {items} defaultOpen={open} defaultValue={value}>
  <SelectTrigger {size} class={className}>
    <SelectValue placeholder="Pick a fruit" />
  </SelectTrigger>
  <SelectContent class="mt-7">
    <SelectGroup>
      <SelectLabel>Fruits</SelectLabel>
      {#each items as item (item.value)}
        <SelectItem value={item.value} disabled={item.disabled}>{item.label}</SelectItem>
      {/each}
    </SelectGroup>
    <SelectSeparator />
  </SelectContent>
</Select>
