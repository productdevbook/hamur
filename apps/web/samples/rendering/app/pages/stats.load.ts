export const blocking = false

export async function load() {
  await new Promise((resolve) => setTimeout(resolve, 300))
  return { visits: 1024 }
}
