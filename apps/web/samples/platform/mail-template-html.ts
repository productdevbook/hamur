const escape = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Welcome(props: { name: string }): string {
  return `<div style="font-family: system-ui, sans-serif; padding: 24px">
  <h1 style="font-size: 20px">Welcome, ${escape(props.name)}</h1>
  <p><a href="/dashboard">Open your dashboard</a></p>
</div>`
}
