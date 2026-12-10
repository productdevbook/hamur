<script setup lang="ts">
import { ScrollArea } from '@hamur/ui-vue/scroll-area'
</script>

<template>
  <ScrollArea.Root class="scroll-area">
    <ScrollArea.Viewport class="scroll-viewport">
      <ScrollArea.Content>
        <ul class="scroll-grid">
          <li v-for="i in 100" :key="i">{{ i }}</li>
        </ul>
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar class="scrollbar">
      <ScrollArea.Thumb class="scroll-thumb" />
    </ScrollArea.Scrollbar>
    <ScrollArea.Scrollbar class="scrollbar" orientation="horizontal">
      <ScrollArea.Thumb class="scroll-thumb" />
    </ScrollArea.Scrollbar>
    <ScrollArea.Corner />
  </ScrollArea.Root>
</template>
