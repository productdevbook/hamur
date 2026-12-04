declare module "*.md" {
  import type { MarkdownDocument, MdHeading, MdRoot } from "hamur/markdown";
  const document: MarkdownDocument & { html: string };
  export default document;
  export const frontmatter: Record<string, unknown>;
  export const headings: MdHeading[];
  export const html: string;
  export const ast: MdRoot;
}
