import { isNuxtError } from "#app";

export default defineNuxtRouteMiddleware((to) => {
  if (to.path === "/admin" && !useCookie("token").value) return navigateTo("/login");
  if (isNuxtError(useError().value)) return abortNavigation();
});
