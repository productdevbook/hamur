<script setup lang="ts">
import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '@hamur/ui/vue/progress-group'

const stages = ['Upload', 'Process', 'Publish']
</script>

<template>
  <ProgressGroup :value="[40, 20, 0]" class="w-72">
    <ProgressGroupLabel>Uploading</ProgressGroupLabel>
    <ProgressGroupValue />
    <ProgressGroupTrack>
      <ProgressGroupIndicator v-for="(name, index) in stages" :key="name" :index="index" />
    </ProgressGroupTrack>
    <ProgressGroupItem v-for="(name, index) in stages" :key="name" :index="index">
      <ProgressGroupItemLabel>{{ name }}</ProgressGroupItemLabel>
      <ProgressGroupItemValue />
    </ProgressGroupItem>
  </ProgressGroup>
</template>
