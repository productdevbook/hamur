<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

useHead({
  style: [
    { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
    { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
  ],
})
</script>

<template>
  <div>
    <header class="styled-keyed styled-plain">Styled layout</header>
    <slot />
  </div>
</template>
