<script setup lang="ts">
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
</script>

<template>
  <ResizablePanelGroup class="min-h-[200px] max-w-md rounded-lg border">
    <ResizablePanel value="one" aria-label="One" default-size="50%">
      <div class="flex h-full items-center justify-center p-6">
        <span class="font-semibold">One</span>
      </div>
    </ResizablePanel>
    <ResizableHandle with-handle />
    <ResizablePanel value="rest" aria-label="Two and three" default-size="50%">
      <ResizablePanelGroup orientation="vertical">
        <ResizablePanel value="two" aria-label="Two" default-size="25%">
          <div class="flex h-full items-center justify-center p-6">
            <span class="font-semibold">Two</span>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel value="three" aria-label="Three" default-size="75%">
          <div class="flex h-full items-center justify-center p-6">
            <span class="font-semibold">Three</span>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </ResizablePanel>
  </ResizablePanelGroup>
</template>
