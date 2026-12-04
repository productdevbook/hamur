import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "search";
  type Params = {};
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["search"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"search">;
  type Errors = {};
  type Matches = readonly [{ name: "search"; params: Params; data: LoaderData<"search"> | undefined }];
}
