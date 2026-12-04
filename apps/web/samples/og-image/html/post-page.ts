import { defineOgImage } from "@hamur/og-image/html"

export default function Post(): string {
  defineOgImage({ props: { title: "Hello", description: "A first post" }, alt: "Hello, a first post" })
  return "<article><h1>Hello</h1></article>"
}
