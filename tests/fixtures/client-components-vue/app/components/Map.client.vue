<script setup lang="ts">
defineExpose({
  greet() {
    document.getElementById("map")!.dataset.greeted = "yes"
  },
})
</script>

<template>
  <p id="map">HAMUR_MAP_MARKER_924</p>
</template>
