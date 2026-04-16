import { Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { InvoiceStatusBadge, InvoiceTypeBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useInvoice, useProcessInvoice, useUpdateInvoice } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import type { TranslationKey } from '@/hooks/useTranslation';
import { formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type {
  BankAccount,
  CreateInvoiceRequest,
  Invoice,
  InvoiceItem,
  InvoiceSummary,
  Party,
} from '@/types';

type AdditionalFieldValue = string | number | boolean | null;

const EMPTY_SUMMARY: InvoiceSummary = {
  netAmount: null,
  discountAmount: null,
  shippingAmount: null,
  additionalCharges: null,
  vatAmount: null,
  totalAmount: null,
  paidAmount: null,
  amountDue: null,
};

const SUMMARY_FIELD_KEYS: { key: keyof InvoiceSummary; labelKey: TranslationKey; emphasis?: boolean }[] = [
  { key: 'netAmount', labelKey: 'summary.netAmount' },
  { key: 'discountAmount', labelKey: 'summary.discountAmount' },
  { key: 'shippingAmount', labelKey: 'summary.shippingAmount' },
  { key: 'additionalCharges', labelKey: 'summary.additionalCharges' },
  { key: 'vatAmount', labelKey: 'summary.vatAmount' },
  { key: 'totalAmount', labelKey: 'summary.totalAmount', emphasis: true },
  { key: 'paidAmount', labelKey: 'summary.paidAmount' },
  { key: 'amountDue', labelKey: 'summary.amountDue', emphasis: true },
];

function parseAdditionalFieldValue(value: string): AdditionalFieldValue {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.toLowerCase() === 'true') return true;
  if (trimmed.toLowerCase() === 'false') return false;
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isNaN(num) && normalized !== '') return num;
  return value;
}

const EMPTY_PARTY: Party = {
  name: '',
  taxId: '',
  registrationId: '',
  address: '',
  city: '',
  postalCode: '',
  country: '',
  phone: '',
  email: '',
  bankAccounts: [],
};

const PARTY_FIELD_KEYS: { key: keyof Party; labelKey: TranslationKey }[] = [
  { key: 'name', labelKey: 'party.name' },
  { key: 'taxId', labelKey: 'party.taxId' },
  { key: 'registrationId', labelKey: 'party.registrationId' },
  { key: 'address', labelKey: 'party.address' },
  { key: 'city', labelKey: 'party.city' },
  { key: 'postalCode', labelKey: 'party.postalCode' },
  { key: 'country', labelKey: 'party.country' },
  { key: 'phone', labelKey: 'party.phone' },
  { key: 'email', labelKey: 'party.email' },
];

interface FormState {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  servicePeriod: string;
  placeOfIssue: string;
  currency: string;
  paymentMethod: string;
  supplierParty: Party;
  customerParty: Party;
  items: InvoiceItem[];
  summary: InvoiceSummary;
  additionalFields: Array<{ key: string; value: AdditionalFieldValue }>;
  notes: string;
}

function mergeParty(base: Party | undefined, fallbackName: string, legacyBank?: string | null): Party {
  const merged: Party = { ...EMPTY_PARTY, name: fallbackName, ...(base ?? {}) };
  if (!merged.bankAccounts || merged.bankAccounts.length === 0) {
    const legacy = base?.bankAccount ?? legacyBank;
    merged.bankAccounts = legacy ? [{ accountNumber: legacy, bankName: null }] : [];
  }
  return merged;
}

function invoiceToForm(invoice: Invoice): FormState {
  return {
    invoiceNumber: invoice.invoiceNumber ?? '',
    invoiceDate: invoice.invoiceDate ?? '',
    dueDate: invoice.dueDate ?? '',
    servicePeriod: invoice.servicePeriod ?? '',
    placeOfIssue: invoice.placeOfIssue ?? '',
    currency: invoice.currency ?? 'MKD',
    paymentMethod: invoice.paymentMethod ?? '',
    supplierParty: mergeParty(invoice.supplierParty, invoice.supplier, invoice.supplierBankAccount),
    customerParty: mergeParty(invoice.customerParty, invoice.customer, null),
    items: invoice.items.map((i) => ({ ...i })),
    summary: {
      ...EMPTY_SUMMARY,
      netAmount: invoice.summary?.netAmount ?? invoice.netAmount ?? null,
      vatAmount: invoice.summary?.vatAmount ?? invoice.vatAmount ?? null,
      totalAmount: invoice.summary?.totalAmount ?? invoice.totalAmount ?? null,
      discountAmount: invoice.summary?.discountAmount ?? null,
      shippingAmount: invoice.summary?.shippingAmount ?? null,
      additionalCharges: invoice.summary?.additionalCharges ?? null,
      paidAmount: invoice.summary?.paidAmount ?? null,
      amountDue: invoice.summary?.amountDue ?? null,
    },
    additionalFields: Object.entries(invoice.additionalFields ?? {}).map(([key, value]) => ({
      key,
      value,
    })),
    notes: invoice.notes ?? '',
  };
}

export function InvoiceDetail() {
  const invoiceId = useAppStore((s) => s.detailInvoiceId);
  const close = useAppStore((s) => s.closeInvoiceDetail);
  const { data: invoice } = useInvoice(invoiceId);
  const { data: companies = [] } = useCompanies();
  const processMutation = useProcessInvoice();
  const updateMutation = useUpdateInvoice();
  const { t } = useTranslation();

  const [form, setForm] = useState<FormState | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (invoice) {
      setForm(invoiceToForm(invoice));
      setDirty(false);
    }
  }, [invoice]);

  if (!invoiceId) return null;

  const company = companies.find((c) => c.id === invoice?.companyId);

  const patch = (updater: (draft: FormState) => FormState) => {
    setForm((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
  };

  const setPartyField = (party: 'supplierParty' | 'customerParty', key: keyof Party, value: string) =>
    patch((d) => ({ ...d, [party]: { ...d[party], [key]: value } }));

  const setBankAccount = (
    party: 'supplierParty' | 'customerParty',
    idx: number,
    patchBank: Partial<BankAccount>,
  ) =>
    patch((d) => ({
      ...d,
      [party]: {
        ...d[party],
        bankAccounts: (d[party].bankAccounts ?? []).map((b, i) =>
          i === idx ? { ...b, ...patchBank } : b,
        ),
      },
    }));

  const addBankAccount = (party: 'supplierParty' | 'customerParty') =>
    patch((d) => ({
      ...d,
      [party]: {
        ...d[party],
        bankAccounts: [...(d[party].bankAccounts ?? []), { accountNumber: '', bankName: '' }],
      },
    }));

  const removeBankAccount = (party: 'supplierParty' | 'customerParty', idx: number) =>
    patch((d) => ({
      ...d,
      [party]: {
        ...d[party],
        bankAccounts: (d[party].bankAccounts ?? []).filter((_, i) => i !== idx),
      },
    }));

  const handleProcess = async () => {
    if (!invoice) return;
    try {
      await processMutation.mutateAsync(invoice.id);
      toast.success(t('invoiceDetail.processSuccess'));
    } catch {
      toast.error(t('invoiceDetail.processError'));
    }
  };

  const handleSave = async () => {
    if (!invoice || !form) return;

    const additionalFields: Record<string, AdditionalFieldValue> = {};
    for (const { key, value } of form.additionalFields) {
      if (key.trim()) additionalFields[key.trim()] = value;
    }

    const payload: CreateInvoiceRequest = {
      companyId: invoice.companyId,
      type: invoice.type,
      invoiceNumber: form.invoiceNumber,
      invoiceDate: form.invoiceDate,
      dueDate: form.dueDate,
      servicePeriod: form.servicePeriod || null,
      placeOfIssue: form.placeOfIssue || null,
      supplier: form.supplierParty.name ?? '',
      customer: form.customerParty.name ?? '',
      supplierParty: form.supplierParty,
      customerParty: form.customerParty,
      items: form.items,
      summary: form.summary,
      netAmount: form.summary.netAmount ?? 0,
      vatAmount: form.summary.vatAmount ?? 0,
      totalAmount: form.summary.totalAmount ?? form.summary.amountDue ?? 0,
      vatRate: form.items.find((i) => i.vatRate != null)?.vatRate ?? 0,
      status: invoice.status,
      supplierTaxId: form.supplierParty.taxId ?? undefined,
      supplierBankAccount: form.supplierParty.bankAccounts?.[0]?.accountNumber ?? undefined,
      paymentMethod: form.paymentMethod || undefined,
      currency: form.currency,
      additionalFields,
      fileUrl: invoice.fileUrl,
      notes: form.notes || undefined,
    };

    try {
      await updateMutation.mutateAsync({ id: invoice.id, payload });
      toast.success(t('invoiceDetail.saveSuccess'));
      setDirty(false);
    } catch {
      toast.error(t('invoiceDetail.saveError'));
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 left-0 z-40 lg:left-60">
      <aside className="flex h-full w-full flex-col overflow-hidden bg-slate-50 shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-slate-900">
                {invoice?.invoiceNumber || t('invoiceDetail.invoice')}
              </h2>
              {invoice && <InvoiceStatusBadge status={invoice.status} />}
              {invoice && <InvoiceTypeBadge type={invoice.type} />}
            </div>
            {company && <p className="mt-0.5 truncate text-xs text-slate-500">{company.name}</p>}
          </div>
          <div className="flex items-center gap-1">
            {dirty && (
              <Button
                onClick={handleSave}
                disabled={updateMutation.isPending}
                leftIcon={<Save size={14} />}
                className="!h-8 !px-3 !text-xs"
              >
                {t('invoiceDetail.save')}
              </Button>
            )}
            <button
              type="button"
              onClick={close}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label={t('invoiceDetail.close')}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {invoice && form && (
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <MetaField
                label={t('invoiceDetail.invoiceNumber')}
                value={form.invoiceNumber}
                onChange={(v) => patch((d) => ({ ...d, invoiceNumber: v }))}
              />
              <MetaField
                label={t('invoiceDetail.date')}
                type="date"
                value={form.invoiceDate}
                onChange={(v) => patch((d) => ({ ...d, invoiceDate: v }))}
                display={form.invoiceDate ? formatDate(form.invoiceDate) : undefined}
              />
              <MetaField
                label={t('invoiceDetail.dueDate')}
                type="date"
                value={form.dueDate}
                onChange={(v) => patch((d) => ({ ...d, dueDate: v }))}
                display={form.dueDate ? formatDate(form.dueDate) : undefined}
              />
              <MetaField
                label={t('invoiceDetail.period')}
                value={form.servicePeriod}
                onChange={(v) => patch((d) => ({ ...d, servicePeriod: v }))}
              />
              <MetaField
                label={t('invoiceDetail.placeOfIssue')}
                value={form.placeOfIssue}
                onChange={(v) => patch((d) => ({ ...d, placeOfIssue: v }))}
              />
              <MetaField
                label={t('invoiceDetail.currency')}
                value={form.currency}
                onChange={(v) => patch((d) => ({ ...d, currency: v }))}
              />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PartyCard
                title={t('invoiceDetail.supplier')}
                accent="indigo"
                party={form.supplierParty}
                onChange={(key, value) => setPartyField('supplierParty', key, value)}
                onBankChange={(idx, p) => setBankAccount('supplierParty', idx, p)}
                onBankAdd={() => addBankAccount('supplierParty')}
                onBankRemove={(idx) => removeBankAccount('supplierParty', idx)}
              />
              <PartyCard
                title={t('invoiceDetail.customer')}
                accent="amber"
                party={form.customerParty}
                onChange={(key, value) => setPartyField('customerParty', key, value)}
                onBankChange={(idx, p) => setBankAccount('customerParty', idx, p)}
                onBankAdd={() => addBankAccount('customerParty')}
                onBankRemove={(idx) => removeBankAccount('customerParty', idx)}
              />
            </div>

            <ItemsSection form={form} patch={patch} />

            <AdditionalFieldsSection form={form} patch={patch} />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3 sm:px-6">
          <Button
            variant="secondary"
            onClick={handleProcess}
            disabled={processMutation.isPending}
            leftIcon={<Sparkles size={14} />}
            className="!h-9 !text-xs"
          >
            {t('invoiceDetail.reprocessAI')}
          </Button>
          <Button
            onClick={handleSave}
            disabled={!dirty || updateMutation.isPending}
            leftIcon={<Save size={14} />}
            className="!h-9 !text-xs"
          >
            {updateMutation.isPending ? t('invoiceDetail.saving') : t('invoiceDetail.saveChanges')}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function ItemsSection({
  form,
  patch,
}: {
  form: FormState;
  patch: (updater: (draft: FormState) => FormState) => void;
}) {
  const { t } = useTranslation();

  return (
    <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t('invoiceDetail.items')}</h3>
          <p className="text-[11px] text-slate-500">
            {form.items.length} {form.items.length === 1 ? t('invoiceDetail.item') : t('invoiceDetail.itemsPlural')}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            patch((d) => ({
              ...d,
              items: [
                ...d.items,
                {
                  itemCode: null,
                  description: '',
                  quantity: null,
                  unit: null,
                  protectedPrice: null,
                  discountPercent: null,
                  priceExVat: null,
                  netAmount: null,
                  vatRate: null,
                  vatAmount: null,
                  priceInclVat: null,
                  totalAmount: null,
                },
              ],
            }))
          }
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          <Plus size={13} /> {t('invoiceDetail.addItem')}
        </button>
      </div>
      {form.items.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-slate-400">{t('invoiceDetail.noItems')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1360px] text-sm">
            <thead className="bg-slate-50/70 text-[10px] uppercase tracking-[0.08em] text-slate-500">
              <tr>
                <th className="w-8 px-1 py-2.5 text-left font-semibold">#</th>
                <th className="w-20 px-1 py-2.5 text-left font-semibold">{t('invoiceDetail.code')}</th>
                <th className="min-w-[180px] px-1 py-2.5 text-left font-semibold">{t('invoiceDetail.description')}</th>
                <th className="w-20 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.qty')}</th>
                <th className="w-14 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.unit')}</th>
                <th className="w-28 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.protectedPrice')}</th>
                <th className="w-16 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.discountPct')}</th>
                <th className="w-28 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.price')}</th>
                <th className="w-32 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.net')}</th>
                <th className="w-16 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.vatPct')}</th>
                <th className="w-28 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.vatAmount')}</th>
                <th className="w-28 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.priceInclVat')}</th>
                <th className="w-32 px-1 py-2.5 text-right font-semibold">{t('invoiceDetail.totalAmount')}</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {form.items.map((item, idx) => {
                const setField = (patch2: Partial<InvoiceItem>) =>
                  patch((d) => ({
                    ...d,
                    items: d.items.map((it, i) => (i === idx ? { ...it, ...patch2 } : it)),
                  }));

                return (
                  <tr key={idx} className="group transition hover:bg-indigo-50/20">
                    <td className="px-1 py-1.5 align-top text-xs text-slate-400">{idx + 1}</td>
                    <td className="px-1 py-1.5 align-top">
                      <InlineInput
                        value={item.itemCode ?? ''}
                        onChange={(v) => setField({ itemCode: v || null })}
                      />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <InlineInput
                        value={item.description}
                        placeholder={t('invoiceDetail.description')}
                        onChange={(v) => setField({ description: v })}
                        className="!text-sm"
                      />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.quantity} onChange={(v) => setField({ quantity: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <InlineInput
                        value={item.unit ?? ''}
                        align="right"
                        onChange={(v) => setField({ unit: v || null })}
                      />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.protectedPrice} onChange={(v) => setField({ protectedPrice: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.discountPercent} onChange={(v) => setField({ discountPercent: v })} suffix="%" />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.priceExVat} onChange={(v) => setField({ priceExVat: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.netAmount} onChange={(v) => setField({ netAmount: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.vatRate} onChange={(v) => setField({ vatRate: v })} suffix="%" />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.vatAmount} onChange={(v) => setField({ vatAmount: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.priceInclVat} onChange={(v) => setField({ priceInclVat: v })} />
                    </td>
                    <td className="px-1 py-1.5 align-top">
                      <NumCell value={item.totalAmount} onChange={(v) => setField({ totalAmount: v })} emphasis />
                    </td>
                    <td className="pr-2 align-top">
                      <button
                        type="button"
                        onClick={() =>
                          patch((d) => ({
                            ...d,
                            items: d.items.filter((_, i) => i !== idx),
                          }))
                        }
                        className="mt-1.5 rounded p-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
                        aria-label={t('invoiceDetail.deleteItem')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 px-5 py-4">
        <dl className="w-full max-w-sm divide-y divide-slate-100">
          {SUMMARY_FIELD_KEYS.map(({ key, labelKey, emphasis }) => (
            <SummaryRow
              key={key}
              label={t(labelKey)}
              emphasis={emphasis}
              value={form.summary[key] ?? null}
              onChange={(v) =>
                patch((d) => ({ ...d, summary: { ...d.summary, [key]: v } }))
              }
            />
          ))}
        </dl>
      </div>
    </section>
  );
}

function AdditionalFieldsSection({
  form,
  patch,
}: {
  form: FormState;
  patch: (updater: (draft: FormState) => FormState) => void;
}) {
  const { t } = useTranslation();

  return (
    <section className="mt-5 rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t('invoiceDetail.additionalData')}</h3>
          <p className="text-[11px] text-slate-500">{t('invoiceDetail.additionalDataDesc')}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            patch((d) => ({
              ...d,
              additionalFields: [...d.additionalFields, { key: '', value: '' }],
            }))
          }
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <Plus size={13} /> {t('invoiceDetail.addField')}
        </button>
      </div>
      {form.additionalFields.length === 0 ? (
        <p className="px-4 py-5 text-center text-xs text-slate-400">
          {t('invoiceDetail.noAdditionalData')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {form.additionalFields.map((field, idx) => (
            <li key={idx} className="flex items-center gap-2 px-4 py-2">
              <InlineInput
                placeholder={t('invoiceDetail.label')}
                value={field.key}
                onChange={(v) =>
                  patch((d) => ({
                    ...d,
                    additionalFields: d.additionalFields.map((f, i) =>
                      i === idx ? { ...f, key: v } : f,
                    ),
                  }))
                }
                className="flex-[0_0_38%] font-medium"
              />
              <InlineInput
                placeholder="/"
                value={field.value == null ? '' : String(field.value)}
                onChange={(v) =>
                  patch((d) => ({
                    ...d,
                    additionalFields: d.additionalFields.map((f, i) =>
                      i === idx ? { ...f, value: parseAdditionalFieldValue(v) } : f,
                    ),
                  }))
                }
                className="flex-1"
              />
              <button
                type="button"
                onClick={() =>
                  patch((d) => ({
                    ...d,
                    additionalFields: d.additionalFields.filter((_, i) => i !== idx),
                  }))
                }
                className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PartyCard({
  title,
  accent,
  party,
  onChange,
  onBankChange,
  onBankAdd,
  onBankRemove,
}: {
  title: string;
  accent: 'indigo' | 'amber';
  party: Party;
  onChange: (key: keyof Party, value: string) => void;
  onBankChange: (idx: number, patch: Partial<BankAccount>) => void;
  onBankAdd: () => void;
  onBankRemove: (idx: number) => void;
}) {
  const { t } = useTranslation();
  const accentClass =
    accent === 'indigo'
      ? 'bg-gradient-to-r from-indigo-500 to-indigo-400'
      : 'bg-gradient-to-r from-amber-400 to-amber-500';

  const banks = party.bankAccounts ?? [];

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <span className={`h-2 w-2 rounded-full ${accentClass}`} />
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      </div>
      <dl className="divide-y divide-slate-100">
        {PARTY_FIELD_KEYS.map(({ key, labelKey }) => (
          <div key={key} className="grid grid-cols-[120px_1fr] items-center gap-3 px-4 py-2">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {t(labelKey)}
            </dt>
            <dd>
              <InlineInput
                value={(party[key] as string | null | undefined) ?? ''}
                placeholder="/"
                onChange={(v) => onChange(key, v)}
              />
            </dd>
          </div>
        ))}
        <div className="px-4 py-2">
          <div className="mb-1 flex items-center justify-between">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {t('party.bankAccounts')}
            </dt>
            <button
              type="button"
              onClick={onBankAdd}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus size={12} /> {t('party.addAccount')}
            </button>
          </div>
          {banks.length === 0 ? (
            <p className="text-[12px] text-slate-300">/</p>
          ) : (
            <ul className="space-y-1">
              {banks.map((b, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  <InlineInput
                    value={b.accountNumber ?? ''}
                    placeholder={t('party.accountPlaceholder')}
                    onChange={(v) => onBankChange(i, { accountNumber: v || null })}
                    className="flex-1 font-mono !text-[12px]"
                  />
                  <InlineInput
                    value={b.bankName ?? ''}
                    placeholder={t('party.bankPlaceholder')}
                    onChange={(v) => onBankChange(i, { bankName: v || null })}
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => onBankRemove(i)}
                    className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                    aria-label={t('invoiceDetail.deleteAccount')}
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dl>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  onChange,
  emphasis,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  emphasis?: boolean;
}) {
  const isEmpty = value === null || value === undefined;
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1.5 ${
        emphasis ? 'pt-2' : ''
      }`}
    >
      <dt
        className={`text-[11px] uppercase tracking-wider ${
          emphasis ? 'font-semibold text-slate-700' : 'text-slate-500'
        }`}
      >
        {label}
      </dt>
      <dd className="min-w-0 flex-1">
        <input
          type="number"
          inputMode="decimal"
          value={isEmpty ? '' : String(value)}
          placeholder="/"
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') return onChange(null);
            const n = Number(raw);
            onChange(Number.isNaN(n) ? null : n);
          }}
          className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-right outline-none transition placeholder:text-slate-300 hover:border-slate-200 hover:bg-white focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100 ${
            emphasis ? 'text-base font-semibold text-slate-900' : 'text-sm text-slate-700'
          }`}
        />
      </dd>
    </div>
  );
}

function MetaField({
  label,
  value,
  onChange,
  type,
  display,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  display?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <input
        type={type ?? 'text'}
        value={value}
        placeholder="/"
        onChange={(e) => onChange(e.target.value)}
        title={display}
        className="w-full border-none bg-transparent p-0 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-300 focus:ring-0"
      />
    </div>
  );
}

function InlineInput({
  value,
  onChange,
  placeholder,
  align,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  align?: 'left' | 'right';
  className?: string;
}) {
  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder ?? '/'}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-300 hover:border-slate-200 hover:bg-slate-50 focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100 ${
        align === 'right' ? 'text-right' : ''
      } ${className ?? ''}`}
    />
  );
}

function NumCell({
  value,
  onChange,
  suffix,
  emphasis,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  suffix?: string;
  emphasis?: boolean;
}) {
  const isEmpty = value === null || value === undefined;
  const display = isEmpty ? '' : String(value);

  return (
    <div
      className={`flex items-center justify-end gap-0.5 rounded border border-transparent px-1 py-0.5 transition hover:border-slate-200 hover:bg-slate-50 focus-within:border-indigo-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-100 ${
        emphasis ? 'font-semibold text-slate-900' : 'text-slate-700'
      }`}
    >
      <input
        type="number"
        inputMode="decimal"
        value={display}
        placeholder="/"
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') {
            onChange(null);
            return;
          }
          const num = Number(raw);
          onChange(Number.isNaN(num) ? null : num);
        }}
        className={`w-full min-w-0 border-none bg-transparent p-0 text-right text-sm outline-none placeholder:text-slate-300 focus:ring-0 ${
          emphasis ? 'font-semibold text-slate-900' : 'text-slate-700'
        }`}
      />
      {suffix && !isEmpty && <span className="text-[11px] text-slate-400">{suffix}</span>}
    </div>
  );
}
