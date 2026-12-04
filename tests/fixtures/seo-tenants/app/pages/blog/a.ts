import { useSchemaOrg } from "@hamur/seo/html"

export default function Post(): string {
  useSchemaOrg({ "@type": "Article", headline: "A" })
  return "<main><h1>A</h1></main>"
}
