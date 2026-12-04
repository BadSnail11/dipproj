import { redirect } from "next/navigation";

/** Invite создаётся в модалке на /users */
export default function NewUserPage() {
  redirect("/users");
}
