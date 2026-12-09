export const load = () => ({
  child: new Promise<string>((resolve) => setTimeout(() => resolve("K67 child ready"), 500)),
})
