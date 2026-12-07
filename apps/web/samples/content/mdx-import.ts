import Guide, { frontmatter, markdownPage } from "./app/pages/guide.mdx"

export const guide = { component: Guide, title: frontmatter.title, sections: markdownPage.toc.map((link) => link.text) }
