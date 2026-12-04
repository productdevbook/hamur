import { useData, useHead } from "@hamur/adapter-html"

export default function Post(): string {
  const data = useData<{ title: string; loadedAt: string }>()
  useHead({ title: data.title })
  return `<main>
  <h1>${data.title}</h1>
  <p>Loaded at ${data.loadedAt}</p>
</main>`
}
