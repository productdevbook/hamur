export const load = () => ({
  fast: 1,
  slow: new Promise<number>((_, reject) => setTimeout(() => reject(new Error("K68 failed")), 100)),
})
