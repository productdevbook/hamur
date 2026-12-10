<script setup lang="ts">
import { Meter, MeterLabel, MeterValue } from '@hamur/ui/vue/meter'
</script>

<template>
  <Meter :value="24" class="w-56">
    <MeterLabel>Storage Used</MeterLabel>
    <MeterValue />
  </Meter>
</template>
