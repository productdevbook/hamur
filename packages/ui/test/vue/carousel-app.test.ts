import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { importedPackages, itemAppTypeErrors, writeItemApp } from './group3-app.ts'

// The emitted Vue `carousel` item on the headless Carousel (carousel decision 15) with a carousel
// that counts its slides from the API `init-api` hands out, type-checked with vue-tsc under the strict tsconfig of Vite's vue-ts
// template.
const example = `<script setup lang="ts">
import { shallowRef } from 'vue'
import {
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
  type CarouselApi,
} from '@/components/ui/carousel'

const api = shallowRef<CarouselApi>()
void useCarousel
</script>

<template>
  <Carousel aria-label="Numbers" :opts="{ loop: false, align: 'start' }" orientation="horizontal" autoplay class="w-full max-w-xs" @init-api="(value) => (api = value)">
    <CarouselContent class="-ml-1">
      <CarouselItem v-for="index in 5" :key="index" class="basis-1/2">{{ index }}</CarouselItem>
    </CarouselContent>
    <CarouselPrevious />
    <CarouselNext variant="ghost" />
    <CarouselAutoplayControl />
  </Carousel>
  <p>{{ (api?.value ?? 0) + 1 }} of {{ api?.pageCount }}</p>
</template>
`

describe('the emitted Vue carousel item in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeItemApp(registry, 'carousel', { 'src/Slides.vue': example })
  })

  it('places the item folder and the button item at shadcn-vue paths', () => {
    expect(written.toSorted()).toEqual([
      'src/components/ui/button/Button.vue',
      'src/components/ui/button/index.ts',
      'src/components/ui/carousel/Carousel.vue',
      'src/components/ui/carousel/CarouselAutoplayControl.vue',
      'src/components/ui/carousel/CarouselContent.vue',
      'src/components/ui/carousel/CarouselItem.vue',
      'src/components/ui/carousel/CarouselNext.vue',
      'src/components/ui/carousel/CarouselPrevious.vue',
      'src/components/ui/carousel/CarouselTab.vue',
      'src/components/ui/carousel/CarouselTabList.vue',
      'src/components/ui/carousel/index.ts',
      'src/lib/utils.ts',
    ])
  })

  it('depends on the headless package and no Embla, with the classes in index.ts', () => {
    const item = buildRegistry({ entries: registry }).items.vue!.carousel
    expect(item.dependencies).toEqual(['@hamur/ui-vue', 'class-variance-authority'])
    expect(item.registryDependencies?.map((url) => url.split('/').pop())).toEqual([
      'utils.json',
      'button.json',
    ])
    const contents = item.files!.map((file) => file.content)
    expect(importedPackages(contents)).toEqual(
      new Set(['vue', '@hamur/ui-vue', 'class-variance-authority']),
    )
    const carousel = item.files!.find((file) => file.target.endsWith('/Carousel.vue'))!.content
    expect(carousel).toContain("from '@hamur/ui-vue/carousel'")
    expect(carousel).not.toContain('embla')
    const index = item.files!.find((file) => file.target.endsWith('/index.ts'))!.content
    expect(index).toContain("const carouselButtonClassName = 'absolute touch-manipulation")
    expect(contents.join('\n')).not.toContain('../styles/')
  })

  it("type-checks under the strict tsconfig of Vite's vue-ts template", () => {
    expect(itemAppTypeErrors('carousel')).toEqual([])
  }, 120_000)
})
