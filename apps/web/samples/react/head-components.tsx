import { BodyAttrs, HeadMeta, HeadTitle, HtmlAttrs } from "@hamur/adapter-react"

export default function Article({ summary, dark }: { summary?: string; dark: boolean }) {
  return (
    <article>
      <HeadTitle title="About" />
      <HtmlAttrs lang="en" />
      {summary && <HeadMeta name="description" content={summary} />}
      {dark && <BodyAttrs class="dark" />}
      <h1>About</h1>
    </article>
  )
}
