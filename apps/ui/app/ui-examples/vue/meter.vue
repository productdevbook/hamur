<script setup lang="ts">
import { Meter, MeterLabel, MeterValue } from '@/components/ui/meter'
</script>

<template>
  <Meter :value="24" class="w-56">
    <MeterLabel>Storage Used</MeterLabel>
    <MeterValue />
  </Meter>
</template>
