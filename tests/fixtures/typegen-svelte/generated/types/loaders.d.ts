export {};
declare module "hamur/app" {
  interface HamurLoaders {
    "blog-slug": Awaited<ReturnType<typeof import("../../app/pages/blog/[slug].load")["load"]>>;
    "posts-id": Awaited<ReturnType<typeof import("../../app/pages/posts/[id].load")["load"]>>;
  }
}
