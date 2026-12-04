import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "guarded";
  type Params = {};
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["guarded"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"guarded">;
  type Errors = {};
  type Matches = readonly [{ name: "guarded"; params: Params; data: LoaderData<"guarded"> | undefined }];
}
