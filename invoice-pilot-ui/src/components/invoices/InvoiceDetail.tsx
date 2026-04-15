import { Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { InvoiceStatusBadge, InvoiceTypeBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useInvoice, useProcessInvoice, useUpdateInvoice } from '@/hooks/useInvoices';
import { formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/appStore';
import type {
  BankAccount,
  CreateInvoiceRequest,
  Invoice,
  InvoiceItem,
  InvoiceSummary,
  JournalEntry,
  Party,
} from '@/types';
import { AccountingEntries } from './AccountingEntries';

type AdditionalFieldValue = string | number | boolean | null;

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

const PARTY_FIELDS: { key: keyof Party; label: string }[] = [
  { key: 'name', label: 'Назив' },
  { key: 'taxId', label: 'ЕДБ / Tax ID' },
  { key: 'registrationId', label: 'ЕМБС / Reg.' },
  { key: 'address', label: 'Адреса' },
  { key: 'city', label: 'Град' },
  { key: 'postalCode', label: 'Пошт. број' },
  { key: 'country', label: 'Држава' },
  { key: 'phone', label: 'Телефон' },
  { key: 'email', label: 'Е-пошта' },
];

const SUMMARY_FIELDS: { key: keyof InvoiceSummary; label: string; emphasis?: boolean }[] = [
  { key: 'netAmount', label: 'Нето износ' },
  { key: 'discountAmount', label: 'Попуст' },
  { key: 'shippingAmount', label: 'Испорака' },
  { key: 'additionalCharges', label: 'Дополнителни трошоци' },
  { key: 'vatAmount', label: 'ДДВ' },
  { key: 'totalAmount', label: 'Вкупно', emphasis: true },
  { key: 'paidAmount', label: 'Платено' },
  { key: 'amountDue', label: 'За плаќање', emphasis: true },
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
  journalEntry: JournalEntry | null;
  notes: string;
}

function parseAdditionalFieldValue(value: string): AdditionalFieldValue {
  const trimmed = value.trim();

  if (trimmed === '') return null;
  if (trimmed.toLowerCase() === 'true') return true;
  if (trimmed.toLowerCase() === 'false') return false;

  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);

  if (!Number.isNaN(num) && normalized !== '') {
    return num;
  }

  return value;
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
    journalEntry: invoice.journalEntry
      ? {
          debit: invoice.journalEntry.debit.map((r) => ({ ...r })),
          credit: invoice.journalEntry.credit.map((r) => ({ ...r })),
          isBalanced: invoice.journalEntry.isBalanced,
        }
      : null,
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
      toast.success('Фактурата е успешно обработена');
    } catch {
      toast.error('Грешка при обработка на фактурата');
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
      journalEntry: form.journalEntry ?? undefined,
      fileUrl: invoice.fileUrl,
      notes: form.notes || undefined,
    };

    try {
      await updateMutation.mutateAsync({ id: invoice.id, payload });
      toast.success('Промените се зачувани');
      setDirty(false);
    } catch {
      toast.error('Грешка при зачувување');
    }
  };

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={close} />
      <aside className="absolute right-0 top-0 flex h-full w-full flex-col overflow-hidden bg-slate-50 shadow-2xl ring-1 ring-slate-200 sm:w-[94vw] lg:w-[90vw] xl:w-[1280px]">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-slate-900">
                {invoice?.invoiceNumber || 'Фактура'}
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
                Зачувај
              </Button>
            )}
            <button
              type="button"
              onClick={close}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Затвори"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {invoice && form && (
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <MetaField
                label="Број на фактура"
                value={form.invoiceNumber}
                onChange={(v) => patch((d) => ({ ...d, invoiceNumber: v }))}
              />
              <MetaField
                label="Датум"
                type="date"
                value={form.invoiceDate}
                onChange={(v) => patch((d) => ({ ...d, invoiceDate: v }))}
                display={form.invoiceDate ? formatDate(form.invoiceDate) : undefined}
              />
              <MetaField
                label="Рок за плаќање"
                type="date"
                value={form.dueDate}
                onChange={(v) => patch((d) => ({ ...d, dueDate: v }))}
                display={form.dueDate ? formatDate(form.dueDate) : undefined}
              />
              <MetaField
                label="Период"
                value={form.servicePeriod}
                onChange={(v) => patch((d) => ({ ...d, servicePeriod: v }))}
              />
              <MetaField
                label="Место на издавање"
                value={form.placeOfIssue}
                onChange={(v) => patch((d) => ({ ...d, placeOfIssue: v }))}
              />
              <MetaField
                label="Валута"
                value={form.currency}
                onChange={(v) => patch((d) => ({ ...d, currency: v }))}
              />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PartyCard
                title="Добавувач"
                accent="indigo"
                party={form.supplierParty}
                onChange={(key, value) => setPartyField('supplierParty', key, value)}
                onBankChange={(idx, p) => setBankAccount('supplierParty', idx, p)}
                onBankAdd={() => addBankAccount('supplierParty')}
                onBankRemove={(idx) => removeBankAccount('supplierParty', idx)}
              />
              <PartyCard
                title="Купувач"
                accent="amber"
                party={form.customerParty}
                onChange={(key, value) => setPartyField('customerParty', key, value)}
                onBankChange={(idx, p) => setBankAccount('customerParty', idx, p)}
                onBankAdd={() => addBankAccount('customerParty')}
                onBankRemove={(idx) => removeBankAccount('customerParty', idx)}
              />
            </div>

            <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Ставки на фактура</h3>
                  <p className="text-[11px] text-slate-500">
                    {form.items.length} {form.items.length === 1 ? 'ставка' : 'ставки'}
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
                  <Plus size={13} /> Додај ставка
                </button>
              </div>
              {form.items.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-sm text-slate-400">Нема ставки на оваа фактура</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1200px] text-sm">
                    <thead className="bg-slate-50/70 text-[10px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="w-10 px-2 py-2.5 text-left font-semibold">#</th>
                        <th className="w-24 px-2 py-2.5 text-left font-semibold">Шифра</th>
                        <th className="px-2 py-2.5 text-left font-semibold">Опис</th>
                        <th className="w-16 px-2 py-2.5 text-right font-semibold">Кол.</th>
                        <th className="w-14 px-2 py-2.5 text-right font-semibold">Ед.</th>
                        <th className="w-24 px-2 py-2.5 text-right font-semibold">Зашт.цена</th>
                        <th className="w-16 px-2 py-2.5 text-right font-semibold">Раб%</th>
                        <th className="w-24 px-2 py-2.5 text-right font-semibold">Цена</th>
                        <th className="w-28 px-2 py-2.5 text-right font-semibold">Нето</th>
                        <th className="w-14 px-2 py-2.5 text-right font-semibold">ДДВ%</th>
                        <th className="w-24 px-2 py-2.5 text-right font-semibold">ДДВ</th>
                        <th className="w-24 px-2 py-2.5 text-right font-semibold">
                          Цена со ДДВ
                        </th>
                        <th className="w-28 px-2 py-2.5 text-right font-semibold">Вкупно</th>
                        <th className="w-10" />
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
                            <td className="px-2 py-2 align-top text-xs text-slate-400">{idx + 1}</td>
                            <td className="px-2 py-2 align-top">
                              <InlineInput
                                value={item.itemCode ?? ''}
                                onChange={(v) => setField({ itemCode: v || null })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <InlineInput
                                value={item.description}
                                placeholder="Опис"
                                onChange={(v) => setField({ description: v })}
                                className="!text-sm"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.quantity}
                                onChange={(v) => setField({ quantity: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <InlineInput
                                value={item.unit ?? ''}
                                align="right"
                                onChange={(v) => setField({ unit: v || null })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.protectedPrice}
                                onChange={(v) => setField({ protectedPrice: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.discountPercent}
                                onChange={(v) => setField({ discountPercent: v })}
                                suffix="%"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.priceExVat}
                                onChange={(v) => setField({ priceExVat: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.netAmount}
                                onChange={(v) => setField({ netAmount: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.vatRate}
                                onChange={(v) => setField({ vatRate: v })}
                                suffix="%"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.vatAmount}
                                onChange={(v) => setField({ vatAmount: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.priceInclVat}
                                onChange={(v) => setField({ priceInclVat: v })}
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <NumCell
                                value={item.totalAmount}
                                onChange={(v) => setField({ totalAmount: v })}
                                emphasis
                              />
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
                                aria-label="Избриши ставка"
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
            </section>

            <section className="mt-5 rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-5 py-3">
                <h3 className="text-sm font-semibold text-slate-900">Финансиска сума</h3>
                <p className="text-[11px] text-slate-500">
                  Сите нивоа на суми прочитани од фактурата
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-4">
                {SUMMARY_FIELDS.map(({ key, label, emphasis }) => (
                  <SummaryField
                    key={key}
                    label={label}
                    value={form.summary[key] ?? null}
                    emphasis={emphasis}
                    onChange={(v) =>
                      patch((d) => ({ ...d, summary: { ...d.summary, [key]: v } }))
                    }
                  />
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Дополнителни податоци</h3>
                  <p className="text-[11px] text-slate-500">Сè друго извлечено од фактурата</p>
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
                  <Plus size={13} /> Додај поле
                </button>
              </div>
              {form.additionalFields.length === 0 ? (
                <p className="px-4 py-5 text-center text-xs text-slate-400">
                  Нема дополнителни податоци
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {form.additionalFields.map((field, idx) => (
                    <li key={idx} className="flex items-center gap-2 px-4 py-2">
                      <InlineInput
                        placeholder="Етикета"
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

            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Контирање</h3>
                {!form.journalEntry && (
                  <button
                    type="button"
                    onClick={() =>
                      patch((d) => ({
                        ...d,
                        journalEntry: { debit: [], credit: [], isBalanced: true },
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Plus size={13} /> Креирај контирање
                  </button>
                )}
              </div>
              {form.journalEntry ? (
                <AccountingEntries
                  entry={form.journalEntry}
                  onChange={(entry) => patch((d) => ({ ...d, journalEntry: entry }))}
                />
              ) : (
                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  Фактурата сè уште нема контирање.
                </div>
              )}
            </section>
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
            Повторно обработи со AI
          </Button>
          <Button
            onClick={handleSave}
            disabled={!dirty || updateMutation.isPending}
            leftIcon={<Save size={14} />}
            className="!h-9 !text-xs"
          >
            {updateMutation.isPending ? 'Зачувува...' : 'Зачувај промени'}
          </Button>
        </div>
      </aside>
    </div>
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
        {PARTY_FIELDS.map(({ key, label }) => (
          <div key={key} className="grid grid-cols-[120px_1fr] items-center gap-3 px-4 py-2">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {label}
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
              Банкарски сметки
            </dt>
            <button
              type="button"
              onClick={onBankAdd}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus size={12} /> Додај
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
                    placeholder="Сметка"
                    onChange={(v) => onBankChange(i, { accountNumber: v || null })}
                    className="flex-1 font-mono !text-[12px]"
                  />
                  <InlineInput
                    value={b.bankName ?? ''}
                    placeholder="Банка"
                    onChange={(v) => onBankChange(i, { bankName: v || null })}
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => onBankRemove(i)}
                    className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                    aria-label="Избриши сметка"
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

function SummaryField({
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
      className={`border-b border-dashed border-slate-100 pb-1 ${
        emphasis ? 'sm:col-span-1' : ''
      }`}
    >
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <input
        type="number"
        value={isEmpty ? '' : String(value)}
        placeholder="/"
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') return onChange(null);
          const n = Number(raw);
          onChange(Number.isNaN(n) ? null : n);
        }}
        className={`w-full border-none bg-transparent p-0 text-right outline-none placeholder:text-slate-300 focus:ring-0 ${
          emphasis ? 'text-base font-semibold text-slate-900' : 'text-sm text-slate-700'
        }`}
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
        className={`w-full min-w-0 border-none bg-transparent p-0 text-right text-[13px] outline-none placeholder:text-slate-300 focus:ring-0 ${
          emphasis ? 'text-sm font-semibold text-slate-900' : 'text-slate-700'
        }`}
      />
      {suffix && !isEmpty && <span className="text-[11px] text-slate-400">{suffix}</span>}
    </div>
  );
}