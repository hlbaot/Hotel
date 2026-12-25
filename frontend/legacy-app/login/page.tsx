import { Suspense } from "react";
import { LoginView } from "../../views/Login/LoginView";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginView />
    </Suspense>
  );
}
