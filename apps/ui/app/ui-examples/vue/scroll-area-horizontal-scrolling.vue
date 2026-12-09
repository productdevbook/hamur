<script setup lang="ts">
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'

const works = [
  { artist: 'Ornella Binni', hue: 'bg-muted' },
  { artist: 'Tom Byrom', hue: 'bg-secondary' },
  { artist: 'Vladimir Malyavko', hue: 'bg-accent' },
  { artist: 'Lena Sokolova', hue: 'bg-muted' },
  { artist: 'Kai Lindqvist', hue: 'bg-secondary' },
]
</script>

<template>
  <ScrollArea class="w-96 max-w-full rounded-md border whitespace-nowrap">
    <div class="flex w-max gap-4 p-4">
      <figure v-for="work in works" :key="work.artist" class="shrink-0">
        <div :class="['h-40 w-32 rounded-md', work.hue]" />
        <figcaption class="pt-2 text-xs text-muted-foreground">
          Photo by <span class="font-semibold text-foreground">{{ work.artist }}</span>
        </figcaption>
      </figure>
    </div>
    <ScrollBar orientation="horizontal" />
  </ScrollArea>
</template>
