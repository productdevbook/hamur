import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "posts-id";
  type Params = { id: string };
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["posts-id"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"posts-id">;
  type Errors = {};
  type Matches = readonly [{ name: "posts-id"; params: Params; data: LoaderData<"posts-id"> | undefined }];
}
