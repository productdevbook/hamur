<script setup lang="ts">
import MovieCard from "#app/components/MovieCard.vue";
import { useCounter } from "#app/composables/counter.ts";
import { Link, useFetch, useHead } from "@hamur/adapter-vue";

const { data: movies } = await useFetch("/api/movies", { server: false });
const count = useCounter();
useHead({ title: "Home" });
</script>

<template>
  <main>
    <MovieCard v-for="movie in movies" :key="movie.id" :movie="movie" />
    <Link to="/about">About ({{ count }})</Link>
  </main>
</template>
