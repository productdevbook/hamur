<script setup lang="ts">
import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '@/components/ui/clipboard'
</script>

<template>
  <Clipboard value="https://example.com/r/42" class="max-w-sm">
    <ClipboardLabel>Share link</ClipboardLabel>
    <ClipboardInput />
    <ClipboardTrigger>
      <ClipboardIndicator />
    </ClipboardTrigger>
  </Clipboard>
</template>
