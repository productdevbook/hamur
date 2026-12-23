export const useCartStore = defineStore("cart", {
  state: () => ({ movies: [] as Movie[] }),
});
