<script setup lang="ts">
import { QrCode } from '@hamur/ui-vue/qr-code'
import { play } from '../play'
</script>

<template>
  <QrCode.Root class="qr-code" value="https://example.com/r/42" v-bind="play('Root')">
    <QrCode.Frame class="qr-code-frame" v-bind="play('Frame')">
      <QrCode.Pattern v-bind="play('Pattern')" />
    </QrCode.Frame>
  </QrCode.Root>
</template>
