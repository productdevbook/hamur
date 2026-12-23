import type { DataOf } from "hamur/app";
export declare namespace Route {
  type Name = "posts-id";
  type Params = { id: string };
  type Errors = {};
  type Matches = readonly [{ name: "posts-id"; params: Params; data: DataOf<typeof import("../[id].svelte").reads> | undefined }];
}
