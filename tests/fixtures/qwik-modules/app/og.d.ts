import type { OgComponentProps } from "@hamur/og-image/template"

declare module "@hamur/og-image/template" {
  interface OgTemplates {
    Post: OgComponentProps<typeof import("./og/Post.tsx").default>
  }
}
