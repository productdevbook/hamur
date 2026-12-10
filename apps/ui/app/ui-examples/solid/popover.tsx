import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { For } from 'solid-js'

const dimensions = [
  { id: 'width', label: 'Width', value: '100%' },
  { id: 'max-width', label: 'Max. width', value: '300px' },
  { id: 'height', label: 'Height', value: '25px' },
  { id: 'max-height', label: 'Max. height', value: 'none' },
]

export default function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger render={(props) => <Button variant="outline" {...props} />}>
        Open popover
      </PopoverTrigger>
      <PopoverContent class="w-80">
        <PopoverHeader>
          <PopoverTitle>Dimensions</PopoverTitle>
          <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
        </PopoverHeader>
        <FieldGroup class="gap-4">
          <For each={dimensions}>
            {(dimension) => (
              <Field orientation="horizontal">
                <FieldLabel class="w-1/2">{dimension.label}</FieldLabel>
                <Input value={dimension.value} class="h-8" />
              </Field>
            )}
          </For>
        </FieldGroup>
      </PopoverContent>
    </Popover>
  )
}
