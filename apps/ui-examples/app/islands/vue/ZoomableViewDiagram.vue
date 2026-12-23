<script setup lang="ts">
import { ZoomableView } from '@hamur/ui-vue/zoomable-view'
import { play } from './_play'
</script>

<template>
  <ZoomableView.Root class="zoomable-view" wheel-zoom="always" v-bind="play('Root')">
    <h3 id="zoomable-view-heading" class="zoomable-view-heading">Order flow</h3>
    <ZoomableView.Viewport
      class="zoomable-view-viewport"
      aria-labelledby="zoomable-view-heading"
      v-bind="play('Viewport')"
    >
      <ZoomableView.Content class="zoomable-view-content" v-bind="play('Content')">
        <svg viewBox="0 0 330 170" role="img" aria-label="Orders go to Payments and Stock; Payments go to Invoices and Shipping">
          <path d="M100 40H120M210 40H230M165 60V110M120 60 70 110" fill="none" stroke="currentColor" />
          <rect x="10" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
          <text x="55" y="44" text-anchor="middle" font-size="13" fill="currentColor">Orders</text>
          <rect x="120" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
          <text x="165" y="44" text-anchor="middle" font-size="13" fill="currentColor">Payments</text>
          <rect x="230" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
          <text x="275" y="44" text-anchor="middle" font-size="13" fill="currentColor">Stock</text>
          <rect x="120" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
          <text x="165" y="134" text-anchor="middle" font-size="13" fill="currentColor">Shipping</text>
          <rect x="10" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
          <text x="55" y="134" text-anchor="middle" font-size="13" fill="currentColor">Invoices</text>
        </svg>
      </ZoomableView.Content>
    </ZoomableView.Viewport>
    <div class="zoomable-view-controls">
      <ZoomableView.ZoomOut class="button zoomable-view-button" v-bind="play('ZoomOut')">
        −
      </ZoomableView.ZoomOut>
      <ZoomableView.ZoomIn class="button zoomable-view-button" v-bind="play('ZoomIn')">
        +
      </ZoomableView.ZoomIn>
      <ZoomableView.Reset class="button zoomable-view-button" v-bind="play('Reset')">
        Fit
      </ZoomableView.Reset>
      <ZoomableView.Pan class="button zoomable-view-button" direction="up" v-bind="play('Pan')">
        ↑
      </ZoomableView.Pan>
      <ZoomableView.Pan class="button zoomable-view-button" direction="down" v-bind="play('Pan')">
        ↓
      </ZoomableView.Pan>
      <ZoomableView.Pan class="button zoomable-view-button" direction="left" v-bind="play('Pan')">
        ←
      </ZoomableView.Pan>
      <ZoomableView.Pan class="button zoomable-view-button" direction="right" v-bind="play('Pan')">
        →
      </ZoomableView.Pan>
    </div>
  </ZoomableView.Root>
</template>
