<script setup lang="ts">
import { Card, CardContent } from '@/components/ui/card'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
</script>

<template>
  <Carousel aria-label="Numbers" class="mx-12 w-full max-w-48 sm:max-w-xs">
    <CarouselContent>
      <CarouselItem v-for="index in 5" :key="index">
        <Card>
          <CardContent class="flex aspect-square items-center justify-center">
            <span class="text-4xl font-semibold">{{ index }}</span>
          </CardContent>
        </Card>
      </CarouselItem>
    </CarouselContent>
    <CarouselPrevious />
    <CarouselNext />
  </Carousel>
</template>
