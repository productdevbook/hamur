import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '@/components/ui/clipboard'

export default function ClipboardDemo() {
  return (
    <Clipboard value="https://example.com/r/42" class="max-w-sm">
      <ClipboardLabel>Share link</ClipboardLabel>
      <ClipboardInput />
      <ClipboardTrigger>
        <ClipboardIndicator />
      </ClipboardTrigger>
    </Clipboard>
  )
}
