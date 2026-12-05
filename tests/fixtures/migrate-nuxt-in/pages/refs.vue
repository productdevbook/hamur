<script setup lang="ts">
const box = useTemplateRef<HTMLElement>("box");
const bold = h("b", "refs");
</script>

<template>
  <div ref="box"><component :is="bold" /></div>
</template>
