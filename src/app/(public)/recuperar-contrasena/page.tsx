import { publicMetadata } from "@/lib/metadata";
import { ForgotPasswordClient } from "./forgot-password-client";

export const metadata = publicMetadata({
  title: "Recuperar contraseña",
  description:
    "Recupera el acceso a tu cuenta de Respondi. Te enviamos un código al correo para restablecer tu contraseña.",
  path: "/recuperar-contrasena",
});

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
