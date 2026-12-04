import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DepMap",
  description:
    "Веб-приложение анализа сетевых зависимостей микросервисов",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
