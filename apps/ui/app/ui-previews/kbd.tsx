import { Kbd, KbdGroup } from '@hamur/ui/react/kbd'

export default function KbdDemo() {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span>Search</span>
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </div>
  )
}
