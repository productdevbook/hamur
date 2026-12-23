import { $fetch, defineHandler, getQuery, useRuntimeConfig } from "hamur/server";

export const getApiMovies = defineHandler({ route: "/api/movies", method: "GET", raw: true, handler: async (_, { event }) => {
  const { page } = getQuery(event);
  const config = useRuntimeConfig(event);
  return $fetch("https://api.example.com/movies", { query: { page, key: config.apiKey } });
} });
