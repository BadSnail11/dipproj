import type { Role } from "@/lib/types";
import styles from "./AppShell.module.css";

const labels: Record<Role, string> = {
  viewer: "viewer",
  analyst: "analyst",
  admin: "admin",
};

export function RoleBadge({ role }: { role: Role }) {
  return <span className={styles.badge}>{labels[role]}</span>;
}
