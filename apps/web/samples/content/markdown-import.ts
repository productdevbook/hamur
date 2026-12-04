import post, { frontmatter, headings, html } from "./app/pages/pricing.md"

export const summary = { title: post.title, price: frontmatter.price, headings: headings.length, html }
