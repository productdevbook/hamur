import { component$ } from "@qwik.dev/core"
import { Outlet, useMarkdownPage } from "@hamur/adapter-qwik"

export default component$(() => {
  const page = useMarkdownPage()
  return (
    <div>
      <nav>
        <a href="/">Home</a>
        <a href="/other">Other</a>
      </nav>
      <p>Frontmatter title: {String(page.value?.frontmatter.title)}</p>
      <p>Toc: {page.value?.toc.map((link) => link.text).join("|")}</p>
      <Outlet />
    </div>
  )
})
