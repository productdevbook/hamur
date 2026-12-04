<script setup lang="ts">
const label = "Save"
</script>

<template>
  <button class="save">{{ label }}</button>
</template>

<style lang="scss" scoped>
$accent: #0b5fff;

.save {
  background: $accent;
  &:hover {
    opacity: 0.9;
  }
}
</style>
