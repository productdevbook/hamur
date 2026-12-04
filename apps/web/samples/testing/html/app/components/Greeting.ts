export default function Greeting(props: { name?: string }): string {
  return `<p class="greeting">Hello, ${props.name ?? "world"}!</p>`
}
