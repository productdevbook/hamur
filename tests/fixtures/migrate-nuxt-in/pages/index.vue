<script setup lang="ts">
const { data: movies } = await useFetch("/api/movies", { server: false });
const count = useCounter();
useHead({ title: "Home" });
</script>

<template>
  <main>
    <MovieCard v-for="movie in movies" :key="movie.id" :movie="movie" />
    <NuxtLink to="/about">About ({{ count }})</NuxtLink>
  </main>
</template>
