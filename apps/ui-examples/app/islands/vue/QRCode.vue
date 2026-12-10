<script setup lang="ts">
import { QrCode } from '@hamur/ui-vue/qr-code'
import { play } from './_play'

const link = 'https://example.com/r/42'
</script>

<template>
  <QrCode.Root class="qr-code" :value="link" v-bind="play('Root')">
    <QrCode.Frame class="qr-code-frame" v-bind="play('Frame')">
      <QrCode.Pattern v-bind="play('Pattern')" />
    </QrCode.Frame>
  </QrCode.Root>
</template>
