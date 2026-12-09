<script setup lang="ts">
import {
  Marquee,
  MarqueeContent,
  MarqueePlayControl,
  MarqueeViewport,
} from '@/components/ui/marquee'

const headlines = ['Release 2.4 is out', 'New docs search', 'Dark mode for charts', 'Faster builds']
</script>

<template>
  <Marquee aria-label="Latest news" class="w-full max-w-md">
    <MarqueePlayControl />
    <MarqueeViewport>
      <MarqueeContent>
        <a v-for="headline in headlines" :key="headline" href="#" class="text-sm whitespace-nowrap">
          {{ headline }}
        </a>
      </MarqueeContent>
    </MarqueeViewport>
  </Marquee>
</template>
