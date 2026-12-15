<script setup lang="ts">
import styles from "./badge.module.css"
</script>

<template>
  <span data-badge class="badge-text" :class="styles.badge">Badge</span>
</template>

<style scoped>
.badge-text {
  text-indent: 17px;
}
</style>
