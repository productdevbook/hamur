import { navigateTo, useCookie, useError } from "@hamur/adapter-vue";
import { abortNavigation, defineRouteMiddleware, isHamurError } from "hamur/app";

export default defineRouteMiddleware((to) => {
  if (to.path === "/admin" && !useCookie("token").value) return navigateTo("/login");
  if (isHamurError(useError().value)) return abortNavigation();
});
