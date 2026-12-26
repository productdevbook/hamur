<script setup lang="ts">
import { onMounted, ref } from "vue"
import { Link, Outlet, useLayoutSegments } from "@hamur/adapter-vue"

const mounted = ref(false)
onMounted(() => (mounted.value = true))
const team = useLayoutSegments("team")
</script>

<template>
  <section :data-mounted="mounted">
    <h1>Dash</h1>
    <nav>
      <Link to="/dash/a">Open A</Link>
      <Link to="/dash/settings">Open Settings</Link>
      <Link to="/dash/broken">Open Broken</Link>
      <Link to="/dash/slow">Open Slow</Link>
    </nav>
    <div id="main"><Outlet class="panel" style="color: red" v-show="false" /></div>
    <aside id="team"><Outlet name="team" class="panel" style="color: red" v-show="false" /></aside>
    <p>Team path: {{ team.join("/") || "none" }}</p>
    <Outlet name="nope" />
  </section>
</template>
