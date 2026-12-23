<script setup lang="ts">
import { h, useTemplateRef } from "vue";

const box = useTemplateRef<HTMLElement>("box");
const bold = h("b", "refs");
</script>

<template>
  <div ref="box"><component :is="bold" /></div>
</template>
