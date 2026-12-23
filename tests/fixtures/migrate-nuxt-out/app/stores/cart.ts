import { type Movie } from "#shared/types/movie.ts";
import { defineStore } from "pinia";

export const useCartStore = defineStore("cart", {
  state: () => ({ movies: [] as Movie[] }),
});
