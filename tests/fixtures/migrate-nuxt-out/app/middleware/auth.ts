import { navigateTo } from "@hamur/adapter-vue";
import { abortNavigation, defineRouteMiddleware, isHamurError, useCookie } from "hamur/app";

export default defineRouteMiddleware((to, _from, { app }) => {
  if (to.path === "/admin" && !useCookie("token", { app }).get()) return navigateTo("/login");
  if (isHamurError(useError().value)) return abortNavigation();
});
