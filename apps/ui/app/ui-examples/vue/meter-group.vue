<script setup lang="ts">
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '@/components/ui/meter-group'

const kinds = ['Apps', 'Photos', 'System']
</script>

<template>
  <MeterGroup :value="[20, 35, 12]" class="w-72">
    <MeterGroupLabel>Storage Used</MeterGroupLabel>
    <MeterGroupValue />
    <MeterGroupTrack>
      <MeterGroupIndicator v-for="(name, index) in kinds" :key="name" :index="index" />
    </MeterGroupTrack>
    <MeterGroupItem v-for="(name, index) in kinds" :key="name" :index="index">
      <MeterGroupItemLabel>{{ name }}</MeterGroupItemLabel>
      <MeterGroupItemValue />
    </MeterGroupItem>
  </MeterGroup>
</template>
