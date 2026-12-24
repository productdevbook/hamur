import type { Component } from "@qwik.dev/core"
import type { OgComponentProps } from "@hamur/og-image/template"

type Card = OgComponentProps<Component<{ title: string }>>

declare module "@hamur/og-image/template" {
  interface OgTemplates {
    Post: OgComponentProps<typeof import("./og/Post.tsx").default>
    Card: Card
  }
}
