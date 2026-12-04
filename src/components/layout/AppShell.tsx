"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { canManageUsers, clearSession, getSession, getViolations } from "@/lib/api/client";
import type { SessionUser } from "@/lib/types";
import { Button } from "../ui/Button";
import { Breadcrumbs } from "./Breadcrumbs";
import { RoleBadge } from "./RoleBadge";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./AppShell.module.css";

const NAV_KEY = "depmap-nav-expanded";

type NavLink = {
  href: string;
  label: string;
  match: (pathname: string) => boolean;
};

type NavGroup = { id: string; label: string; links: NavLink[] };

const navGroups: NavGroup[] = [
  {
    id: "work",
    label: "Работа",
    links: [
      {
        href: "/map",
        label: "Карта",
        match: (pathname) =>
          pathname.startsWith("/map") || pathname.startsWith("/edges"),
      },
      {
        href: "/violations",
        label: "Нарушения",
        match: (pathname) => pathname.startsWith("/violations"),
      },
      {
        href: "/investigations",
        label: "Расследования",
        match: (pathname) => pathname.startsWith("/investigations"),
      },
    ],
  },
  {
    id: "analysis",
    label: "Анализ",
    links: [
      {
        href: "/search",
        label: "Трассы",
        match: (pathname) =>
          pathname.startsWith("/search") || pathname.startsWith("/traces"),
      },
      {
        href: "/operations",
        label: "Сервисы",
        match: (pathname) => pathname.startsWith("/operations"),
      },
      {
        href: "/compare",
        label: "Сравнение",
        match: (pathname) => pathname.startsWith("/compare"),
      },
    ],
  },
  {
    id: "stand",
    label: "Стенд",
    links: [
      {
        href: "/config",
        label: "Конфигурация",
        match: (pathname) =>
          pathname.startsWith("/config") || pathname.startsWith("/thresholds"),
      },
    ],
  },
];

const usersLink: NavLink = {
  href: "/users",
  label: "Пользователи",
  match: (pathname) => pathname.startsWith("/users"),
};

function NavIcon({ href }: { href: string }) {
  const props = {
    className: styles.navIcon,
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (href === "/map") {
    return (
      <svg {...props}>
        <circle cx="6" cy="7" r="2.2" />
        <circle cx="17" cy="6.5" r="2.2" />
        <circle cx="12" cy="17" r="2.2" />
        <path d="M8 8.2 10.5 15.1M15.1 8 13.3 15" />
      </svg>
    );
  }
  if (href === "/violations") {
    return (
      <svg {...props}>
        <path d="M12 4 3.8 19h16.4L12 4z" />
        <path d="M12 10v4M12 16.6h.01" />
      </svg>
    );
  }
  if (href === "/investigations") {
    return (
      <svg {...props}>
        <rect x="6" y="3.5" width="12" height="17" rx="1.5" />
        <path d="M9 3.5h6V6H9zM9 11h6M9 15h4" />
      </svg>
    );
  }
  if (href === "/search") {
    return (
      <svg {...props}>
        <path d="M4 7h9M7 12h13M5 17h8" />
      </svg>
    );
  }
  if (href === "/operations") {
    return (
      <svg {...props}>
        <rect x="4" y="4" width="7" height="7" rx="1.2" />
        <rect x="13" y="4" width="7" height="7" rx="1.2" />
        <rect x="4" y="13" width="7" height="7" rx="1.2" />
        <rect x="13" y="13" width="7" height="7" rx="1.2" />
      </svg>
    );
  }
  if (href === "/compare") {
    return (
      <svg {...props}>
        <rect x="4" y="5" width="16" height="14" rx="1.5" />
        <path d="M12 5v14" />
      </svg>
    );
  }
  if (href === "/users") {
    return (
      <svg {...props}>
        <circle cx="9" cy="9" r="2.4" />
        <circle cx="16" cy="10" r="2" />
        <path d="M4.6 18.2c.6-2.5 2.4-3.7 4.4-3.7s3.8 1.2 4.4 3.7M13.8 14.7c.8-.4 1.6-.6 2.5-.6 1.7 0 3 .8 3.6 2.6" />
      </svg>
    );
  }
  if (href === "/account") {
    return (
      <svg {...props}>
        <circle cx="12" cy="8" r="3" />
        <path d="M5.5 19c1.1-3 3.2-4.5 6.5-4.5s5.4 1.5 6.5 4.5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M4 8h16M4 16h16" />
      <circle cx="9" cy="8" r="2.1" />
      <circle cx="15" cy="16" r="2.1" />
    </svg>
  );
}

function isFillPath(pathname: string) {
  return (
    pathname.startsWith("/map") ||
    pathname.startsWith("/edges") ||
    pathname.startsWith("/compare") ||
    pathname.startsWith("/config") ||
    pathname.startsWith("/traces") ||
    pathname.startsWith("/search") ||
    pathname.startsWith("/operations") ||
    pathname.startsWith("/violations") ||
    pathname.startsWith("/investigations")
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [violationCount, setViolationCount] = useState(0);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const session = getSession();
    setUser(session);
    setReady(true);
    if (!session) {
      router.replace("/login");
      return;
    }
    if (pathname.startsWith("/users") && !canManageUsers(session.role)) {
      router.replace("/map");
    }
  }, [router, pathname]);

  useEffect(() => {
    setViolationCount(getViolations().length);
  }, [pathname]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    function sync() {
      const stored = window.localStorage.getItem(NAV_KEY) === "1";
      setExpanded(stored && !mq.matches);
    }
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(max-width: 900px)").matches) setExpanded(false);
  }, [pathname]);

  function toggleNav() {
    setExpanded((current) => {
      const next = !current;
      window.localStorage.setItem(NAV_KEY, next ? "1" : "0");
      return next;
    });
  }

  const groups = useMemo(() => {
    return navGroups.map((group) => {
      if (group.id !== "stand" || !user || !canManageUsers(user.role)) {
        return group;
      }
      return { ...group, links: [...group.links, usersLink] };
    });
  }, [user]);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const active = el.querySelector("[aria-current='page']") as HTMLElement | null;
    active?.scrollIntoView({ block: "nearest" });
  }, [pathname, groups]);

  if (!ready) {
    return <div className={styles.content}>Загрузка…</div>;
  }

  if (!user) {
    return null;
  }

  if (pathname.startsWith("/users") && !canManageUsers(user.role)) {
    return null;
  }

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar}${expanded ? ` ${styles.sidebarExpanded}` : ""}`}>
        <div className={styles.brandBar}>
          <Link href="/map" className={styles.brand} title="DepMap — навигатор зависимостей">
            <span className={styles.brandText}>DepMap</span>
          </Link>
        </div>
        <nav ref={navRef} className={styles.nav} aria-label="Основная навигация">
          {groups.map((group) => (
            <div key={group.id} className={styles.navGroup} role="group" aria-label={group.label}>
              <div className={styles.navLabel}>{group.label}</div>
              {group.links.map((link) => {
                const active = link.match(pathname);
                const count = link.href === "/violations" ? violationCount : 0;
                const name = count > 0 ? `${link.label}, ${count}` : link.label;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={active ? styles.aActive : undefined}
                    aria-current={active ? "page" : undefined}
                    aria-label={name}
                    title={name}
                  >
                    <NavIcon href={link.href} />
                    <span className={styles.linkText}>{link.label}</span>
                    {count > 0 ? <span className={styles.navCount}>{count}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className={styles.sideFoot}>
          <ThemeToggle />
          <div className={styles.sideUser}>
            <Link
              href="/account"
              className={`${styles.userText}${
                pathname.startsWith("/account") ? ` ${styles.userTextOn}` : ""
              }`}
              title={`${user.name} · ${user.email}`}
              aria-label={user.name}
              aria-current={pathname.startsWith("/account") ? "page" : undefined}
            >
              <NavIcon href="/account" />
              <span className={styles.userName}>{user.name}</span>
              <RoleBadge role={user.role} />
            </Link>
          </div>
          <Button
            className={styles.logoutBtn}
            variant="ghost"
            type="button"
            title="Выйти"
            aria-label="Выйти"
            onClick={() => {
              clearSession();
              router.push("/login");
            }}
          >
            <svg
              className={styles.navIcon}
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M10 7V5H5v14h5v-2" />
              <path d="M10 12h9M16 8.5 19.5 12 16 15.5" />
            </svg>
            <span className={styles.logoutLabel}>Выйти</span>
          </Button>
        </div>
      </aside>
      <button
        type="button"
        className={styles.navToggle}
        aria-expanded={expanded}
        aria-label={expanded ? "Свернуть меню" : "Развернуть меню"}
        title={expanded ? "Свернуть меню" : "Развернуть меню"}
        onClick={toggleNav}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {expanded ? <path d="M14 6 8 12l6 6" /> : <path d="M10 6l6 6-6 6" />}
        </svg>
      </button>
      <button
        type="button"
        className={styles.backdrop}
        aria-label="Свернуть меню"
        tabIndex={expanded ? 0 : -1}
        onClick={toggleNav}
      />
      <div className={styles.workspace}>
        <Breadcrumbs />
        <main
          className={`${styles.content} ${
            isFillPath(pathname) ? styles.contentFill : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.authLayout}>
      <div className={styles.authCard}>
        <h1 style={{ marginBottom: "0.25rem" }}>DepMap</h1>
        <p>{title}</p>
        {children}
      </div>
    </div>
  );
}

export { styles as shellStyles };
