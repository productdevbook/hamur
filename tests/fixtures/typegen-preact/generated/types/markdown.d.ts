declare module "*.md" {
  import type { MarkdownDocument, MdHeading, MdRoot } from "hamur/markdown";
  const document: MarkdownDocument & { html: string };
  export default document;
  export const frontmatter: Record<string, unknown>;
  export const headings: MdHeading[];
  export const html: string;
  export const ast: MdRoot;
}
declare module "*.mdx" {
  import type { MdHeading, TocLink } from "hamur/markdown";
  const MDXContent: import("preact").FunctionComponent<{ components?: import("mdx/types").MDXComponents }>;
  export default MDXContent;
  export const frontmatter: Record<string, unknown>;
  export const markdownPage: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] };
}
