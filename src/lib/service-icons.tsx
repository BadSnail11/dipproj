import type { ServiceIconId } from "./types";

export const SERVICE_ICON_OPTIONS: {
  id: ServiceIconId;
  title: string;
}[] = [
  { id: "default", title: "По умолчанию" },
  { id: "gateway", title: "Gateway" },
  { id: "orders", title: "Заказы" },
  { id: "payment", title: "Оплата" },
  { id: "inventory", title: "Склад" },
  { id: "server", title: "Сервер" },
  { id: "database", title: "БД" },
  { id: "api", title: "API" },
  { id: "cache", title: "Кэш" },
  { id: "queue", title: "Очередь" },
];

/** Простые SVG-глифы для узнаваемости узлов */
export function ServiceIcon({
  id,
  size = 18,
  color = "currentColor",
}: {
  id?: ServiceIconId;
  size?: number;
  color?: string;
}) {
  const icon = id ?? "default";
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (icon) {
    case "gateway":
      return (
        <svg {...common}>
          <path d="M4 12h16" />
          <path d="M12 4v16" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "orders":
      return (
        <svg {...common}>
          <path d="M6 7h12l-1 12H7L6 7z" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case "payment":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M3 10h18" />
          <path d="M7 15h4" />
        </svg>
      );
    case "inventory":
      return (
        <svg {...common}>
          <path d="M3 8l9-4 9 4-9 4-9-4z" />
          <path d="M3 8v8l9 4 9-4V8" />
          <path d="M12 12v8" />
        </svg>
      );
    case "server":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="6" rx="1.5" />
          <rect x="4" y="14" width="16" height="6" rx="1.5" />
          <circle cx="8" cy="7" r="1" fill={color} stroke="none" />
          <circle cx="8" cy="17" r="1" fill={color} stroke="none" />
        </svg>
      );
    case "database":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
        </svg>
      );
    case "api":
      return (
        <svg {...common}>
          <path d="M8 8h8v8H8z" />
          <path d="M4 12h4M16 12h4M12 4v4M12 16v4" />
        </svg>
      );
    case "cache":
      return (
        <svg {...common}>
          <path d="M12 3v4" />
          <path d="M12 17v4" />
          <path d="M5 7l2.5 2.5" />
          <path d="M16.5 14.5L19 17" />
          <circle cx="12" cy="12" r="4" />
        </svg>
      );
    case "queue":
      return (
        <svg {...common}>
          <path d="M4 7h12" />
          <path d="M4 12h12" />
          <path d="M4 17h12" />
          <path d="M18 7l2 2-2 2" />
          <path d="M18 15l2 2-2 2" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="5" y="5" width="14" height="14" rx="3" />
          <path d="M9 12h6" />
        </svg>
      );
  }
}

export function displayName(node: { name: string; label?: string }): string {
  return node.label?.trim() || node.name;
}
