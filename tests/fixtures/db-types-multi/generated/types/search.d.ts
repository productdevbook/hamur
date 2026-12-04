import type { StandardSchemaV1 } from "hamur/server";
declare module "hamur/app" {
  interface HamurSearch {
    "index": typeof import("../../app/pages/index") extends { search: infer S extends StandardSchemaV1 } ? StandardSchemaV1.InferOutput<S> : Record<string, string | string[]>;
  }
}
