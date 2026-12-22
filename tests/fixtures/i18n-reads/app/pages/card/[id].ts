export const meta = { props: true }

export default function Card(props: Record<string, unknown>): string {
  return `<main><h1>Card</h1><p>Props: ${["id", "locale"].filter((name) => name in props).join(", ")}</p></main>`
}
