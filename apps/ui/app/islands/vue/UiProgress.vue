<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Progress } from '@hamur/ui/vue/progress'

const progress = ref(13)
let timer: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  timer = setTimeout(() => (progress.value = 66), 500)
})
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <Progress :value="progress" class="w-60 max-w-full" aria-label="Upload progress" />
</template>
