import { useData, useHead } from "@hamur/adapter-html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const data = useData<{ title: string; loadedAt: string }>()
  useHead({ title: data.title })
  return `<main>
  <h1>${escape(data.title)}</h1>
  <p>Loaded at ${escape(data.loadedAt)}</p>
</main>`
}
