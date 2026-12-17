import type { StandardSchemaV1 } from "hamur/server";
type SchemaInput<Page> = [0] extends [1 & Page] ? unknown : Page extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferInput<S> : unknown;
type SearchInput<Input> = unknown extends Input ? Record<string, unknown> : Input;
declare module "hamur/app" {
  interface HamurSearch {
    "config": typeof import("../../app/pages/config") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "guarded": typeof import("../../app/pages/guarded") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "index": typeof import("../../app/pages/index") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "runtime": typeof import("../../app/pages/runtime") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
    "spa": typeof import("../../app/pages/spa") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
  }
  interface HamurSearchInput {
    "config": SearchInput<SchemaInput<typeof import("../../app/pages/config")>>;
    "guarded": SearchInput<SchemaInput<typeof import("../../app/pages/guarded")>>;
    "index": SearchInput<SchemaInput<typeof import("../../app/pages/index")>>;
    "runtime": SearchInput<SchemaInput<typeof import("../../app/pages/runtime")>>;
    "spa": SearchInput<SchemaInput<typeof import("../../app/pages/spa")>>;
  }
}
