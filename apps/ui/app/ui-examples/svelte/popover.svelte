<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import { Field, FieldGroup, FieldLabel } from '#lib/components/ui/field/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
  import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
  } from '#lib/components/ui/popover/index.js'

  const dimensions = [
    { id: 'width', label: 'Width', value: '100%' },
    { id: 'max-width', label: 'Max. width', value: '300px' },
    { id: 'height', label: 'Height', value: '25px' },
    { id: 'max-height', label: 'Max. height', value: 'none' },
  ]
</script>

<Popover>
  <PopoverTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Open popover
  </PopoverTrigger>
  <PopoverContent class="w-80">
    <PopoverHeader>
      <PopoverTitle>Dimensions</PopoverTitle>
      <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
    </PopoverHeader>
    <FieldGroup class="gap-4">
      {#each dimensions as dimension (dimension.id)}
        <Field orientation="horizontal">
          <FieldLabel class="w-1/2">{dimension.label}</FieldLabel>
          <Input value={dimension.value} class="h-8" />
        </Field>
      {/each}
    </FieldGroup>
  </PopoverContent>
</Popover>
