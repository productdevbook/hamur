import { useData, useSeoMeta, param, read } from "@hamur/adapter-react"
import { useFumadocsLoader } from "fumadocs-core/source/client"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page"
import { use } from "react"
import { useMDXComponents } from "#app/components/mdx.tsx"
import { baseOptions } from "#app/lib/layout.shared.tsx"
import { docs } from "#app/lib/source.ts"
import { getPage } from "#server"

export const reads = { page: read(getPage, { slug: param("...slug?") }) }

function Content({ path }: { path: string }) {
  const page = docs.getPage(path)
  if (!page) throw new Error(`unknown page: ${path}`)

  const { toc } = use(page.load())
  const Mdx = page.body
  useSeoMeta({ title: page.title, description: page.description })

  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.title}</DocsTitle>
      <DocsDescription>{page.description}</DocsDescription>
      <DocsBody>
        <Mdx components={useMDXComponents()} />
      </DocsBody>
    </DocsPage>
  )
}

export default function Page() {
  const { path, pageTree } = useFumadocsLoader(useData(reads).page)

  return (
    <DocsLayout {...baseOptions()} tree={pageTree}>
      <Content path={path} />
    </DocsLayout>
  )
}
