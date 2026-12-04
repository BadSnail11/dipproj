import type { User } from "@/lib/types";
import styles from "./Users.module.css";

const statusClass: Record<User["status"], string> = {
  active: styles.statusActive,
  invited: styles.statusInvited,
  disabled: styles.statusDisabled,
};

const statusLabel: Record<User["status"], string> = {
  active: "активен",
  invited: "приглашён",
  disabled: "отключён",
};

export function UserCard({
  user,
  onOpen,
}: {
  user: User;
  onOpen: (userId: string) => void;
}) {
  return (
    <button
      type="button"
      className={styles.listRow}
      onClick={() => onOpen(user.id)}
    >
      <div className={styles.listMain}>
        <span className={styles.listName}>{user.name || "Без имени"}</span>
        <span className={styles.meta}>{user.email}</span>
      </div>
      <div className={styles.listMeta}>
        <span className={styles.chip}>{user.role}</span>
        <span className={`${styles.chip} ${statusClass[user.status]}`}>
          {statusLabel[user.status]}
        </span>
      </div>
    </button>
  );
}
