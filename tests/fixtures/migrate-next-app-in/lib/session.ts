import { redirect } from "next/navigation";

export function requireUser(user: string | undefined): string {
  if (!user) redirect("/about");
  return user;
}
