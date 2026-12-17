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
import { listProducts, putProduct } from "@/api/account";
import {
  useAccount,
  useCreateProduct,
  useDeleteProduct,
  usePatchAccount,
  usePlans,
  useProducts,
} from "@/api/hooks";
import { queryKeys } from "@/api/query-keys";
import type { Product, ProductWrite } from "@/api/types";
import { accountNav } from "@/components/account/account-nav";
import { AccountSectionAnalytics } from "@/components/account/account-section-analytics";
import { FormFooter } from "@/components/account/form-footer";
import { SectionHeader } from "@/components/account/section-header";
import { OnboardingProgress } from "@/components/account/onboarding-progress";
import {
  UpgradePlanCallout,
  buildSalesMailto,
} from "@/components/account/upgrade-plan-callout";
import { useAccordionOpenIds } from "@/components/account/use-accordion-open-ids";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Callout } from "@/components/ui/callout";
import { CurrencySelect } from "@/components/ui/currency-select";
import { SortableList, SortableItem, DragHandle } from "@/components/ui/sortable-list";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import { UndoBanner } from "@/components/ui/undo-banner";
import {
  trackAccountSectionSaveFailed,
  trackAccountSectionSaveSuccess,
} from "@/lib/account-analytics";
import { ANALYTICS_SECTIONS } from "@/lib/analytics-events";
import { accountErrorMessage } from "@/lib/account-messages";
import { cn } from "@/lib/cn";
import { nextOnboardingSection } from "@/lib/onboarding";
import {
  PRICE_DECIMAL_PATTERN,
  formatMinorAsDecimal,
  parseDecimalToMinor,
} from "@/lib/money";
import { parseProductMeta, stripProductMeta } from "@/lib/product-meta";
import { useUndoDelete } from "@/hooks/use-undo-delete";
import { useDraft, DraftSync } from "@/hooks/use-draft";
import { ScrollToError } from "@/hooks/use-scroll-to-error";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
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
  errors: FormikErrors<ProductsFormValues>;
  items: { clientId: string }[];
  accordion: { openOnly: (id: string) => void };
}) {
  const prevRef = useRef(0);
  useEffect(() => {
    if (submitCount <= prevRef.current) return;
    prevRef.current = submitCount;
    if (!Array.isArray(errors?.items)) return;
    const idx = (errors.items as (FormikErrors<ProductEntry> | undefined)[]).findIndex(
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

const productosNav = accountNav.find(
  (item) => item.href === "/cuenta/productos",
)!;

const NAME_MAX = 160;
const DESCRIPTION_MAX = 4000;
const PLANS_MAX = 10;
const PLAN_NAME_MAX = 80;
const RULES_MAX = 2000;
const DEFAULT_CURRENCY = "USD";

/** Base caps when the user has no plan (basic tier). */
const SERVICES_BASE_CAP = 10;
const PRODUCTS_BASE_CAP = 0;

type PlanEntry = {
  name: string;
  price: string;
  rules: string;
};

type ProductEntry = {
  clientId: string;
  serverId?: string;
  kind: "product" | "service";
  name: string;
  description: string;
  price: string;
  priceRules: string;
  pricingRules: string;
  plans: PlanEntry[];
  currency: string;
  imageUrl: string;
};

type ProductsFormValues = {
  items: ProductEntry[];
  productRules: string;
};

function newClientId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function emptyPlan(): PlanEntry {
  return { name: "", price: "", rules: "" };
}

function emptyProductEntry(
  kind: "product" | "service" = "service",
): ProductEntry {
  return {
    clientId: newClientId(),
    kind,
    name: "",
    description: "",
    price: "",
    priceRules: "",
    pricingRules: "",
    plans: kind === "service" ? [emptyPlan()] : [],
    currency: DEFAULT_CURRENCY,
    imageUrl: "",
  };
}

function entryFromProduct(product: Product): ProductEntry {
  const meta = parseProductMeta(product.description);
  const kind =
    product.kind === "product" || product.kind === "service"
      ? product.kind
      : meta?.kind === "product"
        ? "product"
        : "service";
  const plansSource =
    product.plans?.length ? product.plans : meta?.plans?.length ? meta.plans : null;
  const plans =
    kind === "service"
      ? plansSource
        ? plansSource.map((plan) => ({
            name: plan.name,
            price: formatMinorAsDecimal(plan.priceMinor),
            rules: plan.rules ?? "",
          }))
        : [
            {
              name: "Plan",
              price: formatMinorAsDecimal(product.priceMinor),
              rules: "",
            },
          ]
      : [];
  return {
    clientId: product.id,
    serverId: product.id,
    kind,
    name: product.name,
    description: stripProductMeta(product.description ?? ""),
    price:
      kind === "product" ? formatMinorAsDecimal(product.priceMinor) : "",
    priceRules: product.priceRules ?? meta?.priceRules ?? "",
    pricingRules: product.pricingRules ?? meta?.pricingRules ?? "",
    plans,
    currency: product.currency || DEFAULT_CURRENCY,
    imageUrl: product.imageUrls?.[0] ?? "",
  };
}

function productTitle(entry: ProductEntry, displayIndex: number) {
  return entry.name.trim() || `Ítem ${displayIndex + 1}`;
}

function priceSummary(entry: ProductEntry) {
  if (entry.kind === "product") {
    return entry.price.trim()
      ? `${entry.currency} ${entry.price.trim()}`
      : null;
  }
  const priced = entry.plans
    .map((plan) => parseDecimalToMinor(plan.price))
    .filter((value): value is number => value !== null);
  if (priced.length === 0) return null;
  const lowest = Math.min(...priced);
  return `desde ${entry.currency} ${formatMinorAsDecimal(lowest)}`;
}

function toProductWrite(entry: ProductEntry): ProductWrite {
  const currency = entry.currency.trim().toUpperCase() || DEFAULT_CURRENCY;
  const description =
    stripProductMeta(entry.description).trim() || null;

  if (entry.kind === "service") {
    const plans = entry.plans.map((plan) => {
      const priceMinor = parseDecimalToMinor(plan.price);
      if (priceMinor === null) {
        throw new Error("Precio de plan inválido.");
      }
      return {
        name: plan.name.trim(),
        priceMinor,
        rules: plan.rules.trim() || null,
      };
    });
    const priceMinor = Math.min(...plans.map((plan) => plan.priceMinor));
    return {
      name: entry.name.trim(),
      description,
      kind: "service",
      priceMinor,
      priceRules: null,
      pricingRules: entry.pricingRules.trim() || null,
      plans,
      currency,
      imageUrls: entry.imageUrl.trim() ? [entry.imageUrl.trim()] : [],
    };
  }

  const priceMinor = parseDecimalToMinor(entry.price);
  if (priceMinor === null) {
    throw new Error("Precio inválido.");
  }

  return {
    name: entry.name.trim(),
    description,
    kind: "product",
    priceMinor,
    priceRules: entry.priceRules.trim() || null,
    pricingRules: null,
    plans: [],
    currency,
    imageUrls: entry.imageUrl.trim() ? [entry.imageUrl.trim()] : [],
  };
}

function showError(
  submitCount: number,
  touched: boolean | undefined,
  error: string | undefined,
) {
  return (submitCount > 0 || touched) && error ? error : undefined;
}

const priceFieldSchema = Yup.string()
  .trim()
  .required("Escribe el precio.")
  .matches(
    PRICE_DECIMAL_PATTERN,
    "Usa un precio válido, por ejemplo 15 o 15.50.",
  )
  .test(
    "parse-price",
    "Usa un precio válido, por ejemplo 15 o 15.50.",
    (value) => (value ? parseDecimalToMinor(value) !== null : false),
  );

const rulesFieldSchema = Yup.string()
  .trim()
  .max(RULES_MAX, `Máximo ${RULES_MAX} caracteres.`);

const planSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("Escribe el nombre del plan.")
    .max(PLAN_NAME_MAX, `Máximo ${PLAN_NAME_MAX} caracteres.`),
  price: priceFieldSchema,
  rules: rulesFieldSchema,
});

const baseEntrySchema = Yup.object({
  kind: Yup.mixed<"product" | "service">()
    .oneOf(["product", "service"])
    .required(),
  name: Yup.string()
    .trim()
    .required("Escribe el nombre.")
    .max(NAME_MAX, `Máximo ${NAME_MAX} caracteres.`),
  description: Yup.string()
    .trim()
    .required("Escribe la descripción.")
    .max(DESCRIPTION_MAX, `Máximo ${DESCRIPTION_MAX} caracteres.`),
  currency: Yup.string()
    .trim()
    .required("Escribe la moneda.")
    .length(3, "Usa el código de 3 letras, por ejemplo USD."),
});

const productEntrySchema = baseEntrySchema.shape({
  price: priceFieldSchema,
  priceRules: rulesFieldSchema,
  pricingRules: Yup.string().trim(),
  plans: Yup.array().max(0),
});

const serviceEntrySchema = baseEntrySchema.shape({
  price: Yup.string().trim(),
  priceRules: Yup.string().trim(),
  pricingRules: rulesFieldSchema,
  plans: Yup.array()
    .of(planSchema)
    .min(1, "Agrega al menos un plan.")
    .max(PLANS_MAX, `Máximo ${PLANS_MAX} planes.`),
});

function assignYupErrors(
  error: Yup.ValidationError,
  entryError: FormikErrors<ProductEntry>,
) {
  for (const item of error.inner.length ? error.inner : [error]) {
    if (!item.path) {
      if (item.message) {
        entryError.plans = item.message as unknown as FormikErrors<PlanEntry>[];
      }
      continue;
    }

    const planMatch =
      /^plans(?:\[(\d+)\]|\.(\d+))\.(name|price|rules)$/.exec(item.path);
    if (planMatch) {
      const planIndex = Number(planMatch[1] ?? planMatch[2]);
      const field = planMatch[3] as "name" | "price" | "rules";
      const plans = Array.isArray(entryError.plans)
        ? [...(entryError.plans as FormikErrors<PlanEntry>[])]
        : [];
      plans[planIndex] = {
        ...plans[planIndex],
        [field]: item.message,
      };
      entryError.plans = plans;
      continue;
    }

    if (item.path === "plans") {
      entryError.plans = item.message as never;
      continue;
    }

    (entryError as Record<string, string>)[item.path] = item.message;
  }
}

async function validateProductsForm(
  values: ProductsFormValues,
): Promise<FormikErrors<ProductsFormValues>> {
  const errors: FormikErrors<ProductsFormValues> = {};
  const itemErrors: FormikErrors<ProductEntry>[] = [];

  if (values.items.length === 0) {
    errors.items =
      "Agrega al menos un producto o servicio." as unknown as FormikErrors<ProductEntry>[];
    return errors;
  }

  for (const entry of values.items) {
    const entryError: FormikErrors<ProductEntry> = {};
    const schema =
      entry.kind === "service" ? serviceEntrySchema : productEntrySchema;
    try {
      await schema.validate(entry, { abortEarly: false });
    } catch (error) {
      if (error instanceof Yup.ValidationError) {
        assignYupErrors(error, entryError);
      }
    }
    itemErrors.push(entryError);
  }

  if (itemErrors.some((entry) => Object.keys(entry).length > 0)) {
    errors.items = itemErrors;
  }

  if (values.productRules && values.productRules.length > RULES_MAX) {
    errors.productRules = `Máximo ${RULES_MAX} caracteres.`;
  }

  return errors;
}
async function fetchAllProducts() {
  const items: Product[] = [];
  let cursor: string | undefined;
  do {
    const page = await listProducts({ limit: 50, cursor });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}

/** Returns true when a plan cap allows at least one item of that kind. */
function capAllows(cap: number | "unlimited" | undefined): boolean {
  if (cap === "unlimited") return true;
  if (typeof cap === "number") return cap > 0;
  return false;
}

/** Returns the numeric limit from a plan cap, or Infinity for "unlimited". */
function capLimit(cap: number | "unlimited" | undefined): number {
  if (cap === "unlimited") return Infinity;
  if (typeof cap === "number") return cap;
  return Infinity;
}

export function ProductsPage() {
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

  const showServicesTab = plan ? capAllows(plan.servicesCap) : true;
  const showProductsTab = plan ? capAllows(plan.productsCap) : false;
  const servicesLimit = plan
    ? capLimit(plan.servicesCap)
    : SERVICES_BASE_CAP;
  const productsLimit = plan
    ? capLimit(plan.productsCap)
    : PRODUCTS_BASE_CAP;

  const defaultTab: "service" | "product" = showServicesTab
    ? "service"
    : "product";

  const [activeTab, setActiveTab] = useState<"service" | "product">(defaultTab);

  const patchAccount = usePatchAccount();
  const productsQuery = useProducts(
    { limit: 50 },
    { enabled: Boolean(account.data) },
  );
  const createProduct = useCreateProduct();
  const deleteProduct = useDeleteProduct();
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  /** Counts successful saves so the footer can flash "✓ Guardado". */
  const saveCountRef = useRef(0);
  const [saveCount, setSaveCount] = useState(0);

  const undo = useUndoDelete<ProductEntry>();

  const draft = useDraft<ProductsFormValues>("productos");
  /** True when the user has no products yet (first-time setup). */
  const isCreating = (productsQuery.data?.items ?? []).length === 0;

  const initialValues = useMemo<ProductsFormValues>(() => {
    const items = productsQuery.data?.items ?? [];
    const productRules = account.data?.productRules ?? "";
    const base =
      items.length === 0
        ? { items: [emptyProductEntry(defaultTab)], productRules }
        : { items: items.map(entryFromProduct), productRules };
    const saved = draft.loadDraft();
    return saved ?? base;
  }, [productsQuery.data?.items, defaultTab, account.data?.productRules]); // eslint-disable-line react-hooks/exhaustive-deps

  // All items start collapsed; newly added items open via accordion.openOnly().
  const accordion = useAccordionOpenIds(null);

  async function onSubmit(
    values: ProductsFormValues,
    helpers: FormikHelpers<ProductsFormValues>,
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
      const existing = await fetchAllProducts();
      const keptServerIds = new Set(
        values.items
          .map((entry) => entry.serverId)
          .filter((id): id is string => Boolean(id)),
      );

      // Create / update first so a failed write never leaves the catalog empty.
      for (const entry of values.items) {
        const body = toProductWrite(entry);
        if (entry.serverId) {
          await putProduct(entry.serverId, body);
        } else {
          const created = await createProduct.mutateAsync(body);
          entry.serverId = created.id;
          keptServerIds.add(created.id);
        }
      }

      for (const product of existing) {
        if (!keptServerIds.has(product.id)) {
          await deleteProduct.mutateAsync(product.id);
        }
      }

      await patchAccount.mutateAsync({
        productRules: values.productRules.trim() || null,
      });

      await queryClient.invalidateQueries({
        queryKey: queryKeys.products.all,
      });
      await productsQuery.refetch();
      trackAccountSectionSaveSuccess(ANALYTICS_SECTIONS.PRODUCTOS, {
        pagePath: "/cuenta/productos",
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
        const next = nextOnboardingSection("productos");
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
        ANALYTICS_SECTIONS.PRODUCTOS,
        error,
        "/cuenta/productos",
      );
      setFormError(accountErrorMessage(error));
      helpers.setSubmitting(false);
    }
  }

  if (account.isLoading || (account.data && productsQuery.isLoading)) {
    return <SkeletonList items={3} />;
  }

  if (account.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{productosNav.label}</h1>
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
        <h1 className="text-page-title">{productosNav.label}</h1>
        <Callout>
          Primero completa y guarda los datos del negocio. Después podrás
          agregar productos y servicios.
        </Callout>
      </div>
    );
  }

  if (productsQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page-title">{productosNav.label}</h1>
        <p role="alert" className="form-error text-body font-semibold">
          {accountErrorMessage(productsQuery.error)}
        </p>
        <Button type="button" onClick={() => void productsQuery.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSectionAnalytics section={ANALYTICS_SECTIONS.PRODUCTOS} />
      <SectionHeader title={productosNav.label} />
      <OnboardingProgress currentSection="productos" isCreating={isCreating} />

      <Formik<ProductsFormValues>
        initialValues={initialValues}
        enableReinitialize
        validate={validateProductsForm}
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
          function addItem() {
            if (atCap) return;
            const entry = emptyProductEntry(activeTab);
            void setFieldValue("items", [...values.items, entry]);
            accordion.openOnly(entry.clientId);
          }

          function removeItem(clientId: string) {
            const idx = values.items.findIndex(
              (e) => e.clientId === clientId,
            );
            const item = values.items[idx];
            if (item) {
              undo.capture(
                item,
                idx,
                item.name.trim() || "Ítem sin nombre",
              );
            }

            const remaining = values.items.filter(
              (entry) => entry.clientId !== clientId,
            );
            const tabRemaining = remaining.filter(
              (entry) => entry.kind === activeTab,
            );

            if (remaining.length === 0) {
              // Last item overall — replace with empty of current tab kind
              const replacement = emptyProductEntry(activeTab);
              void setFieldValue("items", [replacement]);
              accordion.replaceOpenIds([replacement.clientId]);
              return;
            }

            if (tabRemaining.length === 0) {
              // Last of this tab — just remove, show empty state
              void setFieldValue("items", remaining);
              accordion.close(clientId);
              return;
            }

            void setFieldValue("items", remaining);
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

          function restoreItem(item: ProductEntry, index: number) {
            const next = [...values.items];
            next.splice(index, 0, item);
            void setFieldValue("items", next);
            accordion.openOnly(item.clientId);
          }

          // Map items for the active tab, keeping their original indices.
          const filteredItems = values.items
            .map((entry, index) => ({ entry, index }))
            .filter(({ entry }) => entry.kind === activeTab);

          const activeLimit =
            activeTab === "service" ? servicesLimit : productsLimit;
          const atCap = filteredItems.length >= activeLimit;

          const addLabel =
            activeTab === "service"
              ? "+ Agregar servicio"
              : "+ Agregar producto";

          const emptyState =
            activeTab === "service"
              ? { icon: "🛎️", title: "No tienes servicios", desc: "Agrega tu primer servicio para que tus clientes puedan consultarlo." }
              : { icon: "📦", title: "No tienes productos", desc: "Agrega tu primer producto con precio, descripción y foto." };

          return (
            <form
              className="flex flex-col gap-5"
              onSubmit={handleSubmit}
              noValidate
            >
              <UnsavedGuard dirty={dirty} isSubmitting={isSubmitting} />
              <DraftSync values={values} dirty={dirty} draftKey="productos" />
              <ScrollToError submitCount={submitCount} errors={errors} />
              <AutoExpandErrors
                submitCount={submitCount}
                errors={errors}
                items={values.items}
                accordion={accordion}
              />
              {/* Tabs */}
              <div className="flex gap-1 rounded-control border border-border bg-canvas p-1">
                {showServicesTab ? (
                  <button
                    type="button"
                    className={cn(
                      "rounded-control px-4 py-2 text-label font-semibold transition-colors",
                      activeTab === "service"
                        ? "bg-surface text-ink shadow-sm"
                        : "text-muted hover:text-ink",
                    )}
                    onClick={() => setActiveTab("service")}
                  >
                    Servicios
                  </button>
                ) : null}
                {showProductsTab ? (
                  <button
                    type="button"
                    className={cn(
                      "rounded-control px-4 py-2 text-label font-semibold transition-colors",
                      activeTab === "product"
                        ? "bg-surface text-ink shadow-sm"
                        : "text-muted hover:text-ink",
                    )}
                    onClick={() => setActiveTab("product")}
                  >
                    Productos
                  </button>
                ) : null}
              </div>

              {/* Proactive upgrade: unlock products tab */}
              {!showProductsTab && !isTopPlan ? (
                <UpgradePlanCallout
                  isTopPlan={isTopPlan}
                  isSubmitting={isSubmitting}
                  description="Tu plan actual solo incluye servicios. Con un plan superior puedes agregar productos con precios, fotos y descripción."
                  buttonLabel="Ver Planes"
                  onUpgradeClick={() => {
                    postSaveActionRef.current = "plans";
                    void submitForm();
                  }}
                />
              ) : null}

              {/* ── Rules for AI — above the items array ── */}
              <details className="group/prules rounded-control border border-border bg-surface">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                  <span
                    className="text-meta text-muted transition-transform group-open/prules:rotate-90"
                    aria-hidden
                  >
                    ▸
                  </span>
                  <h2 className="text-section font-semibold text-muted">
                    Reglas de productos para el asistente
                  </h2>
                </summary>
                <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
                  <TextArea
                    label="Reglas o contexto adicional"
                    name="productRules"
                    autoCapitalize="sentences"
                    value={values.productRules}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    hint="Texto libre que el asistente AI usará para interpretar mejor tus productos y servicios. Máximo 2000 caracteres."
                    error={showError(
                      submitCount,
                      touched.productRules,
                      errors.productRules,
                    )}
                    disabled={isSubmitting}
                    maxLength={2000}
                    example="Todos los planes incluyen acceso a duchas y vestidores"
                  />
                </div>
              </details>

              <UndoBanner undo={undo} onRestore={restoreItem} />

              {/* Item list */}
              <div className="flex flex-col gap-2">
                {filteredItems.length === 0 ? (
                  <EmptyState
                    icon={emptyState.icon}
                    title={emptyState.title}
                    description={emptyState.desc}
                    action={
                      !atCap ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isSubmitting}
                          onClick={addItem}
                        >
                          {addLabel}
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <SortableList
                    items={filteredItems.map(({ entry }) => entry.clientId)}
                    onReorder={reorderItems}
                    disabled={isSubmitting}
                  >
                  {filteredItems.map(({ entry, index }, displayIndex) => {
                    const isOpen = accordion.isOpen(entry.clientId);
                    const entryErrors = Array.isArray(errors.items)
                      ? (errors.items[index] as
                          | FormikErrors<ProductEntry>
                          | undefined)
                      : undefined;
                    const entryTouched = Array.isArray(touched.items)
                      ? (touched.items[index] as
                          | FormikTouched<ProductEntry>
                          | undefined)
                      : undefined;
                    const summary = priceSummary(entry);

                    return (
                      <SortableItem key={entry.clientId} id={entry.clientId} disabled={isSubmitting}>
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
                            onClick={() =>
                              accordion.toggleOpen(entry.clientId)
                            }
                          >
                            <span className="flex min-w-0 flex-col gap-1">
                              <span className="truncate text-label font-semibold text-ink">
                                {productTitle(entry, displayIndex)}
                              </span>
                              {summary ? (
                                <span className="text-meta text-muted">
                                  {summary}
                                </span>
                              ) : null}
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
                          <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
                            {/* ── Service / Product details (expanded by default) ── */}
                            <details
                              open
                              className="group/details rounded-control border border-border bg-surface"
                            >
                              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                                <span
                                  className="text-meta text-muted transition-transform group-open/details:rotate-90"
                                  aria-hidden
                                >
                                  ▸
                                </span>
                                <h3 className="text-section font-semibold text-ink">
                                  {entry.kind === "service"
                                    ? "Detalles del servicio"
                                    : "Detalles del producto"}
                                </h3>
                              </summary>
                              <div className="flex flex-col gap-5 border-t border-border px-4 py-4">
                                <TextField
                                  label="Nombre"
                                  name={`items.${index}.name`}
                                  autoCapitalize="sentences"
                                  enterKeyHint="next"
                                  value={entry.name}
                                  onChange={handleChange}
                                  onBlur={handleBlur}
                                  error={showError(
                                    submitCount,
                                    entryTouched?.name,
                                    entryErrors?.name,
                                  )}
                                  disabled={isSubmitting}
                                  maxLength={NAME_MAX}
                                  required
                                  example="Combo Familiar"
                                />

                                <TextArea
                                  label="Descripción"
                                  name={`items.${index}.description`}
                                  autoCapitalize="sentences"
                                  value={entry.description}
                                  onChange={handleChange}
                                  onBlur={handleBlur}
                                  hint={`Hasta ${DESCRIPTION_MAX} caracteres.`}
                                  error={showError(
                                    submitCount,
                                    entryTouched?.description,
                                    entryErrors?.description,
                                  )}
                                  disabled={isSubmitting}
                                  maxLength={DESCRIPTION_MAX}
                                  required
                                  example="4 hamburguesas, papas y bebidas"
                                />

                                <TextField
                                  label="URL de imagen"
                                  name={`items.${index}.imageUrl`}
                                  value={entry.imageUrl}
                                  onChange={handleChange}
                                  onBlur={handleBlur}
                                  hint="Pega la URL de una imagen del producto o servicio."
                                  disabled={isSubmitting}
                                  maxLength={2000}
                                  example="https://ejemplo.com/imagen.jpg"
                                />

                                <CurrencySelect
                                  label="Moneda"
                                  name={`items.${index}.currency`}
                                  value={entry.currency}
                                  onChange={handleChange}
                                  onBlur={handleBlur}
                                  error={showError(
                                    submitCount,
                                    entryTouched?.currency,
                                    entryErrors?.currency,
                                  )}
                                  disabled={isSubmitting}
                                  className="sm:max-w-64"
                                  required
                                />

                                {entry.kind === "product" ? (
                                  <>
                                    <TextField
                                      label="Precio unitario"
                                      name={`items.${index}.price`}
                                      inputMode="decimal"
                                      enterKeyHint="next"
                                      placeholder="15.00"
                                      value={entry.price}
                                      onChange={handleChange}
                                      onBlur={handleBlur}
                                      hint="Usa punto o coma para decimales."
                                      error={showError(
                                        submitCount,
                                        entryTouched?.price,
                                        entryErrors?.price,
                                      )}
                                      disabled={isSubmitting}
                                      required
                                      example="12.50"
                                    />
                                    <TextArea
                                      label="Reglas del precio"
                                      name={`items.${index}.priceRules`}
                                      autoCapitalize="sentences"
                                      value={entry.priceRules}
                                      onChange={handleChange}
                                      onBlur={handleBlur}
                                      hint={`Indicaciones para el agente de IA, por ejemplo descuentos. Hasta ${RULES_MAX} caracteres.`}
                                      error={showError(
                                        submitCount,
                                        entryTouched?.priceRules,
                                        entryErrors?.priceRules,
                                      )}
                                      disabled={isSubmitting}
                                      maxLength={RULES_MAX}
                                      example="2×1 los martes, 10% desc. en pedidos mayores a $30"
                                    />
                                  </>
                                ) : (
                                  <TextArea
                                    label="Reglas generales de precios"
                                    name={`items.${index}.pricingRules`}
                                    autoCapitalize="sentences"
                                    value={entry.pricingRules}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    hint={`Aplica a todo el servicio, por ejemplo inscripción anual. Hasta ${RULES_MAX} caracteres.`}
                                    error={showError(
                                      submitCount,
                                      entryTouched?.pricingRules,
                                      entryErrors?.pricingRules,
                                    )}
                                    disabled={isSubmitting}
                                    maxLength={RULES_MAX}
                                    example="Inscripción anual $50, descuento familiar 15%"
                                  />
                                )}
                              </div>
                            </details>

                            {/* ── Plans section (services only) ── */}
                            {entry.kind === "service" ? (
                              <div className="flex flex-col gap-3">
                                <div>
                                  <h2 className="text-section font-semibold text-ink">
                                    Planes y precios
                                  </h2>
                                  <p className="text-meta text-muted">
                                    Un servicio puede tener varios planes, por
                                    ejemplo Mensual o 8 clases. Hasta{" "}
                                    {PLANS_MAX}.
                                  </p>
                                </div>
                                {entry.plans.map((plan, planIndex) => {
                                  const planErrors = Array.isArray(
                                    entryErrors?.plans,
                                  )
                                    ? (entryErrors.plans[
                                        planIndex
                                      ] as
                                        | FormikErrors<PlanEntry>
                                        | undefined)
                                    : undefined;
                                  const planTouched = Array.isArray(
                                    entryTouched?.plans,
                                  )
                                    ? entryTouched.plans[planIndex]
                                    : undefined;

                                  const planTitle =
                                    plan.name.trim() ||
                                    `Plan ${planIndex + 1}`;
                                  const planPriceSummary =
                                    plan.price.trim()
                                      ? `${entry.currency} ${plan.price.trim()}`
                                      : null;

                                  return (
                                    <details
                                      key={`${entry.clientId}-plan-${planIndex}`}
                                      className="group/plan rounded-control border border-border bg-surface"
                                    >
                                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
                                        <span className="flex min-w-0 items-center gap-2">
                                          <span
                                            className="text-meta text-muted transition-transform group-open/plan:rotate-90"
                                            aria-hidden
                                          >
                                            ▸
                                          </span>
                                          <span className="truncate text-label font-semibold text-ink">
                                            {planTitle}
                                          </span>
                                          {planPriceSummary ? (
                                            <span className="whitespace-nowrap text-meta text-muted">
                                              — {planPriceSummary}
                                            </span>
                                          ) : null}
                                        </span>
                                        <Button
                                          type="button"
                                          variant="secondary"
                                          disabled={
                                            isSubmitting ||
                                            entry.plans.length <= 1
                                          }
                                          onClick={(event) => {
                                            event.preventDefault();
                                            const next =
                                              entry.plans.filter(
                                                (_item, i) =>
                                                  i !== planIndex,
                                              );
                                            void setFieldValue(
                                              `items.${index}.plans`,
                                              next.length > 0
                                                ? next
                                                : [emptyPlan()],
                                            );
                                          }}
                                        >
                                          Quitar
                                        </Button>
                                      </summary>
                                      <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
                                        <div className="grid gap-3 sm:grid-cols-[1fr_8rem] sm:items-end">
                                          <TextField
                                            label="Nombre del plan"
                                            name={`items.${index}.plans.${planIndex}.name`}
                                            autoCapitalize="sentences"
                                            enterKeyHint="next"
                                            placeholder="Mensual"
                                            value={plan.name}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            error={showError(
                                              submitCount,
                                              Boolean(planTouched?.name),
                                              planErrors?.name,
                                            )}
                                            disabled={isSubmitting}
                                            maxLength={PLAN_NAME_MAX}
                                            required
                                            example="Mensual"
                                          />
                                          <TextField
                                            label="Precio"
                                            name={`items.${index}.plans.${planIndex}.price`}
                                            inputMode="decimal"
                                            enterKeyHint="next"
                                            placeholder="15.00"
                                            value={plan.price}
                                            onChange={handleChange}
                                            onBlur={handleBlur}
                                            error={showError(
                                              submitCount,
                                              Boolean(planTouched?.price),
                                              planErrors?.price,
                                            )}
                                            disabled={isSubmitting}
                                            required
                                            example="29.99"
                                          />
                                        </div>
                                        <TextArea
                                          label="Reglas del plan"
                                          name={`items.${index}.plans.${planIndex}.rules`}
                                          autoCapitalize="sentences"
                                          value={plan.rules}
                                          onChange={handleChange}
                                          onBlur={handleBlur}
                                          hint={`Condiciones de este plan para el agente de IA. Hasta ${RULES_MAX} caracteres.`}
                                          error={showError(
                                            submitCount,
                                            Boolean(planTouched?.rules),
                                            planErrors?.rules,
                                          )}
                                          disabled={isSubmitting}
                                          maxLength={RULES_MAX}
                                          example="Incluye 8 clases al mes, no acumulables"
                                        />
                                      </div>
                                    </details>
                                  );
                                })}
                                {typeof entryErrors?.plans === "string" &&
                                submitCount > 0 ? (
                                  <p
                                    role="alert"
                                    className="form-error text-label font-semibold"
                                  >
                                    {entryErrors.plans}
                                  </p>
                                ) : null}
                                <Button
                                  type="button"
                                  variant="secondary"
                                  className="w-full sm:w-auto"
                                  disabled={
                                    isSubmitting ||
                                    entry.plans.length >= PLANS_MAX
                                  }
                                  onClick={() =>
                                    void setFieldValue(
                                      `items.${index}.plans`,
                                      [...entry.plans, emptyPlan()],
                                    )
                                  }
                                >
                                  + Agregar plan
                                </Button>
                              </div>
                            ) : null}

                            <div>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={isSubmitting}
                                onClick={() => removeItem(entry.clientId)}
                              >
                                Eliminar ítem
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
                )}
              </div>

              {atCap ? (
                <UpgradePlanCallout
                  isTopPlan={isTopPlan}
                  isSubmitting={isSubmitting}
                  description={
                    activeTab === "service"
                      ? `Has alcanzado el límite de ${activeLimit === Infinity ? "" : activeLimit + " "}servicios de tu plan. Mejora tu plan para agregar más servicios.`
                      : `Has alcanzado el límite de ${activeLimit === Infinity ? "" : activeLimit + " "}productos de tu plan. Mejora tu plan para agregar más productos.`
                  }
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
                    disabled={isSubmitting}
                    onClick={addItem}
                  >
                    {addLabel}
                  </Button>
                </div>
              )}

              <FormFooter
                sectionId="productos"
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
