"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useSyncExternalStore } from "react";
import { backTitle, previousHref, previousOutside, recordHref, subscribeNavTrail } from "@/lib/nav-trail";
import styles from "./AppShell.module.css";

type Crumb = { href?: string; label: string };

function crumbsFor(pathname: string, edgeId: string | null): Crumb[] {
  if (pathname.startsWith("/edges/")) {
    return [
      { href: "/map", label: "Карта" },
      { label: "Зависимость" },
    ];
  }
  if (pathname.startsWith("/traces/")) {
    if (edgeId) {
      return [
        { href: "/map", label: "Карта" },
        { href: `/edges/${edgeId}`, label: "Зависимость" },
        { label: "Трасса" },
      ];
    }
    return [
      { href: "/search", label: "Трассы" },
      { label: "Трасса" },
    ];
  }
  if (pathname.startsWith("/users/new")) {
    return [
      { href: "/users", label: "Пользователи" },
      { label: "Приглашение" },
    ];
  }
  if (pathname.startsWith("/users/") && pathname !== "/users/") {
    return [
      { href: "/users", label: "Пользователи" },
      { label: "Карточка" },
    ];
  }
  return [];
}

function BreadcrumbNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const href = query ? `${pathname}?${query}` : pathname;
  const edgeId = params.get("edge");
  const fromHistory = useSyncExternalStore(subscribeNavTrail, previousHref, () => null);
  const outsideInvestigations = useSyncExternalStore(
    subscribeNavTrail,
    () => previousOutside("/investigations"),
    () => null,
  );

  useEffect(() => {
    recordHref(href);
  }, [href]);

  const onInvestigations = pathname.startsWith("/investigations");
  const crumbs = onInvestigations ? [] : crumbsFor(pathname, edgeId);
  const parentHref = [...crumbs].reverse().find((crumb) => crumb.href)?.href ?? null;
  const historyBack = fromHistory && fromHistory !== href ? fromHistory : null;
  const backHref = onInvestigations ? outsideInvestigations : (historyBack ?? parentHref);
  if (!backHref && crumbs.length < 2) return null;

  return (
    <nav className={styles.breadcrumbs} aria-label="Хлебные крошки">
      {backHref ? (
        <Link href={backHref} className={styles.crumbBack}>
          ← {backTitle(backHref)}
        </Link>
      ) : null}
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${index}`} className={styles.crumbItem}>
            {index > 0 ? (
              <span className={styles.crumbSep} aria-hidden>
                /
              </span>
            ) : null}
            {last || !crumb.href ? (
              <span className={styles.crumbCurrent} aria-current="page">
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href}>{crumb.label}</Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function Breadcrumbs() {
  return (
    <Suspense fallback={null}>
      <BreadcrumbNav />
    </Suspense>
  );
}
