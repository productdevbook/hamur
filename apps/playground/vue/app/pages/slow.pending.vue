<script setup lang="ts">
import { useNavigation } from "@hamur/adapter-vue"

const navigation = useNavigation()
</script>

<template>
  <p>{{ `Loading ${navigation.to ?? ""}` }}</p>
</template>
