import { redirect } from "next/navigation";

/** Старый URL — редирект в конфигурацию */
export default function ThresholdsRedirect() {
  redirect("/config");
}
