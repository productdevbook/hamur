export const load = () => ({
  late: new Promise<string>((resolve) => setTimeout(() => resolve("Late text"), 300)),
})
