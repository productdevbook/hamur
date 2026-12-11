import { Kbd, KbdGroup } from '@hamur/ui/solid/kbd'

export default function KbdDemo() {
  return (
    <div class="flex items-center gap-2 text-sm">
      <span>Search</span>
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </div>
  )
}
