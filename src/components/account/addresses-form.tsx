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
import { putAddress } from "@/api/account";
import {
  useAccount,
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  usePatchAccount,
  usePlans,
  useProducts,
} from "@/api/hooks";
import { queryKeys } from "@/api/query-keys";
import type { Address, AddressWrite, ScheduleWindow } from "@/api/types";
import {
  AddressFields,
  emptyAddressFields,
  type AddressFormValues,
} from "@/components/account/address-fields";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { accountNav } from "@/components/account/account-nav";
import { FormFooter } from "@/components/account/form-footer";
import { SectionHeader } from "@/components/account/section-header";
import { OnboardingProgress } from "@/components/account/onboarding-progress";
import { ScheduleFields } from "@/components/account/schedule-fields";
import {
  UpgradePlanCallout,
  buildSalesMailto,
} from "@/components/account/upgrade-plan-callout";
import { useAccordionOpenIds } from "@/components/account/use-accordion-open-ids";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SkeletonForm } from "@/components/ui/skeleton";
import { SortableList, SortableItem, DragHandle } from "@/components/ui/sortable-list";
import { TextArea } from "@/components/ui/text-area";
import { UndoBanner } from "@/components/ui/undo-banner";
import {
  trackAccountSectionSaveFailed,
  trackAccountSectionSaveSuccess,
} from "@/lib/account-analytics";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { accountErrorMessage } from "@/lib/account-messages";
import { cn } from "@/lib/cn";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import { useDraft, DraftSync } from "@/hooks/use-draft";
import { ScrollToError } from "@/hooks/use-scroll-to-error";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { arrayMove } from "@dnd-kit/sortable";
import { nextOnboardingSection } from "@/lib/onboarding";
import {
  daysFromHours,
  daysScheduleSchema,
  defaultBusinessDays,
  hoursFromDays,
  isCatalogService,
  type DayHoursValue,
  type TimeWindowValue,
} from "@/lib/schedule";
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
  errors: FormikErrors<AddressesFormValues>;
  items: { clientId: string }[];
  accordion: { openOnly: (id: string) => void };
}) {
  const prevRef = useRef(0);
  useEffect(() => {
    if (submitCount <= prevRef.current) return;
    prevRef.current = submitCount;
    if (!Array.isArray(errors?.addresses)) return;
    const idx = (errors.addresses as (FormikErrors<AddressEntry> | undefined)[]).findIndex(
      (e) => e != null && Object.keys(e).length > 0,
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

const direccionesNav = accountNav.find(
  (item) => item.href === "/cuenta/direcciones",
)!;

const RULES_MAX = 2000;

type AddressEntry = AddressFormValues & {
  clientId: string;
  serverId?: string;
  days: DayHoursValue[];
};

type AddressesFormValues = {
  manyAddresses: boolean;
  uniqueSchedule: boolean;
  addresses: AddressEntry[];
  sharedDays: DayHoursValue[];
  scheduleRules: string;
  addressRules: string;
};

function newClientId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function emptyAddressEntry(hours?: ScheduleWindow[]): AddressEntry {
  return {
    clientId: newClientId(),
    ...emptyAddressFields(),
    days: hours ? daysFromHours(hours) : defaultBusinessDays(),
  };
}

function mapsUrlFromAddress(address: Address) {
  const candidate = address.region?.trim() || address.label?.trim() || "";
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return "";
}

function entryFromAddress(address: Address): AddressEntry {
  return {
    clientId: address.id,
    serverId: address.id,
    line1: address.line1,
    line2: address.line2 ?? "",
    mapsUrl: mapsUrlFromAddress(address),
    days: daysFromHours(address.hours),
  };
}

function addressTitle(entry: AddressEntry, index: number) {
  return entry.line1.trim() || `Dirección ${index + 1}`;
}

function toAddressWrite(
  entry: AddressEntry,
  hours: ScheduleWindow[],
): AddressWrite {
  const mapsUrl = entry.mapsUrl.trim();
  return {
    label: null,
    line1: entry.line1.trim(),
    line2: entry.line2.trim() || null,
    // API still requires city/country; UI collects Maps link instead of city.
    city: "Ecuador",
    region: mapsUrl || null,
    postalCode: null,
    country: "EC",
    hours,
  };
}

const addressFieldsSchema = Yup.object({
  line1: Yup.string()
    .trim()
    .required("Escribe la dirección.")
    .max(200, "Máximo 200 caracteres."),
  line2: Yup.string().trim().max(200, "Máximo 200 caracteres."),
  mapsUrl: Yup.string()
    .trim()
    .required("Pega el enlace de Google Maps.")
    .url("Escribe un enlace válido, por ejemplo https://maps.app.goo.gl/…")
    .max(80, "Usa el enlace corto de Google Maps (máximo 80 caracteres)."),
});

function yupToFieldErrors(
  error: Yup.ValidationError,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of error.inner.length ? error.inner : [error]) {
    if (item.path && !result[item.path]) {
      result[item.path] = item.message;
    }
  }
  return result;
}

function dayErrorsFromYup(
  error: Yup.ValidationError,
  length: number,
): FormikErrors<DayHoursValue>[] | string {
  const nested: FormikErrors<DayHoursValue>[] = Array.from(
    { length },
    () => ({}),
  );
  let hasNested = false;
  let topMessage: string | undefined;

  for (const item of error.inner.length ? error.inner : [error]) {
    if (!item.path) {
      topMessage = item.message;
      continue;
    }

    const windowMatch =
      /^\[?(\d+)\]?\.windows(?:\[(\d+)\]|\.(\d+))\.(start|end)$/.exec(
        item.path,
      );
    if (windowMatch) {
      const dayIndex = Number(windowMatch[1]);
      const windowIndex = Number(windowMatch[2] ?? windowMatch[3]);
      const field = windowMatch[4] as "start" | "end";
      const dayError = nested[dayIndex] ?? {};
      const windows = Array.isArray(dayError.windows)
        ? [...(dayError.windows as FormikErrors<TimeWindowValue>[])]
        : [];
      windows[windowIndex] = {
        ...windows[windowIndex],
        [field]: item.message,
      };
      nested[dayIndex] = { ...dayError, windows };
      hasNested = true;
      continue;
    }

    const dayWindowsMatch = /^\[?(\d+)\]?\.windows$/.exec(item.path);
    if (dayWindowsMatch) {
      const dayIndex = Number(dayWindowsMatch[1]);
      nested[dayIndex] = {
        ...nested[dayIndex],
        windows: item.message,
      };
      hasNested = true;
      continue;
    }

    const dayFieldMatch = /^\[?(\d+)\]?\.(\w+)$/.exec(item.path);
    if (dayFieldMatch) {
      const dayIndex = Number(dayFieldMatch[1]);
      const field = dayFieldMatch[2] as keyof DayHoursValue;
      nested[dayIndex] = {
        ...nested[dayIndex],
        [field]: item.message,
      };
      hasNested = true;
      continue;
    }

    topMessage = item.message;
  }

  if (hasNested) return nested;
  return topMessage ?? error.message;
}

async function validateAddressesForm(
  values: AddressesFormValues,
): Promise<FormikErrors<AddressesFormValues>> {
  const errors: FormikErrors<AddressesFormValues> = {};
  const uniqueSchedule = !values.manyAddresses || values.uniqueSchedule;
  const visible = values.manyAddresses
    ? values.addresses
    : values.addresses.slice(0, 1);

  const addressErrors: FormikErrors<AddressEntry>[] = [];

  for (let index = 0; index < visible.length; index += 1) {
    const entry = visible[index]!;
    const entryError: FormikErrors<AddressEntry> = {};
    try {
      await addressFieldsSchema.validate(entry, { abortEarly: false });
    } catch (error) {
      if (error instanceof Yup.ValidationError) {
        Object.assign(entryError, yupToFieldErrors(error));
      }
    }

    if (!uniqueSchedule) {
      try {
        await daysScheduleSchema.validate(entry.days, { abortEarly: false });
      } catch (error) {
        if (error instanceof Yup.ValidationError) {
          entryError.days = dayErrorsFromYup(
            error,
            entry.days.length,
          ) as unknown as string;
        }
      }
    }

    addressErrors.push(entryError);
  }

  if (addressErrors.some((entry) => Object.keys(entry).length > 0)) {
    errors.addresses = addressErrors;
  }

  if (uniqueSchedule) {
    try {
      await daysScheduleSchema.validate(values.sharedDays, {
        abortEarly: false,
      });
    } catch (error) {
      if (error instanceof Yup.ValidationError) {
        const nestedErrors = dayErrorsFromYup(
          error,
          values.sharedDays.length,
        );
        errors.sharedDays =
          (nestedErrors as unknown as string) ?? error.message;
      }
    }
  }

  if (values.scheduleRules.length > RULES_MAX) {
    errors.scheduleRules = `Máximo ${RULES_MAX} caracteres.`;
  }
  if (values.addressRules.length > RULES_MAX) {
    errors.addressRules = `Máximo ${RULES_MAX} caracteres.`;
  }

  return errors;
}

function valuesFromData(
  addresses: Address[] | undefined,
  scheduleMode: "business" | "per_address" | undefined,
  profileHours: ScheduleWindow[] | undefined,
  scheduleRules: string | null | undefined,
  addressRules: string | null | undefined,
): AddressesFormValues {
  const items = addresses ?? [];
  const manyAddresses = items.length > 1;
  const uniqueSchedule =
    scheduleMode !== "per_address" || items.length <= 1;

  if (items.length === 0) {
    return {
      manyAddresses: false,
      uniqueSchedule: true,
      addresses: [emptyAddressEntry()],
      sharedDays: defaultBusinessDays(),
      scheduleRules: scheduleRules ?? "",
      addressRules: addressRules ?? "",
    };
  }

  const sharedSource =
    scheduleMode === "business" ? profileHours : items[0]?.hours;
  const sharedDays = daysFromHours(sharedSource);

  return {
    manyAddresses,
    uniqueSchedule,
    addresses: items.map(entryFromAddress),
    sharedDays: sharedDays.some(
      (day) => day.enabled && day.windows.length > 0,
    )
      ? sharedDays
      : defaultBusinessDays(),
    scheduleRules: scheduleRules ?? "",
    addressRules: addressRules ?? "",
  };
}

/** Returns true when a plan cap allows more than one item. */
function capAllowsMany(cap: number | "unlimited" | undefined): boolean {
  if (cap === "unlimited") return true;
  if (typeof cap === "number") return cap > 1;
  return false;
}

/** Returns the numeric limit from a plan cap, or Infinity for "unlimited". */
function capLimit(cap: number | "unlimited" | undefined): number {
  if (cap === "unlimited") return Infinity;
  if (typeof cap === "number") return cap;
  return Infinity;
}

export function AddressesPage() {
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
  const allowMultipleAddresses = plan ? capAllowsMany(plan.addressesCap) : false;
  const addressesLimit = plan ? capLimit(plan.addressesCap) : 1;
  const addressesQuery = useAddresses({ enabled: Boolean(account.data) });
  const productsQuery = useProducts(
    { limit: 50 },
    { enabled: Boolean(account.data) },
  );
  const patchAccount = usePatchAccount();
  const createAddress = useCreateAddress();
  const deleteAddress = useDeleteAddress();
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const saveCountRef = useRef(0);
  const [saveCount, setSaveCount] = useState(0);
  const undo = useUndoDelete<AddressEntry>();

  const services = useMemo(
    () => (productsQuery.data?.items ?? []).filter(isCatalogService),
    [productsQuery.data?.items],
  );

  const draft = useDraft<AddressesFormValues>("direcciones");
  const initialValues = useMemo(() => {
    const base = valuesFromData(
      addressesQuery.data?.items,
      account.data?.scheduleMode,
      account.data?.hours,
      account.data?.scheduleRules,
      account.data?.addressRules,
    );
    const saved = draft.loadDraft();
    return saved ?? base;
  }, [ // eslint-disable-line react-hooks/exhaustive-deps
    addressesQuery.data?.items,
    account.data?.scheduleMode,
    account.data?.hours,
    account.data?.scheduleRules,
    account.data?.addressRules,
  ]);

  /** True when the user has no addresses or hours yet (first-time setup). */
  const isCreating =
    (addressesQuery.data?.items ?? []).length === 0 &&
    !(account.data?.hours?.length);

  // All address items start collapsed; newly added ones open via accordion.openOnly().
  const accordion = useAccordionOpenIds(null);

  async function onSubmit(
    values: AddressesFormValues,
    helpers: FormikHelpers<AddressesFormValues>,
  ) {
    setFormError(null);
    setSavedMessage(null);
    undo.dismiss();

    if (!account.data) {
      setFormError("Primero guarda los datos del negocio.");
      helpers.setSubmitting(false);
      return;
    }

    const uniqueSchedule = !values.manyAddresses || values.uniqueSchedule;
    const scheduleMode = uniqueSchedule ? "business" : "per_address";
    const sharedHours = hoursFromDays(values.sharedDays);
    const entries = values.manyAddresses
      ? values.addresses
      : values.addresses.slice(0, 1);

    try {
      await patchAccount.mutateAsync({
        scheduleMode,
        hours: scheduleMode === "business" ? sharedHours : [],
        scheduleRules: values.scheduleRules.trim() || null,
        addressRules: values.addressRules.trim() || null,
      });

      const keptServerIds = new Set(
        entries
          .map((entry) => entry.serverId)
          .filter((id): id is string => Boolean(id)),
      );
      const existingIds = (addressesQuery.data?.items ?? []).map(
        (address) => address.id,
      );

      // Upsert first so a failed write never leaves the account without addresses.
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index]!;
        const hours =
          scheduleMode === "per_address" ? hoursFromDays(entry.days) : [];
        const body = toAddressWrite(entry, hours);

        if (entry.serverId) {
          await putAddress(entry.serverId, body);
        } else {
          const created = await createAddress.mutateAsync(body);
          entry.serverId = created.id;
          keptServerIds.add(created.id);
        }
      }

      for (const id of existingIds) {
        if (!keptServerIds.has(id)) {
          await deleteAddress.mutateAsync(id);
        }
      }

      await queryClient.invalidateQueries({
        queryKey: queryKeys.addresses.all,
      });
      await addressesQuery.refetch();
      trackAccountSectionSaveSuccess(ANALYTICS_SECTIONS.DIRECCIONES, {
        pagePath: "/cuenta/direcciones",
        itemCount: entries.length,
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
        const next = nextOnboardingSection("direcciones");
        router.push(next?.href ?? "/cuenta");
      } else {
        saveCountRef.current += 1;
        setSaveCount(saveCountRef.current);
        helpers.setSubmitting(false);
      }
    } catch (error) {
      postSaveActionRef.current = null;
      trackAccountSectionSaveFailed(
        ANALYTICS_SECTIONS.DIRECCIONES,
        error,
        "/cuenta/direcciones",
      );
      setFormError(accountErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  if (account.isLoading || (account.data && addressesQuery.isLoading)) {
    return <SkeletonForm fields={4} />;
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{direccionesNav.label}</h1>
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
        <h1 className="text-page-title">{direccionesNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          agregar direcciones y horarios.
        </Callout>
      </div>
    );
  }

  if (addressesQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{direccionesNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(addressesQuery.error)}
        </p>
        <Button type="button" onClick={() => void addressesQuery.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.DIRECCIONES} />
      <SectionHeader title={direccionesNav.label} />
      <OnboardingProgress currentSection="direcciones" isCreating={isCreating} />

      <Formik<AddressesFormValues>
        initialValues={initialValues}
        enableReinitialize
        validate={validateAddressesForm}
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
          const uniqueSchedule =
            !values.manyAddresses || values.uniqueSchedule;
          const visibleAddresses = values.manyAddresses
            ? values.addresses
            : values.addresses.slice(0, 1);
          const atAddressCap =
            values.addresses.length >= addressesLimit;

          function addAddress() {
            if (atAddressCap) return;
            const entry = emptyAddressEntry();
            void setFieldValue("addresses", [...values.addresses, entry]);
            accordion.openOnly(entry.clientId);
          }

          function removeAddress(clientId: string) {
            if (values.addresses.length <= 1) return;
            const idx = values.addresses.findIndex(
              (e) => e.clientId === clientId,
            );
            const item = values.addresses[idx];
            if (item) {
              undo.capture(
                item,
                idx,
                item.line1.trim() || "Dirección sin nombre",
              );
            }
            const next = values.addresses.filter(
              (entry) => entry.clientId !== clientId,
            );
            void setFieldValue("addresses", next);
            accordion.close(clientId);
          }

          function reorderAddresses(activeId: string, overId: string) {
            const oldIndex = values.addresses.findIndex(
              (e) => e.clientId === activeId,
            );
            const newIndex = values.addresses.findIndex(
              (e) => e.clientId === overId,
            );
            if (oldIndex !== -1 && newIndex !== -1) {
              void setFieldValue(
                "addresses",
                arrayMove(values.addresses, oldIndex, newIndex),
              );
              if (!isCreating) {
                // Auto-save reorder in edit mode.
                requestAnimationFrame(() => void submitForm());
              }
            }
          }

          function restoreAddress(item: AddressEntry, index: number) {
            const next = [...values.addresses];
            next.splice(index, 0, item);
            void setFieldValue("addresses", next);
            accordion.openOnly(item.clientId);
          }

          return (
            <form
              className="flex flex-col gap-5"
              onSubmit={handleSubmit}
              noValidate
            >
              <UnsavedGuard dirty={dirty} isSubmitting={isSubmitting} />
              <DraftSync values={values} dirty={dirty} draftKey="direcciones" />
              <ScrollToError submitCount={submitCount} errors={errors} />
              {values.manyAddresses && (
                <AutoExpandErrors
                  submitCount={submitCount}
                  errors={errors}
                  items={values.addresses}
                  accordion={accordion}
                />
              )}
              {allowMultipleAddresses ? (
                <fieldset className="flex flex-col gap-3">
                  <legend className="sr-only">Modo de direcciones</legend>
                  <label className="flex min-h-11 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={values.manyAddresses}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        void setFieldValue("manyAddresses", checked);
                        if (!checked) {
                          void setFieldValue("uniqueSchedule", true);
                          if (values.addresses.length > 1) {
                            void setFieldValue(
                              "addresses",
                              values.addresses.slice(0, 1),
                            );
                          }
                        }
                      }}
                      className="mt-1 size-5 shrink-0 accent-brand"
                      disabled={isSubmitting}
                    />
                    <span className="text-body text-ink">
                      Mi negocio tiene muchas direcciones
                    </span>
                  </label>
                  <label
                    className={cn(
                      "flex min-h-11 items-start gap-3",
                      !values.manyAddresses && "opacity-50",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={values.uniqueSchedule}
                      onChange={(event) =>
                        void setFieldValue("uniqueSchedule", event.target.checked)
                      }
                      className="mt-1 size-5 shrink-0 accent-brand"
                      disabled={isSubmitting || !values.manyAddresses}
                    />
                    <span className="text-body text-ink">
                      Tengo un horario de atención único
                    </span>
                  </label>
                </fieldset>
              ) : null}

              {!values.manyAddresses ? (
                <div className="flex flex-col gap-4">
                  {/* ── Address fields (expanded) ── */}
                  <details
                    open
                    className="group/addr rounded-control border border-border bg-surface"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                      <span
                        className="text-meta text-muted transition-transform group-open/addr:rotate-90"
                        aria-hidden
                      >
                        ▸
                      </span>
                      <h2 className="text-section font-semibold text-ink">
                        Dirección
                      </h2>
                    </summary>
                    <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                      <AddressFields
                        namePrefix="addresses.0"
                        values={visibleAddresses[0]!}
                        disabled={isSubmitting}
                        submitCount={submitCount}
                        errors={
                          Array.isArray(errors.addresses)
                            ? (errors.addresses[0] as FormikErrors<AddressEntry>)
                            : undefined
                        }
                        touched={
                          Array.isArray(touched.addresses)
                            ? (touched.addresses[0] as FormikTouched<AddressEntry>)
                            : undefined
                        }
                        onChange={handleChange}
                        onBlur={handleBlur}
                      />
                    </div>
                  </details>

                  {/* ── Schedule rules (collapsed) — above the schedule array ── */}
                  <details className="group/srules rounded-control border border-border bg-surface">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                      <span
                        className="text-meta text-muted transition-transform group-open/srules:rotate-90"
                        aria-hidden
                      >
                        ▸
                      </span>
                      <h2 className="text-section font-semibold text-muted">
                        Reglas de horarios para el asistente
                      </h2>
                    </summary>
                    <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                      <TextArea
                        label="Reglas o contexto adicional"
                        name="scheduleRules"
                        autoCapitalize="sentences"
                        value={values.scheduleRules}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        hint="Texto libre que el asistente AI usará para interpretar mejor tus horarios. Máximo 2000 caracteres."
                        error={submitCount > 0 ? errors.scheduleRules : undefined}
                        disabled={isSubmitting}
                        maxLength={RULES_MAX}
                        example="El bloque 17:00-20:00 tiene clases cada hora: 17-18, 18-19, 19-20"
                      />
                    </div>
                  </details>

                  {/* ── Schedule (expanded) ── */}
                  <details
                    open
                    className="group/sched rounded-control border border-border bg-surface"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                      <span
                        className="text-meta text-muted transition-transform group-open/sched:rotate-90"
                        aria-hidden
                      >
                        ▸
                      </span>
                      <h2 className="text-section font-semibold text-ink">
                        Horario de atención
                      </h2>
                    </summary>
                    <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
                      <p className="text-meta text-muted">
                        Puedes agregar varias franjas el mismo día, por ejemplo
                        mañana y tarde.
                      </p>
                      <ScheduleFields
                        namePrefix="sharedDays"
                        days={values.sharedDays}
                        services={services}
                        disabled={isSubmitting}
                        submitCount={submitCount}
                        errors={
                          errors.sharedDays as
                            | FormikErrors<DayHoursValue>[]
                            | string
                            | undefined
                        }
                        touched={
                          Array.isArray(touched.sharedDays)
                            ? touched.sharedDays
                            : undefined
                        }
                        onChange={handleChange}
                        onBlur={handleBlur}
                        setFieldValue={setFieldValue}
                        hideHeader
                      />
                    </div>
                  </details>

                  {/* Proactive upgrade: unlock multiple addresses */}
                  {!allowMultipleAddresses && !isTopPlan ? (
                    <UpgradePlanCallout
                      isTopPlan={isTopPlan}
                      isSubmitting={isSubmitting}
                      description="Tu plan actual permite una sola dirección. Con un plan superior puedes agregar múltiples sucursales, cada una con su propio horario de atención."
                      buttonLabel="Ver Planes"
                      onUpgradeClick={() => {
                        postSaveActionRef.current = "plans";
                        void submitForm();
                      }}
                    />
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <UndoBanner undo={undo} onRestore={restoreAddress} />

                  {/* ── Address rules (collapsed) — above the addresses array ── */}
                  <details className="group/arules rounded-control border border-border bg-surface">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                      <span
                        className="text-meta text-muted transition-transform group-open/arules:rotate-90"
                        aria-hidden
                      >
                        ▸
                      </span>
                      <h2 className="text-section font-semibold text-muted">
                        Reglas de direcciones para el asistente
                      </h2>
                    </summary>
                    <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                      <TextArea
                        label="Reglas o contexto adicional"
                        name="addressRules"
                        autoCapitalize="sentences"
                        value={values.addressRules}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        hint="Texto libre que el asistente AI usará para interpretar mejor tus direcciones. Máximo 2000 caracteres."
                        error={submitCount > 0 ? errors.addressRules : undefined}
                        disabled={isSubmitting}
                        maxLength={RULES_MAX}
                        example="La sede norte solo atiende con cita previa"
                      />
                    </div>
                  </details>

                  <div className="flex flex-col gap-2">
                    <SortableList
                      items={visibleAddresses.map((e) => e.clientId)}
                      onReorder={reorderAddresses}
                      disabled={isSubmitting}
                    >
                    {visibleAddresses.map((entry, index) => {
                      const isOpen = accordion.isOpen(entry.clientId);
                      const entryErrors = Array.isArray(errors.addresses)
                        ? (errors.addresses[index] as
                            | FormikErrors<AddressEntry>
                            | undefined)
                        : undefined;
                      const entryTouched = Array.isArray(touched.addresses)
                        ? (touched.addresses[index] as
                            | FormikTouched<AddressEntry>
                            | undefined)
                        : undefined;

                      return (
                        <SortableItem
                          key={entry.clientId}
                          id={entry.clientId}
                          disabled={isSubmitting}
                        >
                          {(listeners) => (
                        <div
                          id={`item-${entry.clientId}`}
                          className="overflow-hidden rounded-control border border-border bg-surface"
                        >
                          <div className="flex items-center">
                            <DragHandle listeners={listeners} disabled={isSubmitting} />
                            <button
                              type="button"
                              className="flex min-h-11 flex-1 items-center justify-between gap-3 pr-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset"
                              aria-expanded={isOpen}
                              onClick={() => accordion.toggleOpen(entry.clientId)}
                            >
                              <span className="text-label font-semibold text-ink">
                                {addressTitle(entry, index)}
                              </span>
                              <span className="text-meta text-muted" aria-hidden>
                                {isOpen ? "−" : "+"}
                              </span>
                            </button>
                          </div>
                          {isOpen ? (
                            <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
                              {/* ── Address fields (expanded) ── */}
                              <details
                                open
                                className="group/addr rounded-control border border-border bg-surface"
                              >
                                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                                  <span
                                    className="text-meta text-muted transition-transform group-open/addr:rotate-90"
                                    aria-hidden
                                  >
                                    ▸
                                  </span>
                                  <h3 className="text-section font-semibold text-ink">
                                    Dirección
                                  </h3>
                                </summary>
                                <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                                  <AddressFields
                                    namePrefix={`addresses.${index}`}
                                    values={entry}
                                    disabled={isSubmitting}
                                    submitCount={submitCount}
                                    errors={entryErrors}
                                    touched={entryTouched}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                  />
                                </div>
                              </details>

                              {!uniqueSchedule ? (
                                <details
                                  open
                                  className="group/sched rounded-control border border-border bg-surface"
                                >
                                  <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                                    <span
                                      className="text-meta text-muted transition-transform group-open/sched:rotate-90"
                                      aria-hidden
                                    >
                                      ▸
                                    </span>
                                    <h3 className="text-section font-semibold text-ink">
                                      Horario de atención
                                    </h3>
                                  </summary>
                                  <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
                                    <ScheduleFields
                                      namePrefix={`addresses.${index}.days`}
                                      days={entry.days}
                                      services={services}
                                      disabled={isSubmitting}
                                      submitCount={submitCount}
                                      errors={
                                        entryErrors?.days as
                                          | FormikErrors<DayHoursValue>[]
                                          | string
                                          | undefined
                                      }
                                      touched={
                                        Array.isArray(entryTouched?.days)
                                          ? entryTouched.days
                                          : undefined
                                      }
                                      onChange={handleChange}
                                      onBlur={handleBlur}
                                      setFieldValue={setFieldValue}
                                      hideHeader
                                    />
                                  </div>
                                </details>
                              ) : null}

                              {values.addresses.length > 1 ? (
                                <div>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={isSubmitting}
                                    onClick={() =>
                                      removeAddress(entry.clientId)
                                    }
                                  >
                                    Eliminar dirección
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                          )}
                        </SortableItem>
                      );
                    })}
                    </SortableList>
                  </div>

                  {allowMultipleAddresses ? (
                    atAddressCap ? (
                      <UpgradePlanCallout
                        isTopPlan={isTopPlan}
                        isSubmitting={isSubmitting}
                        description={`Has alcanzado el límite de ${addressesLimit === Infinity ? "" : addressesLimit + " "}direcciones de tu plan. Mejora tu plan para agregar más sucursales.`}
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
                          onClick={addAddress}
                        >
                          + Agregar dirección
                        </Button>
                      </div>
                    )
                  ) : null}

                  {/* ── Schedule rules (collapsed) — above the schedule array ── */}
                  <details className="group/srules rounded-control border border-border bg-surface">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                      <span
                        className="text-meta text-muted transition-transform group-open/srules:rotate-90"
                        aria-hidden
                      >
                        ▸
                      </span>
                      <h2 className="text-section font-semibold text-muted">
                        Reglas de horarios para el asistente
                      </h2>
                    </summary>
                    <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                      <TextArea
                        label="Reglas o contexto adicional"
                        name="scheduleRules"
                        autoCapitalize="sentences"
                        value={values.scheduleRules}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        hint="Texto libre que el asistente AI usará para interpretar mejor tus horarios. Máximo 2000 caracteres."
                        error={submitCount > 0 ? errors.scheduleRules : undefined}
                        disabled={isSubmitting}
                        maxLength={RULES_MAX}
                        example="El bloque 17:00-20:00 tiene clases cada hora: 17-18, 18-19, 19-20"
                      />
                    </div>
                  </details>

                  {uniqueSchedule ? (
                    <details
                      open
                      className="group/sched rounded-control border border-border bg-surface"
                    >
                      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                        <span
                          className="text-meta text-muted transition-transform group-open/sched:rotate-90"
                          aria-hidden
                        >
                          ▸
                        </span>
                        <h2 className="text-section font-semibold text-ink">
                          Horario de atención
                        </h2>
                      </summary>
                      <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
                        <p className="text-meta text-muted">
                          Puedes agregar varias franjas el mismo día, por
                          ejemplo mañana y tarde.
                        </p>
                        <ScheduleFields
                          namePrefix="sharedDays"
                          days={values.sharedDays}
                          services={services}
                          disabled={isSubmitting}
                          submitCount={submitCount}
                          errors={
                            errors.sharedDays as
                              | FormikErrors<DayHoursValue>[]
                              | string
                              | undefined
                          }
                          touched={
                            Array.isArray(touched.sharedDays)
                              ? touched.sharedDays
                              : undefined
                          }
                          onChange={handleChange}
                          onBlur={handleBlur}
                          setFieldValue={setFieldValue}
                          hideHeader
                        />
                      </div>
                    </details>
                  ) : null}
                </div>
              )}

              <FormFooter
                sectionId="direcciones"
                isCreating={isCreating}
                isSubmitting={isSubmitting}
                formError={formError}
                validationError={
                  submitCount > 0 &&
                  (errors.addresses || errors.sharedDays) &&
                  !formError
                    ? "Revisa los campos marcados en rojo."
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
