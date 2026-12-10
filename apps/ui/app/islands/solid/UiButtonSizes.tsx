import { Button } from '@hamur/ui/solid/button'

export default function ButtonSizes() {
  return (
    <div class="flex flex-wrap items-center gap-2">
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
    </div>
  )
}
