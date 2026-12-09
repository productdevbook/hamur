<script lang="ts">
  import { Clipboard } from '../../../src/clipboard'
</script>

<Clipboard.Root value="https://example.com/r/42">
  <Clipboard.Label>Share link</Clipboard.Label>
  <Clipboard.Input />
  <Clipboard.Value />
  <Clipboard.Trigger>
    Copy link
    <Clipboard.Indicator>⧉</Clipboard.Indicator>
  </Clipboard.Trigger>
</Clipboard.Root>
