import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "index";
  type Params = {};
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["index"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"index">;
  type Errors = {};
  type Matches = readonly [{ name: "index"; params: Params; data: LoaderData<"index"> | undefined }];
}
