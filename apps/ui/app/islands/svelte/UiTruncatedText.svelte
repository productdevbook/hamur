<script lang="ts">
  import {
    TruncatedText,
    TruncatedTextArrow,
    TruncatedTextPopup,
    TruncatedTextPortal,
    TruncatedTextPositioner,
    TruncatedTextText,
  } from '@hamur/ui/svelte/truncated-text/index.js'
</script>

<TruncatedText>
  <TruncatedTextText class="w-52" text="Quarterly revenue report for the northern region" />
  <TruncatedTextPortal>
    <TruncatedTextPositioner sideOffset={8}>
      <TruncatedTextPopup>Quarterly revenue report for the northern region<TruncatedTextArrow /></TruncatedTextPopup>
    </TruncatedTextPositioner>
  </TruncatedTextPortal>
</TruncatedText>
