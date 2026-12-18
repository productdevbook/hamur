const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Greeting(props: { name?: string }): string {
  return `<p class="greeting">Hello, ${escape(props.name ?? "world")}!</p>`
}
