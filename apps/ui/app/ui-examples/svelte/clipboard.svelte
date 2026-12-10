<script lang="ts">
  import {
    Clipboard,
    ClipboardIndicator,
    ClipboardInput,
    ClipboardLabel,
    ClipboardTrigger,
  } from '#lib/components/ui/clipboard/index.js'
</script>

<Clipboard value="https://example.com/r/42" class="max-w-sm">
  <ClipboardLabel>Share link</ClipboardLabel>
  <ClipboardInput />
  <ClipboardTrigger>
    <ClipboardIndicator />
  </ClipboardTrigger>
</Clipboard>
