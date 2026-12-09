<script lang="ts">
  import { QrCode } from '@hamur/ui-svelte/qr-code'
  import { play } from '../play'
</script>

<QrCode.Root class="qr-code" value="https://example.com/r/42" {...play('Root')}>
  <QrCode.Frame class="qr-code-frame" {...play('Frame')}>
    <QrCode.Pattern {...play('Pattern')} />
  </QrCode.Frame>
</QrCode.Root>
