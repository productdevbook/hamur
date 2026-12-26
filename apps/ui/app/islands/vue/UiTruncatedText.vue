<script setup lang="ts">
import {
  TruncatedText,
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextText,
} from '@hamur/ui/vue/truncated-text'
</script>

<template>
  <TruncatedText>
    <TruncatedTextText class="w-52"
      >Quarterly revenue report for the northern region</TruncatedTextText
    >
    <TruncatedTextPortal>
      <TruncatedTextPositioner :side-offset="8">
        <TruncatedTextPopup
          >Quarterly revenue report for the northern region<TruncatedTextArrow
        /></TruncatedTextPopup>
      </TruncatedTextPositioner>
    </TruncatedTextPortal>
  </TruncatedText>
</template>
