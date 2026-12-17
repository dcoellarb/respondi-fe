"use client";

import {
  Formik,
  type FormikErrors,
  type FormikHelpers,
  type FormikTouched,
} from "formik";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Yup from "yup";
import { putFaq } from "@/api/account";
import {
  useAccount,
  useCreateFaq,
  useDeleteFaq,
  useFaqs,
  usePatchAccount,
  usePlans,
} from "@/api/hooks";
import { queryKeys } from "@/api/query-keys";
import type { Faq, FaqCreate, FaqReplace } from "@/api/types";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountNav } from "@/components/account/account-nav";
import { FormFooter } from "@/components/account/form-footer";
import { SectionHeader } from "@/components/account/section-header";
import { OnboardingProgress } from "@/components/account/onboarding-progress";
import {
  UpgradePlanCallout,
  buildSalesMailto,
} from "@/components/account/upgrade-plan-callout";
import { useAccordionOpenIds } from "@/components/account/use-accordion-open-ids";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SkeletonList } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  trackAccountSectionSaveFailed,
  trackAccountSectionSaveSuccess,
} from "@/lib/account-analytics";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { accountErrorMessage } from "@/lib/account-messages";
import { nextOnboardingSection } from "@/lib/onboarding";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import { useDraft, DraftSync } from "@/hooks/use-draft";
import { ScrollToError } from "@/hooks/use-scroll-to-error";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { UndoBanner } from "@/components/ui/undo-banner";
import {
  SortableList,
  SortableItem,
  DragHandle,
} from "@/components/ui/sortable-list";
import { arrayMove } from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";

function UnsavedGuard({ dirty, isSubmitting }: { dirty: boolean; isSubmitting: boolean }) {
  useUnsavedChangesWarning(dirty && !isSubmitting);
  return null;
}

function AutoExpandErrors({
  submitCount,
  errors,
  items,
  accordion,
}: {
  submitCount: number;
  errors: FormikErrors<FaqsFormValues>;
  items: { clientId: string }[];
  accordion: { openOnly: (id: string) => void };
}) {
  const prevRef = useRef(0);
  useEffect(() => {
    if (submitCount <= prevRef.current) return;
    prevRef.current = submitCount;
    if (!Array.isArray(errors?.items)) return;
    const idx = (errors.items as (FormikErrors<FaqEntry> | undefined)[]).findIndex(
      (e) => e != null,
    );
    if (idx >= 0 && items[idx]) {
      accordion.openOnly(items[idx].clientId);
      requestAnimationFrame(() => {
        document
          .getElementById(`item-${items[idx].clientId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  }, [submitCount]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

const preguntasNav = accountNav.find(
  (item) => item.href === "/cuenta/preguntas",
)!;

const QUESTION_MAX = 500;
const ANSWER_MAX = 4000;
const FAQS_MAX = 10;
const RULES_MAX = 2000;

type FaqEntry = {
  clientId: string;
  serverId?: string;
  question: string;
  answer: string;
};

type FaqsFormValues = {
  items: FaqEntry[];
  faqRules: string;
};

function newClientId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function emptyFaqEntry(): FaqEntry {
  return {
    clientId: newClientId(),
    question: "",
    answer: "",
  };
}

function entryFromFaq(faq: Faq): FaqEntry {
  return {
    clientId: faq.id,
    serverId: faq.id,
    question: faq.question,
    answer: faq.answer,
  };
}

function faqTitle(entry: FaqEntry, index: number) {
  return entry.question.trim() || `Pregunta ${index + 1}`;
}

function showError(
  submitCount: number,
  touched: boolean | undefined,
  error: string | undefined,
) {
  return (submitCount > 0 || touched) && error ? error : undefined;
}

const faqEntrySchema = Yup.object({
  question: Yup.string()
    .trim()
    .required("Escribe la pregunta.")
    .max(QUESTION_MAX, `Máximo ${QUESTION_MAX} caracteres.`),
  answer: Yup.string()
    .trim()
    .required("Escribe la respuesta.")
    .max(ANSWER_MAX, `Máximo ${ANSWER_MAX} caracteres.`),
});

async function validateFaqsForm(
  values: FaqsFormValues,
  maxItems: number,
): Promise<FormikErrors<FaqsFormValues>> {
  const errors: FormikErrors<FaqsFormValues> = {};

  if (values.items.length > maxItems) {
    errors.items =
      `Puedes guardar hasta ${maxItems} preguntas.` as unknown as FormikErrors<FaqEntry>[];
    return errors;
  }

  const itemErrors: FormikErrors<FaqEntry>[] = [];
  for (const entry of values.items) {
    const entryError: FormikErrors<FaqEntry> = {};
    try {
      await faqEntrySchema.validate(entry, { abortEarly: false });
    } catch (error) {
      if (error instanceof Yup.ValidationError) {
        for (const item of error.inner.length ? error.inner : [error]) {
          if (item.path) {
            (entryError as Record<string, string>)[item.path] = item.message;
          }
        }
      }
    }
    itemErrors.push(entryError);
  }

  if (itemErrors.some((entry) => Object.keys(entry).length > 0)) {
    errors.items = itemErrors;
  }

  if (values.faqRules && values.faqRules.length > RULES_MAX) {
    errors.faqRules = `Máximo ${RULES_MAX} caracteres.`;
  }

  return errors;
}

/** Returns the numeric limit from a plan cap, or Infinity for "unlimited". */
function capLimit(cap: number | "unlimited" | undefined): number {
  if (cap === "unlimited") return Infinity;
  if (typeof cap === "number") return cap;
  return Infinity;
}

export function FaqsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const account = useAccount();
  const plansQuery = usePlans();
  const plan = account.data?.plan ?? null;
  const allPlans = plansQuery.data ?? [];
  const isTopPlan =
    plan != null &&
    allPlans.length > 0 &&
    allPlans.every((p) => p.price <= plan.price);
  /** Tracks whether a save should navigate after success. */
  const postSaveActionRef = useRef<"plans" | "sales" | null>(null);
  const effectiveMax = plan ? capLimit(plan.faqsCap) : FAQS_MAX;
  const patchAccount = usePatchAccount();
  const faqsQuery = useFaqs({ enabled: Boolean(account.data) });
  const createFaq = useCreateFaq();
  const deleteFaq = useDeleteFaq();
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const saveCountRef = useRef(0);
  const [saveCount, setSaveCount] = useState(0);
  /** True when the user has no FAQs yet (first-time setup). */
  const draft = useDraft<FaqsFormValues>("preguntas");
  const isCreating = (faqsQuery.data?.items ?? []).length === 0;
  const undo = useUndoDelete<FaqEntry>();

  const initialValues = useMemo<FaqsFormValues>(() => {
    const items = [...(faqsQuery.data?.items ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const base: FaqsFormValues = {
      items: items.map(entryFromFaq),
      faqRules: account.data?.faqRules ?? "",
    };
    const saved = draft.loadDraft();
    return saved ?? base;
  }, [faqsQuery.data?.items, account.data?.faqRules]); // eslint-disable-line react-hooks/exhaustive-deps

  // All FAQ items start collapsed; newly added ones open via accordion.openOnly().
  const accordion = useAccordionOpenIds(null);

  async function onSubmit(
    values: FaqsFormValues,
    helpers: FormikHelpers<FaqsFormValues>,
  ) {
    setFormError(null);
    setSavedMessage(null);
    undo.dismiss();

    if (!account.data) {
      setFormError("Primero guarda los datos del negocio.");
      helpers.setSubmitting(false);
      return;
    }

    try {
      const existing = faqsQuery.data?.items ?? [];
      const keptServerIds = new Set(
        values.items
          .map((entry) => entry.serverId)
          .filter((id): id is string => Boolean(id)),
      );

      for (const faq of existing) {
        if (!keptServerIds.has(faq.id)) {
          await deleteFaq.mutateAsync(faq.id);
        }
      }

      for (let index = 0; index < values.items.length; index += 1) {
        const entry = values.items[index]!;
        const body: FaqCreate & FaqReplace = {
          question: entry.question.trim(),
          answer: entry.answer.trim(),
          sortOrder: index,
        };

        if (entry.serverId) {
          await putFaq(entry.serverId, body);
        } else {
          await createFaq.mutateAsync(body);
        }
      }

      await patchAccount.mutateAsync({
        faqRules: values.faqRules.trim() || null,
      });

      await queryClient.invalidateQueries({ queryKey: queryKeys.faqs.all });
      await faqsQuery.refetch();
      trackAccountSectionSaveSuccess(ANALYTICS_SECTIONS.PREGUNTAS, {
        pagePath: "/cuenta/preguntas",
        itemCount: values.items.length,
      });
      draft.clearDraft();

      const action = postSaveActionRef.current;
      postSaveActionRef.current = null;
      if (action === "plans") {
        router.push("/cuenta/suscripcion");
        return;
      }
      if (action === "sales") {
        window.location.href = buildSalesMailto();
        return;
      }

      if (isCreating) {
        // Wizard mode — advance to the next onboarding section.
        const next = nextOnboardingSection("preguntas");
        router.push(next?.href ?? "/cuenta");
      } else {
        // Edit mode — stay on page, show saved indicator.
        saveCountRef.current += 1;
        setSaveCount(saveCountRef.current);
        helpers.setSubmitting(false);
      }
    } catch (error) {
      postSaveActionRef.current = null;
      trackAccountSectionSaveFailed(
        ANALYTICS_SECTIONS.PREGUNTAS,
        error,
        "/cuenta/preguntas",
      );
      setFormError(accountErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  if (account.isLoading || (account.data && faqsQuery.isLoading)) {
    return <SkeletonList items={3} />;
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{preguntasNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(account.error)}
        </p>
        <Button type="button" onClick={() => void account.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (!account.data) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{preguntasNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          agregar preguntas frecuentes.
        </Callout>
      </div>
    );
  }

  if (faqsQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{preguntasNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(faqsQuery.error)}
        </p>
        <Button type="button" onClick={() => void faqsQuery.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.PREGUNTAS} />
      <SectionHeader title={preguntasNav.label} />
      <OnboardingProgress currentSection="preguntas" isCreating={isCreating} />
      <p className="text-body text-muted">
        Hasta {effectiveMax === Infinity ? "∞" : effectiveMax} preguntas. La pregunta admite máximo {QUESTION_MAX}{" "}
        caracteres y la respuesta máximo {ANSWER_MAX}.
      </p>

      <Formik<FaqsFormValues>
        initialValues={initialValues}
        enableReinitialize
        validate={(values) => validateFaqsForm(values, effectiveMax)}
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
          isSubmitting,
          setFieldValue,
          submitCount,
          submitForm,
        }) => {
          const canAdd = values.items.length < effectiveMax;

          function addFaq() {
            if (!canAdd) return;
            const entry = emptyFaqEntry();
            void setFieldValue("items", [...values.items, entry]);
            accordion.openOnly(entry.clientId);
          }

          function removeFaq(clientId: string) {
            const idx = values.items.findIndex(
              (e) => e.clientId === clientId,
            );
            const item = values.items[idx];
            if (item) {
              undo.capture(
                item,
                idx,
                item.question.trim() || "Pregunta sin título",
              );
            }
            const next = values.items.filter(
              (entry) => entry.clientId !== clientId,
            );
            void setFieldValue("items", next);
            accordion.close(clientId);
          }

          function reorderItems(activeId: string, overId: string) {
            const oldIndex = values.items.findIndex(
              (e) => e.clientId === activeId,
            );
            const newIndex = values.items.findIndex(
              (e) => e.clientId === overId,
            );
            if (oldIndex !== -1 && newIndex !== -1) {
              void setFieldValue(
                "items",
                arrayMove(values.items, oldIndex, newIndex),
              );
              if (!isCreating) {
                // Auto-save reorder in edit mode.
                requestAnimationFrame(() => void submitForm());
              }
            }
          }

          function restoreItem(item: FaqEntry, index: number) {
            const next = [...values.items];
            next.splice(index, 0, item);
            void setFieldValue("items", next);
            accordion.openOnly(item.clientId);
          }

          return (
            <form
              className="flex flex-col gap-5"
              onSubmit={handleSubmit}
              noValidate
            >
              <UnsavedGuard dirty={dirty} isSubmitting={isSubmitting} />
              <DraftSync values={values} dirty={dirty} draftKey="preguntas" />
              <ScrollToError submitCount={submitCount} errors={errors} />
              <AutoExpandErrors
                submitCount={submitCount}
                errors={errors}
                items={values.items}
                accordion={accordion}
              />
              {/* ── Rules for AI — above the items array ── */}
              <details className="group/frules rounded-control border border-border bg-surface">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                  <span
                    className="text-meta text-muted transition-transform group-open/frules:rotate-90"
                    aria-hidden
                  >
                    ▸
                  </span>
                  <h2 className="text-section font-semibold text-muted">
                    Reglas de preguntas para el asistente
                  </h2>
                </summary>
                <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                  <TextArea
                    label="Reglas o contexto adicional"
                    name="faqRules"
                    autoCapitalize="sentences"
                    value={values.faqRules}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    hint="Texto libre que el asistente AI usará para interpretar mejor tus preguntas frecuentes. Máximo 2000 caracteres."
                    disabled={isSubmitting}
                    maxLength={RULES_MAX}
                    example="Si preguntan algo que no está en las FAQs, pedir que llamen"
                  />
                </div>
              </details>

              <UndoBanner undo={undo} onRestore={restoreItem} />

              {values.items.length === 0 ? (
                <EmptyState
                  icon="❓"
                  title="No tienes preguntas frecuentes"
                  description="Agrega las dudas que más te hacen tus clientes para que el asistente las responda automáticamente."
                  action={
                    canAdd ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isSubmitting}
                        onClick={addFaq}
                      >
                        + Agregar pregunta
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <SortableList
                    items={values.items.map((e) => e.clientId)}
                    onReorder={reorderItems}
                    disabled={isSubmitting}
                  >
                    {values.items.map((entry, index) => {
                      const isOpen = accordion.isOpen(entry.clientId);
                      const entryErrors = Array.isArray(errors.items)
                        ? (errors.items[index] as
                            | FormikErrors<FaqEntry>
                            | undefined)
                        : undefined;
                      const entryTouched = Array.isArray(touched.items)
                        ? (touched.items[index] as
                            | FormikTouched<FaqEntry>
                            | undefined)
                        : undefined;

                      return (
                        <SortableItem
                          key={entry.clientId}
                          id={entry.clientId}
                          disabled={isSubmitting}
                        >
                          {(listeners) => (
                            <div id={`item-${entry.clientId}`} className="overflow-hidden rounded-control border border-border bg-surface">
                              <div className="flex items-center">
                                <DragHandle
                                  listeners={listeners}
                                  disabled={isSubmitting}
                                />
                                <button
                                  type="button"
                                  className="flex min-h-11 flex-1 items-center justify-between gap-3 pr-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset"
                                  aria-expanded={isOpen}
                                  onClick={() =>
                                    accordion.toggleOpen(entry.clientId)
                                  }
                                >
                                  <span className="truncate text-label font-semibold text-ink">
                                    {faqTitle(entry, index)}
                                  </span>
                                  <span
                                    className="text-meta text-muted"
                                    aria-hidden
                                  >
                                    {isOpen ? "−" : "+"}
                                  </span>
                                </button>
                              </div>

                              {isOpen ? (
                                <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                                  <TextField
                                    label="Pregunta"
                                    name={`items.${index}.question`}
                                    autoCapitalize="sentences"
                                    enterKeyHint="next"
                                    value={entry.question}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    hint={`Hasta ${QUESTION_MAX} caracteres.`}
                                    error={showError(
                                      submitCount,
                                      entryTouched?.question,
                                      entryErrors?.question,
                                    )}
                                    disabled={isSubmitting}
                                    maxLength={QUESTION_MAX}
                                    required
                                    example="¿Hacen envíos a domicilio?"
                                  />
                                  <TextArea
                                    label="Respuesta"
                                    name={`items.${index}.answer`}
                                    autoCapitalize="sentences"
                                    value={entry.answer}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    hint={`Hasta ${ANSWER_MAX} caracteres.`}
                                    error={showError(
                                      submitCount,
                                      entryTouched?.answer,
                                      entryErrors?.answer,
                                    )}
                                    disabled={isSubmitting}
                                    maxLength={ANSWER_MAX}
                                    required
                                    example="Sí, hacemos envíos dentro de Quito por $2.50"
                                  />
                                  <div>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      disabled={isSubmitting}
                                      onClick={() =>
                                        removeFaq(entry.clientId)
                                      }
                                    >
                                      Eliminar pregunta
                                    </Button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          )}
                        </SortableItem>
                      );
                    })}
                  </SortableList>
                </div>
              )}

              {!canAdd ? (
                <UpgradePlanCallout
                  isTopPlan={isTopPlan}
                  isSubmitting={isSubmitting}
                  description={`Has alcanzado el límite de ${effectiveMax === Infinity ? "" : effectiveMax + " "}preguntas de tu plan. Mejora tu plan para agregar más preguntas frecuentes.`}
                  onUpgradeClick={() => {
                    postSaveActionRef.current = isTopPlan
                      ? "sales"
                      : "plans";
                    void submitForm();
                  }}
                />
              ) : (
                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    disabled={isSubmitting}
                    onClick={addFaq}
                  >
                    + Agregar pregunta
                  </Button>
                </div>
              )}

              <FormFooter
                sectionId="preguntas"
                isCreating={isCreating}
                isSubmitting={isSubmitting}
                formError={formError}
                validationError={
                  submitCount > 0 && errors.items && !formError
                    ? typeof errors.items === "string"
                      ? errors.items
                      : "Revisa los campos marcados en rojo."
                    : null
                }
                savedMessage={savedMessage}
                showSaved={saveCount > 0}
              />
            </form>
          );
        }}
      </Formik>
    </div>
  );
}
