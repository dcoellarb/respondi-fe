"use client";

import { useEffect, useState } from "react";
import { Formik, type FormikHelpers } from "formik";
import { ScrollToError } from "@/hooks/use-scroll-to-error";
import * as Yup from "yup";
import { confirmForgotPassword, forgotPassword } from "@/api/auth";
import { isApiError } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { TextLink } from "@/components/marketing/text-link";
import { captureAnalyticsEvent } from "@/lib/analytics";
import {
  ANALYTICS_EVENTS,
  ANALYTICS_PROPS,
} from "@/lib/analytics-events";
import { authErrorMessage } from "@/lib/auth-messages";

const PAGE_PATH = "/recuperar-contrasena";

type Step = "request" | "confirm" | "done";

/* ------------------------------------------------------------------ */
/*  Step 1 — Request reset code                                       */
/* ------------------------------------------------------------------ */

const requestSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Escribe un correo válido.")
    .required("Escribe un correo válido."),
});

type RequestValues = Yup.InferType<typeof requestSchema>;

function fieldError(
  touched: boolean | undefined,
  error: string | undefined,
) {
  return touched && error ? error : undefined;
}

function RequestCodeForm({
  initialEmail,
  onCodeSent,
}: {
  initialEmail: string;
  onCodeSent: (email: string) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [isGoogleAccount, setIsGoogleAccount] = useState(false);

  async function onSubmit(
    values: RequestValues,
    helpers: FormikHelpers<RequestValues>,
  ) {
    setFormError(null);
    setIsGoogleAccount(false);
    const email = values.email.trim();

    captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_SUBMIT, {
      [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    });

    try {
      await forgotPassword({ email });
      captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_CODE_SENT, {
        [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
      });
      onCodeSent(email);
    } catch (error) {
      captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_FAILED, {
        [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
        [ANALYTICS_PROPS.ERROR_CODE]: isApiError(error)
          ? error.code || String(error.status)
          : "unknown",
      });

      if (
        isApiError(error) &&
        error.code === "FORGOT_PASSWORD_NOT_ALLOWED"
      ) {
        setIsGoogleAccount(true);
      }

      setFormError(authErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-page-title">Recuperar contraseña</h1>
      <p className="text-body text-ink">
        Escribe tu correo electrónico y te enviaremos un código para restablecer
        tu contraseña.
      </p>

      <Formik<RequestValues>
        initialValues={{ email: initialEmail }}
        validationSchema={requestSchema}
        onSubmit={onSubmit}
      >
        {({
          values,
          errors,
          touched,
          handleChange,
          handleBlur,
          handleSubmit,
          isSubmitting,
          submitCount,
        }) => (
            <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              <ScrollToError submitCount={submitCount} errors={errors} />
              <TextField
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                enterKeyHint="done"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                error={fieldError(touched.email, errors.email)}
                disabled={isSubmitting}
                required
                example="maria@micorreo.com"
              />

              {formError ? (
                <p role="alert" className="form-error text-label font-semibold">
                  {formError}
                </p>
              ) : null}

              {isGoogleAccount ? (
                <TextLink href="/iniciar-sesion">
                  Iniciar sesión con Google
                </TextLink>
              ) : null}

              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Enviando…" : "Enviar código"}
              </Button>
            </form>
          )}
      </Formik>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Step 2 — Confirm new password                                      */
/* ------------------------------------------------------------------ */

const confirmSchema = Yup.object({
  confirmationCode: Yup.string()
    .trim()
    .required("Escribe el código de verificación."),
  newPassword: Yup.string()
    .required("Escribe tu nueva contraseña.")
    .min(8, "Usa al menos 8 caracteres.")
    .matches(/[a-z]/, "Incluye al menos una minúscula.")
    .matches(/[A-Z]/, "Incluye al menos una mayúscula.")
    .matches(/\d/, "Incluye al menos un número.")
    .matches(/[^A-Za-z0-9]/, "Incluye al menos un símbolo."),
});

type ConfirmValues = Yup.InferType<typeof confirmSchema>;

function ConfirmResetForm({
  email,
  onDone,
  onResend,
}: {
  email: string;
  onDone: () => void;
  onResend: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  async function handleResend() {
    setResending(true);
    setResendSuccess(false);
    try {
      await forgotPassword({ email });
      setResendSuccess(true);
      onResend();
    } catch {
      // silent — the endpoint always returns 200 for valid flows
    } finally {
      setResending(false);
    }
  }

  async function onSubmit(
    values: ConfirmValues,
    helpers: FormikHelpers<ConfirmValues>,
  ) {
    setFormError(null);

    captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_CONFIRM_SUBMIT, {
      [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    });

    try {
      await confirmForgotPassword({
        email,
        confirmationCode: values.confirmationCode.trim(),
        newPassword: values.newPassword,
      });
      captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_COMPLETED, {
        [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
      });
      onDone();
    } catch (error) {
      captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_CONFIRM_FAILED, {
        [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
        [ANALYTICS_PROPS.ERROR_CODE]: isApiError(error)
          ? error.code || String(error.status)
          : "unknown",
      });
      setFormError(authErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-page-title">Nueva contraseña</h1>
      <p className="text-body text-ink">
        Enviamos un código de verificación a{" "}
        <strong className="font-semibold">{email}</strong>. Escríbelo abajo
        junto con tu nueva contraseña.
      </p>

      <Formik<ConfirmValues>
        initialValues={{ confirmationCode: "", newPassword: "" }}
        validationSchema={confirmSchema}
        onSubmit={onSubmit}
      >
        {({
          values,
          errors,
          touched,
          handleChange,
          handleBlur,
          handleSubmit,
          isSubmitting,
          submitCount,
        }) => (
            <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              <ScrollToError submitCount={submitCount} errors={errors} />
              <TextField
                label="Correo electrónico"
                name="email"
                type="email"
                value={email}
                disabled
                readOnly
              />

              <TextField
                label="Código de verificación"
                name="confirmationCode"
                type="text"
                autoComplete="one-time-code"
                enterKeyHint="next"
                value={values.confirmationCode}
                onChange={handleChange}
                onBlur={handleBlur}
                error={fieldError(
                  touched.confirmationCode,
                  errors.confirmationCode,
                )}
                disabled={isSubmitting}
                required
                example="123456"
              />

              <TextField
                label="Nueva contraseña"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                enterKeyHint="done"
                value={values.newPassword}
                onChange={handleChange}
                onBlur={handleBlur}
                hint="Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo."
                error={fieldError(touched.newPassword, errors.newPassword)}
                disabled={isSubmitting}
                required
                example="MiClave#2024"
              />

              {formError ? (
                <p role="alert" className="form-error text-label font-semibold">
                  {formError}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4">
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Guardando…" : "Restablecer contraseña"}
                </Button>

                <button
                  type="button"
                  className="text-label font-semibold text-brand underline underline-offset-4 disabled:opacity-50"
                  disabled={resending || isSubmitting}
                  onClick={() => {
                    void handleResend();
                  }}
                >
                  {resending ? "Reenviando…" : "Reenviar código"}
                </button>
              </div>

              {resendSuccess ? (
                <p className="text-label text-success font-semibold">
                  Código reenviado. Revisa tu correo.
                </p>
              ) : null}
            </form>
          )}
      </Formik>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Step 3 — Success                                                   */
/* ------------------------------------------------------------------ */

function SuccessMessage() {
  return (
    <>
      <h1 className="text-page-title">¡Contraseña restablecida!</h1>
      <p className="text-body text-ink">
        Tu contraseña ha sido cambiada. Ya puedes iniciar sesión con tu nueva
        contraseña.
      </p>
      <TextLink href="/iniciar-sesion" className="w-fit">
        Iniciar sesión
      </TextLink>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Orchestrator                                                       */
/* ------------------------------------------------------------------ */

export function ForgotPasswordClient() {
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");

  useEffect(() => {
    captureAnalyticsEvent(ANALYTICS_EVENTS.FORGOT_PASSWORD_PAGE_VIEW, {
      [ANALYTICS_PROPS.PAGE_PATH]: PAGE_PATH,
    });
  }, []);

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-6">
      <Breadcrumbs
        items={[
          { name: "Iniciar sesión", path: "/iniciar-sesion" },
          { name: "Recuperar contraseña", path: PAGE_PATH },
        ]}
      />

      {step === "request" ? (
        <RequestCodeForm
          initialEmail={email}
          onCodeSent={(submittedEmail) => {
            setEmail(submittedEmail);
            setStep("confirm");
          }}
        />
      ) : null}

      {step === "confirm" ? (
        <ConfirmResetForm
          email={email}
          onDone={() => setStep("done")}
          onResend={() => {
            /* resend handled inside ConfirmResetForm */
          }}
        />
      ) : null}

      {step === "done" ? <SuccessMessage /> : null}

      {step !== "done" ? (
        <p className="text-body text-muted">
          ¿Recordaste tu contraseña?{" "}
          <TextLink href="/iniciar-sesion">Iniciar sesión</TextLink>
        </p>
      ) : null}
    </article>
  );
}
