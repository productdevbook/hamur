import { getQuery } from "h3";

export default defineEventHandler(async (event) => {
  const { page } = getQuery(event);
  const config = useRuntimeConfig(event);
  return $fetch("https://api.example.com/movies", { query: { page, key: config.apiKey } });
});
