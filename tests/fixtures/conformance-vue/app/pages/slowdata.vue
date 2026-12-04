<script setup lang="ts">
import { Link, useFetch, useNavigation } from "@hamur/adapter-vue"

const { data } = useFetch<{ v: string }>("/api/slowdata")
const navigation = useNavigation()
</script>

<template>
  <main>
    <h1>Slow</h1>
    <p>Slow: {{ data?.v ?? "loading" }}</p>
    <p>Navigation: {{ navigation.state }}</p>
    <Link to="/about">About</Link>
    <div style="height: 1500px"></div>
    <div id="s2">S2</div>
    <div style="height: 3000px"></div>
  </main>
</template>
