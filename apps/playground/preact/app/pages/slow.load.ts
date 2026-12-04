export const load = async () => {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return { ready: true }
}
