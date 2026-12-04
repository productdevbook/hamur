export function greet(name: string): string {
  const url = new URL(`https://example.com/${name}`)
  console.log(url.pathname, import.meta.env.MODE, import.meta.client)
  void fetch
  return `Hello ${name}`
}
