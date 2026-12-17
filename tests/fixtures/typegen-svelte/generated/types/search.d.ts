import type { StandardSchemaV1 } from "hamur/server";
type SchemaInput<Page> = [0] extends [1 & Page] ? unknown : Page extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferInput<S> : unknown;
type SearchInput<Input> = unknown extends Input ? Record<string, unknown> : Input;
declare module "hamur/app" {
  interface HamurSearch {
    "blog-slug": typeof import("../../app/pages/blog/[slug].svelte") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "docs-path": typeof import("../../app/pages/docs/[...path].svelte") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "index": typeof import("../../app/pages/index.svelte") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "posts-id": typeof import("../../app/pages/posts/[id].svelte") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "search": typeof import("../../app/pages/search.svelte") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
  }
  interface HamurSearchInput {
    "blog-slug": SearchInput<SchemaInput<typeof import("../../app/pages/blog/[slug].svelte")>>;
    "docs-path": SearchInput<SchemaInput<typeof import("../../app/pages/docs/[...path].svelte")>>;
    "index": SearchInput<SchemaInput<typeof import("../../app/pages/index.svelte")>>;
    "posts-id": SearchInput<SchemaInput<typeof import("../../app/pages/posts/[id].svelte")>>;
    "search": SearchInput<SchemaInput<typeof import("../../app/pages/search.svelte")>>;
  }
}
