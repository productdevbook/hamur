import { Button } from '@hamur/ui/react/button'
import { Field, FieldGroup, FieldLabel } from '@hamur/ui/react/field'
import { Input } from '@hamur/ui/react/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@hamur/ui/react/popover'

const dimensions = [
  { id: 'width', label: 'Width', value: '100%' },
  { id: 'max-width', label: 'Max. width', value: '300px' },
  { id: 'height', label: 'Height', value: '25px' },
  { id: 'max-height', label: 'Max. height', value: 'none' },
]

export default function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>Open popover</PopoverTrigger>
      <PopoverContent className="w-80">
        <PopoverHeader>
          <PopoverTitle>Dimensions</PopoverTitle>
          <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
        </PopoverHeader>
        <FieldGroup className="gap-4">
          {dimensions.map((dimension) => (
            <Field key={dimension.id} orientation="horizontal">
              <FieldLabel className="w-1/2">{dimension.label}</FieldLabel>
              <Input defaultValue={dimension.value} className="h-8" />
            </Field>
          ))}
        </FieldGroup>
      </PopoverContent>
    </Popover>
  )
}
