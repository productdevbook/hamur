import type { LoadContext as BaseLoadContext, LoaderData, HamurSearch } from "hamur/app";
export declare namespace Route {
  type Name = "blog-slug";
  type Params = { slug: string };
  type ParentData = undefined;
  interface LoadContext extends Omit<BaseLoadContext, "params" | "search" | "parent"> {
    params: Params;
    search: HamurSearch["blog-slug"];
    parent(): Promise<ParentData>;
  }
  type Load<T = unknown> = (ctx: LoadContext) => T | Promise<T>;
  type LoadData = LoaderData<"blog-slug">;
  type Errors = {};
  type Matches = readonly [{ name: "blog-slug"; params: Params; data: LoaderData<"blog-slug"> | undefined }];
}
