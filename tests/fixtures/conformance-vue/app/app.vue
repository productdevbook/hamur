<script setup lang="ts">
import { ref } from "vue"
import { Link, LoadingIndicator, Outlet, useHead, useNavigation, useRoute } from "@hamur/adapter-vue"

useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
const route = useRoute()
const navigation = useNavigation()
const count = ref(0)
</script>

<template>
  <div class="root">
    <p>App root</p>
    <p>Root route: {{ route.name }}</p>
    <button type="button" @click="count++">Root count: {{ count }}</button>
    <nav>
      <Link to="/">Root home</Link>
      <Link to="/bare">Root bare</Link>
    </nav>
    <LoadingIndicator />
    <p id="k66-pending">{{ navigation.pending }}</p>
    <Outlet />
  </div>
</template>
