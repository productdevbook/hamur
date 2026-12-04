import type {} from "hamur/app";
type PublicRuntimeConfig = {
  apiBase: string;
  features: Array<string>;
  theme: {
    color: string;
  };
  title: string;
};
type RuntimeConfig = {
  secret: string;
  apiSecret: string;
  retries: number;
} & { public: PublicRuntimeConfig };
declare module "hamur/app" {
  interface HamurPublicRuntimeConfig extends PublicRuntimeConfig {}
  interface HamurRuntimeConfig extends RuntimeConfig {}
}
export {};
