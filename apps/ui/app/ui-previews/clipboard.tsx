import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '@hamur/ui/react/clipboard'

export default function ClipboardDemo() {
  return (
    <Clipboard value="https://example.com/r/42" className="max-w-sm">
      <ClipboardLabel>Share link</ClipboardLabel>
      <ClipboardInput />
      <ClipboardTrigger>
        <ClipboardIndicator />
      </ClipboardTrigger>
    </Clipboard>
  )
}
