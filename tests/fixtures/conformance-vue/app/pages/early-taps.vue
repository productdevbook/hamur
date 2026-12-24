<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
const presses = ref(0)
const checked = ref(false)
const changes = ref(0)
const text = ref("")
const added = ref("-")
const pick = ref("a")
const sent = ref("-")
const sends = ref(0)
function send(event: Event) {
  event.preventDefault()
  sent.value = String(new FormData(event.currentTarget as HTMLFormElement).get("q"))
  sends.value++
}
</script>

<template>
  <main>
    <h1>Early taps</h1>
    <button id="count" type="button" @click="count++"><span id="count-label">Count</span></button>
    <button id="press" type="button" @pointerdown="presses++">Press</button>
    <label id="check-label"><input id="check" type="checkbox" v-model="checked" @change="changes++" />Agree</label>
    <input id="text" aria-label="Text" v-model="text" />
    <button id="add" type="button" @click="added = text || 'nothing'">Add</button>
    <select id="pick" aria-label="Pick" v-model="pick">
      <option value="a">a</option>
      <option value="b">b</option>
    </select>
    <form id="send" @submit="send">
      <input id="q" name="q" aria-label="Query" />
      <button id="send-button">Send</button>
    </form>
    <form id="native" action="/about">
      <button id="native-button">Go</button>
    </form>
    <details id="details">
      <summary id="summary">More</summary>
      <p>Details</p>
    </details>
    <a id="link" href="/about">About</a>
    <p id="out">
      count: {{ count }}, presses: {{ presses }}, checked: {{ checked }}/{{ changes }}, text: {{ text }}, added:
      {{ added }}, pick: {{ pick }}, sent: {{ sent }}/{{ sends }}
    </p>
  </main>
</template>
