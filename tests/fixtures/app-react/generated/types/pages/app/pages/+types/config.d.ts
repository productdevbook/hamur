import type { DataOf } from "hamur/app";
export declare namespace Route {
  type Name = "config";
  type Params = {};
  type Errors = {};
  type Matches = readonly [{ name: "config"; params: Params; data: DataOf<typeof import("../config.tsx").reads> | undefined }];
}
