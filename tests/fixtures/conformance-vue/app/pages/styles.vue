<script setup lang="ts">
import { useCssModule } from "vue"

const style = useCssModule()
const named = useCssModule("m")
const accent = "olive"
</script>

<template>
  <main>
    <h1 :class="$style.box">Styles</h1>
    <p id="same" :class="style.box">Same map</p>
    <p id="named" :class="named.tag">Named</p>
    <p id="sheet" class="sheet">Sheet</p>
    <p id="nested"><span>Nested</span></p>
  </main>
</template>

<style module>
.box {
  color: red;
}
</style>

<style module="m">
.tag {
  color: purple;
}
</style>

<style src="../assets/sheet.css"></style>

<style scoped>
#nested span {
  color: v-bind(accent);
}
</style>
