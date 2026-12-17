import type { StandardSchemaV1 } from "hamur/server";
type SchemaInput<Page> = [0] extends [1 & Page] ? unknown : Page extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferInput<S> : unknown;
type SearchInput<Input> = unknown extends Input ? Record<string, unknown> : Input;
declare module "hamur/app" {
  interface HamurSearch {
    "index": typeof import("../../app/pages/index") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
  }
  interface HamurSearchInput {
    "index": SearchInput<SchemaInput<typeof import("../../app/pages/index")>>;
  }
}
