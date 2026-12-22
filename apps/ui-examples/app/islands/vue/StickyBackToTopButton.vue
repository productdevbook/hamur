<script setup lang="ts">
import { h, ref } from 'vue'
import { Sticky } from '@hamur/ui-vue/sticky'
import { play } from './_play'

const start = ref<HTMLElement | null>(null)
const frame = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)

function toTop() {
  title.value?.focus({ preventScroll: true })
  frame.value?.scrollTo({ top: 0 })
}
</script>

<template>
  <div
    ref="frame"
    class="sticky-frame"
    role="region"
    aria-label="Back to top button example"
    tabindex="0"
  >
    <div class="sticky-page">
      <div ref="start" class="sticky-sentinel" aria-hidden="true"></div>
      <div class="sticky-section">
        <h3 ref="title" tabindex="-1">Baking journal</h3>
        <a href="#sticky-top-button-end">Jump to the end</a>
        <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p class="sticky-text">Buns are best the day they are made.</p>
        <p class="sticky-text">Flour comes from a mill two towns away.</p>
        <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
        <p class="sticky-text">The oven is warmest just after the first batch.</p>
        <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p class="sticky-text" id="sticky-top-button-end">That is all for this week.</p>
      </div>
      <Sticky
        class="sticky-top"
        side="bottom"
        :stack="false"
        :reveal-target="start"
        @click="toTop"
        :render="h('button', { type: 'button' })"
        v-bind="play('Sticky')"
      >
        Back to top
      </Sticky>
    </div>
  </div>
</template>
