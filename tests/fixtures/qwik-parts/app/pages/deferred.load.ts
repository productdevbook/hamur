export const load = () => ({
  fast: 1,
  slow: new Promise<number>((resolve) => setTimeout(() => resolve(2), 300)),
})
