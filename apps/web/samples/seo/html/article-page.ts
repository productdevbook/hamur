import { useSchemaOrg } from "@hamur/seo/html"
import { defineArticle, defineFaqPage, definePerson } from "@hamur/seo/schema"

export default function Post(): string {
  useSchemaOrg([
    defineArticle({
      headline: "Hello",
      author: definePerson({ name: "Ada", url: "/about/ada" }),
      datePublished: new Date("2026-03-07"),
      image: "/blog/hello.png",
    }),
    defineFaqPage({
      mainEntity: [{ name: "Is it free?", acceptedAnswer: { text: "Yes." } }],
    }),
  ])
  return "<article><h1>Hello</h1></article>"
}
