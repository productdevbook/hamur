<script setup lang="ts">
import { Slider } from '@hamur/ui/vue/slider'
</script>

<template>
  <div class="w-60 max-w-full">
    <Slider :default-value="[75]" :max="100" :step="1" aria-label="Volume" />
  </div>
</template>
