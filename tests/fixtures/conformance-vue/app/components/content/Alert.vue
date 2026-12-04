<script setup lang="ts">
defineProps<{ type: string }>()
</script>

<template>
  <div class="alert" :data-type="type" role="note">
    <div class="alert-title"><slot name="title" /></div>
    <div class="alert-body"><slot /></div>
  </div>
</template>
