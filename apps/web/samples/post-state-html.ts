import { useData, useHead, useState } from "@hamur/adapter-html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const { title } = useData<{ title: string }>()
  const likes = useState("likes", 0)
  useHead({ title })
  return `<article>
  <h1>${escape(title)}</h1>
  <p>${escape(likes.value)} likes</p>
</article>`
}
