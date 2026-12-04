import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "docs-path";
  type Params = { path: string[] };
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["docs-path"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"docs-path">;
  type Errors = {};
  type Matches = readonly [{ name: "docs-path"; params: Params; data: LoaderData<"docs-path"> | undefined }];
}
