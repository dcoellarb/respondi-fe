"use client";

import { Formik, type FormikHelpers } from "formik";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import * as Yup from "yup";
import { useAccount, usePatchAccount, usePutAccount } from "@/api/hooks";
import { readAuthSession } from "@/api/session";
import type { Profile, ProfilePatch, ProfileWrite } from "@/api/types";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountNav } from "@/components/account/account-nav";
import { FormFooter } from "@/components/account/form-footer";
import { SectionHeader } from "@/components/account/section-header";
import { OnboardingProgress } from "@/components/account/onboarding-progress";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SkeletonForm } from "@/components/ui/skeleton";
import { PhoneField } from "@/components/ui/phone-field";
import { TextField } from "@/components/ui/text-field";
import {
  trackAccountSectionSaveFailed,
  trackAccountSectionSaveSuccess,
} from "@/lib/account-analytics";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { accountErrorMessage } from "@/lib/account-messages";
import { isApiError } from "@/api/errors";
import {
  editableFiscalCountry,
  editableFiscalId,
  FISCAL_COUNTRIES,
  FISCAL_MESSAGES,
  isValidFiscalId,
  type FiscalCountry,
} from "@/lib/fiscal";
import { nextOnboardingSection } from "@/lib/onboarding";
import { cn } from "@/lib/cn";
import { isE164Phone, normalizePhone } from "@/lib/phone";
import { useDraft, DraftSync } from "@/hooks/use-draft";
import { ScrollToError } from "@/hooks/use-scroll-to-error";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";

function UnsavedGuard({ dirty, isSubmitting }: { dirty: boolean; isSubmitting: boolean }) {
  useUnsavedChangesWarning(dirty && !isSubmitting);
  return null;
}

const negocioNav = accountNav.find((item) => item.href === "/cuenta/negocio")!;

const PHONE_HINT = "Escribe un número de teléfono válido.";

type ReplyLanguage = Profile["replyLanguage"];

/** Order shown in the selector; "auto" is the default for every account. */
const REPLY_LANGUAGES: { value: ReplyLanguage; label: string }[] = [
  { value: "auto", label: "Automático (el idioma del cliente)" },
  { value: "es", label: "Español" },
  { value: "en", label: "Inglés" },
];

type BusinessFormValues = {
  businessName: string;
  phone: string;
  replyLanguage: ReplyLanguage;
  contactName: string;
  contactPhone: string;
  fiscalCountry: FiscalCountry;
  fiscalId: string;
};

const phoneRequired = Yup.string()
  .trim()
  .required("Escribe el WhatsApp del negocio.")
  .test("e164", PHONE_HINT, (value) => Boolean(value && isE164Phone(value)));

const contactPhoneRequired = Yup.string()
  .trim()
  .required("Escribe el teléfono de contacto.")
  .test("e164", PHONE_HINT, (value) => Boolean(value && isE164Phone(value)));

const businessSchema = Yup.object({
  businessName: Yup.string()
    .trim()
    .required("Escribe el nombre del negocio.")
    .max(120, "Máximo 120 caracteres."),
  phone: phoneRequired,
  replyLanguage: Yup.string()
    .required("Elige el idioma de las respuestas.")
    .oneOf(
      REPLY_LANGUAGES.map((language) => language.value),
      "Elige el idioma de las respuestas.",
    ),
  contactName: Yup.string()
    .trim()
    .required("Escribe el nombre de contacto.")
    .max(120, "Máximo 120 caracteres."),
  contactPhone: contactPhoneRequired,
  fiscalCountry: Yup.string()
    .required(FISCAL_MESSAGES.requiredCountry)
    .oneOf(
      FISCAL_COUNTRIES.map((c) => c.code),
      FISCAL_MESSAGES.unsupportedCountry,
    ),
  fiscalId: Yup.string()
    .trim()
    .required(FISCAL_MESSAGES.requiredId)
    .matches(/^\d+$/, "Usa solo números, sin guiones ni espacios.")
    .test(
      "length",
      "Debe tener 10 dígitos (cédula) o 13 dígitos (RUC).",
      (value) => !value || value.length === 10 || value.length === 13,
    )
    .test("fiscal-id", FISCAL_MESSAGES.invalidId, function (value) {
      if (!value) return true;
      return isValidFiscalId(this.parent.fiscalCountry, value);
    }),
});

type FiscalField = "fiscalCountry" | "fiscalId";

/** Maps fiscal-data errors from PUT/PATCH /account onto the form fields. */
function fiscalFieldErrors(
  error: unknown,
): Partial<Record<FiscalField, string>> | null {
  if (!isApiError(error)) return null;
  switch (error.code) {
    case "INVALID_FISCAL_ID":
      return { fiscalId: FISCAL_MESSAGES.invalidId };
    case "UNSUPPORTED_FISCAL_COUNTRY":
      return { fiscalCountry: FISCAL_MESSAGES.unsupportedCountry };
    case "MISSING_REQUIRED_FIELDS": {
      const missing = error.missingFields ?? [];
      const errors: Partial<Record<FiscalField, string>> = {};
      if (missing.includes("fiscalId")) errors.fiscalId = FISCAL_MESSAGES.requiredId;
      if (missing.includes("fiscalCountry")) {
        errors.fiscalCountry = FISCAL_MESSAGES.requiredCountry;
      }
      return Object.keys(errors).length > 0 ? errors : null;
    }
    default:
      return null;
  }
}

function valuesFromProfile(
  profile: Profile | null | undefined,
  fallbackContactName: string,
): BusinessFormValues {
  if (!profile) {
    return {
      businessName: "",
      phone: "",
      replyLanguage: "auto",
      contactName: fallbackContactName,
      contactPhone: "",
      fiscalCountry: editableFiscalCountry(null),
      fiscalId: "",
    };
  }

  return {
    businessName: profile.businessName,
    phone: profile.phone,
    replyLanguage: profile.replyLanguage ?? "auto",
    contactName: profile.contactName,
    contactPhone: profile.contactPhone ?? "",
    fiscalCountry: editableFiscalCountry(profile.fiscalCountry),
    // Legacy accounts carry a "PENDIENTE" placeholder: show it empty so the
    // required validation forces the user to fill it before saving.
    fiscalId: editableFiscalId(profile.fiscalId),
  };
}

function toContactFields(values: BusinessFormValues): ProfilePatch {
  return {
    businessName: values.businessName.trim(),
    phone: normalizePhone(values.phone)!,
    replyLanguage: values.replyLanguage,
    contactName: values.contactName.trim(),
    contactPhone: normalizePhone(values.contactPhone),
    fiscalCountry: values.fiscalCountry,
    fiscalId: values.fiscalId.trim(),
  };
}

/** First profile create: hours live on Direcciones; default mode leaves hours empty. */
function toCreateProfile(values: BusinessFormValues): ProfileWrite {
  const fields = toContactFields(values);
  return {
    businessName: fields.businessName!,
    phone: fields.phone!,
    replyLanguage: values.replyLanguage,
    contactName: fields.contactName!,
    contactPhone: fields.contactPhone,
    fiscalCountry: values.fiscalCountry,
    fiscalId: values.fiscalId.trim(),
    scheduleMode: "per_address",
    hours: [],
  };
}

function showError(
  submitCount: number,
  touched: boolean | undefined,
  error: string | undefined,
) {
  return (submitCount > 0 || touched) && error ? error : undefined;
}

function sessionContactName() {
  const user = readAuthSession()?.user;
  if (!user) return "";
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
}

function sessionEmail() {
  return readAuthSession()?.user?.email ?? "";
}

export function BusinessProfilePage() {
  const router = useRouter();
  const account = useAccount();
  const putAccount = usePutAccount();
  const patchAccount = usePatchAccount();
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  /** Counts successful saves so the footer can flash "✓ Guardado". */
  const saveCountRef = useRef(0);
  const [saveCount, setSaveCount] = useState(0);

  const draft = useDraft<BusinessFormValues>("negocio");
  const email = account.data?.email || sessionEmail();
  /** True when the user is creating their profile for the first time. */
  const isNewProfile = !account.data;
  const initialValues = useMemo(() => {
    const base = valuesFromProfile(account.data, sessionContactName());
    const saved = draft.loadDraft();
    return saved ? { ...base, ...saved } : base;
  }, [account.data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function onSubmit(
    values: BusinessFormValues,
    helpers: FormikHelpers<BusinessFormValues>,
  ) {
    setFormError(null);
    setSavedMessage(null);

    const phone = normalizePhone(values.phone);
    const contactPhone = normalizePhone(values.contactPhone);
    if (!phone || !contactPhone) {
      helpers.setSubmitting(false);
      return;
    }

    const normalized: BusinessFormValues = {
      ...values,
      businessName: values.businessName.trim(),
      phone,
      contactName: values.contactName.trim(),
      contactPhone,
      fiscalId: values.fiscalId.trim(),
    };
    helpers.setValues(normalized);

    try {
      const wasCreating = !account.data;
      if (account.data) {
        await patchAccount.mutateAsync(toContactFields(normalized));
      } else {
        await putAccount.mutateAsync(toCreateProfile(normalized));
      }
      trackAccountSectionSaveSuccess(ANALYTICS_SECTIONS.NEGOCIO, {
        pagePath: "/cuenta/negocio",
      });
      draft.clearDraft();

      if (wasCreating) {
        // Wizard mode — advance to the next onboarding section.
        const next = nextOnboardingSection("negocio");
        router.push(next?.href ?? "/cuenta");
      } else {
        // Edit mode — stay on page, show saved indicator.
        saveCountRef.current += 1;
        setSaveCount(saveCountRef.current);
        helpers.setSubmitting(false);
      }
    } catch (error) {
      trackAccountSectionSaveFailed(
        ANALYTICS_SECTIONS.NEGOCIO,
        error,
        "/cuenta/negocio",
      );
      const fieldErrors = fiscalFieldErrors(error);
      if (fieldErrors) {
        for (const [field, message] of Object.entries(fieldErrors)) {
          helpers.setFieldTouched(field, true, false);
          helpers.setFieldError(field, message);
        }
      }
      setFormError(accountErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  if (account.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <AccountSectionAnalytics section={ANALYTICS_SECTIONS.NEGOCIO} />
        <SkeletonForm fields={7} />
      </div>
    );
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{negocioNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
        <Button type="button" onClick={() => void account.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.NEGOCIO} />
      <SectionHeader title={negocioNav.label}>
        <p className="max-w-xl text-body text-muted">{negocioNav.description}</p>
      </SectionHeader>
      <OnboardingProgress currentSection="negocio" isCreating={isNewProfile} />

      {isNewProfile ? (
        <Callout>
          Completa estos datos para que Respondi pueda atender a tus clientes.
          El correo de la cuenta no se puede cambiar aquí. Los horarios se
          configuran en Direcciones y horarios.
        </Callout>
      ) : null}

      <Formik<BusinessFormValues>
        initialValues={initialValues}
        enableReinitialize
        validationSchema={businessSchema}
        validateOnBlur
        validateOnChange={false}
        onSubmit={onSubmit}
      >
        {({
          values,
          errors,
          touched,
          dirty,
          handleChange,
          handleBlur,
          handleSubmit,
          setFieldValue,
          isSubmitting,
          isValid,
          submitCount,
        }) => {
          const showFormValidationError = submitCount > 0 && !isValid;

          return (
            <form
              className="flex flex-col gap-4"
              onSubmit={handleSubmit}
              noValidate
            >
              <UnsavedGuard dirty={dirty} isSubmitting={isSubmitting} />
              <DraftSync values={values} dirty={dirty} draftKey="negocio" />
              <ScrollToError submitCount={submitCount} errors={errors} />
              {/* ── Business info (expanded) ── */}
              <details
                open
                className="group/biz rounded-control border border-border bg-surface"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                  <span
                    className="text-meta text-muted transition-transform group-open/biz:rotate-90"
                    aria-hidden
                  >
                    ▸
                  </span>
                  <h2 className="text-section font-semibold text-ink">
                    Información del negocio
                  </h2>
                </summary>
                <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                  <TextField
                    label="Correo de la cuenta"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    readOnly
                    disabled
                    hint="El correo viene de tu registro y no se puede editar."
                  />

                  <TextField
                    label="Nombre del negocio"
                    name="businessName"
                    autoComplete="organization"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    value={values.businessName}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={showError(
                      submitCount,
                      touched.businessName,
                      errors.businessName,
                    )}
                    disabled={isSubmitting}
                    maxLength={120}
                    required
                    example="Café Don Pepe"
                  />

                  <PhoneField
                    label="WhatsApp del negocio"
                    name="phone"
                    value={values.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    hint="Se usa para reconocer mensajes entrantes."
                    error={showError(submitCount, touched.phone, errors.phone)}
                    disabled={isSubmitting}
                    required
                    example="991234567"
                  />

                  <ReplyLanguageSelect
                    value={values.replyLanguage}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={showError(
                      submitCount,
                      touched.replyLanguage,
                      errors.replyLanguage,
                    )}
                    disabled={isSubmitting}
                  />
                </div>
              </details>

              {/* ── Fiscal data (expanded) ── */}
              <details
                open
                className="group/fiscal rounded-control border border-border bg-surface"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                  <span
                    className="text-meta text-muted transition-transform group-open/fiscal:rotate-90"
                    aria-hidden
                  >
                    ▸
                  </span>
                  <h2 className="text-section font-semibold text-ink">
                    Datos de facturación
                  </h2>
                </summary>
                <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                  <FiscalCountrySelect
                    value={values.fiscalCountry}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={showError(
                      submitCount,
                      touched.fiscalCountry,
                      errors.fiscalCountry,
                    )}
                    disabled={isSubmitting}
                  />

                  <TextField
                    label="RUC o cédula"
                    name="fiscalId"
                    inputMode="numeric"
                    autoComplete="off"
                    enterKeyHint="next"
                    value={values.fiscalId}
                    onChange={(event) =>
                      void setFieldValue(
                        "fiscalId",
                        event.target.value.replace(/\D/g, ""),
                        false,
                      )
                    }
                    onBlur={handleBlur}
                    hint={FISCAL_MESSAGES.idHint}
                    error={showError(
                      submitCount,
                      touched.fiscalId,
                      errors.fiscalId,
                    )}
                    disabled={isSubmitting}
                    maxLength={13}
                    required
                    example="1790012345001"
                  />
                </div>
              </details>

              {/* ── Contact person (expanded) ── */}
              <details
                open
                className="group/contact rounded-control border border-border bg-surface"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                  <span
                    className="text-meta text-muted transition-transform group-open/contact:rotate-90"
                    aria-hidden
                  >
                    ▸
                  </span>
                  <h2 className="text-section font-semibold text-ink">
                    Persona de contacto
                  </h2>
                </summary>
                <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                  <TextField
                    label="Nombre de contacto"
                    name="contactName"
                    autoComplete="name"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    value={values.contactName}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={showError(
                      submitCount,
                      touched.contactName,
                      errors.contactName,
                    )}
                    disabled={isSubmitting}
                    maxLength={120}
                    required
                    example="María López"
                  />

                  <PhoneField
                    label="Teléfono de contacto"
                    name="contactPhone"
                    value={values.contactPhone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    hint="No se usa para emparejar mensajes de WhatsApp."
                    error={showError(
                      submitCount,
                      touched.contactPhone,
                      errors.contactPhone,
                    )}
                    disabled={isSubmitting}
                    required
                    example="987654321"
                  />
                </div>
              </details>

              <FormFooter
                sectionId="negocio"
                isCreating={isNewProfile}
                isSubmitting={isSubmitting}
                formError={formError}
                validationError={
                  showFormValidationError
                    ? "Revisa los campos marcados en rojo."
                    : null
                }
                savedMessage={savedMessage}
                showSaved={saveCount > 0}
              />

              {account.data?.businessSummary ? (
                <details className="group/adv rounded-control border border-border bg-surface">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                    <span
                      className="text-meta text-muted transition-transform group-open/adv:rotate-90"
                      aria-hidden
                    >
                      ▸
                    </span>
                    <h2 className="text-section font-semibold text-muted">
                      Avanzado
                    </h2>
                  </summary>
                  <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                    <label className="text-label text-ink">
                      Resumen del negocio (generado por IA)
                    </label>
                    <p className="whitespace-pre-line rounded-control border border-border bg-canvas px-3 py-2.5 text-body text-muted">
                      {account.data.businessSummary}
                    </p>
                    <p className="text-meta text-muted">
                      Este resumen es generado automáticamente por Respondi a
                      partir de los datos de tu negocio.
                    </p>
                  </div>
                </details>
              ) : null}
            </form>
          );
        }}
      </Formik>
    </div>
  );
}

function FiscalCountrySelect({
  value,
  onChange,
  onBlur,
  error,
  disabled,
}: {
  value: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  onBlur: React.FocusEventHandler<HTMLSelectElement>;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-ink">
        País fiscal
        {!disabled ? (
          <span className="ml-0.5 text-red-500" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <select
        id={id}
        name="fiscalCountry"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "min-h-11 w-full rounded-control border border-border bg-surface px-3 text-body text-ink",
          "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error && "border-red-400",
        )}
      >
        {FISCAL_COUNTRIES.map((country) => (
          <option key={country.code} value={country.code}>
            {country.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="form-error text-meta font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ReplyLanguageSelect({
  value,
  onChange,
  onBlur,
  error,
  disabled,
}: {
  value: ReplyLanguage;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  onBlur: React.FocusEventHandler<HTMLSelectElement>;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-ink">
        Idioma de las respuestas
      </label>
      <select
        id={id}
        name="replyLanguage"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        className={cn(
          "min-h-11 w-full rounded-control border border-border bg-surface px-3 text-body text-ink",
          "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error && "border-red-400",
        )}
      >
        {REPLY_LANGUAGES.map((language) => (
          <option key={language.value} value={language.value}>
            {language.label}
          </option>
        ))}
      </select>
      <p id={hintId} className="text-meta text-muted">
        En automático, Respondi contesta en el idioma en que te escribe cada
        cliente. Si eliges un idioma, todas las respuestas serán en ese idioma.
      </p>
      {error ? (
        <p id={errorId} role="alert" className="form-error text-meta font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  );
}
