import type { DataOf } from "hamur/app";
export declare namespace Route {
  type Name = "blog-slug";
  type Params = { slug: string };
  type Errors = {};
  type Matches = readonly [{ name: "blog-slug"; params: Params; data: DataOf<typeof import("../[slug].svelte").reads> | undefined }];
}
