<script lang="ts">
  import {
    Clipboard,
    ClipboardIndicator,
    ClipboardInput,
    ClipboardLabel,
    ClipboardTrigger,
  } from '../../../svelte/clipboard'
  import { link } from '../../clipboard-fixture.ts'
</script>

<Clipboard class="mt-7" value={link}>
  <ClipboardLabel>Share link</ClipboardLabel>
  <ClipboardInput />
  <ClipboardTrigger>
    <ClipboardIndicator />
  </ClipboardTrigger>
</Clipboard>
