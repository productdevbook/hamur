export {};
declare module "hamur/app" {
  interface HamurLoaders {
    "config": Awaited<ReturnType<typeof import("../../app/pages/config.load")["load"]>>;
  }
}
