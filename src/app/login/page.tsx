import { AuthLayout } from "@/components/layout/AppShell";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout title="Вход в систему">
      <LoginForm />
    </AuthLayout>
  );
}
