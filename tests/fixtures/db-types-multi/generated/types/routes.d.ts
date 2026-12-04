export {};
declare module "hamur/app" {
  interface HamurRoutes {
    "index": {};
  }
  interface HamurRoutePaths {
    "index": `/`;
  }
  interface HamurLinkProtocols {
    "http": true;
    "https": true;
    "mailto": true;
    "tel": true;
    "sms": true;
  }
}
