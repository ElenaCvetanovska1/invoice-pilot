import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useCompanies, useCreateCompany, useUpdateCompany } from '@/hooks/useCompanies';
import { useTranslation } from '@/hooks/useTranslation';
import { companySchema, type CompanyFormValues } from '@/lib/validators';
import { useAppStore } from '@/store/appStore';

export function CompanyForm() {
  const editingId = useAppStore((s) => s.editingCompanyId);
  const closeModal = useAppStore((s) => s.closeCompanyModal);
  const { data: companies = [] } = useCompanies();
  const createMutation = useCreateCompany();
  const updateMutation = useUpdateCompany();
  const { t } = useTranslation();

  const editing = companies.find((c) => c.id === editingId);

  const businessTypeOptions: { value: CompanyFormValues['businessType']; label: string }[] = [
    { value: 'trade', label: t('businessType.trade') },
    { value: 'services', label: t('businessType.services') },
    { value: 'production', label: t('businessType.production') },
    { value: 'agriculture', label: t('businessType.agriculture') },
    { value: 'other', label: t('businessType.other') },
  ];

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: editing
      ? {
          name: editing.name,
          taxId: editing.taxId,
          address: editing.address,
          city: editing.city,
          phone: editing.phone,
          email: editing.email,
          bankAccount: editing.bankAccount,
          businessType: editing.businessType,
          aiContext: editing.aiContext ?? '',
        }
      : {
          name: '',
          taxId: '',
          address: '',
          city: '',
          phone: '',
          email: '',
          bankAccount: '',
          businessType: 'trade',
          aiContext: '',
        },
  });

  const onSubmit = async (values: CompanyFormValues) => {
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, payload: values });
        toast.success(t('companyForm.successUpdate'));
      } else {
        await createMutation.mutateAsync(values);
        toast.success(t('companyForm.successCreate'));
      }
      closeModal();
    } catch {
      toast.error(t('companyForm.error'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label={t('companyForm.name')} error={errors.name?.message}>
        <input
          {...register('name')}
          className={inputClass}
          placeholder={t('companyForm.namePlaceholder')}
        />
      </Field>
      <Field label={t('companyForm.taxId')} error={errors.taxId?.message}>
        <input {...register('taxId')} className={inputClass} placeholder="MK4002010517327" />
      </Field>
      <Field label={t('companyForm.address')} error={errors.address?.message}>
        <input {...register('address')} className={inputClass} placeholder={t('companyForm.addressPlaceholder')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('companyForm.city')} error={errors.city?.message}>
          <input {...register('city')} className={inputClass} placeholder="Битола" />
        </Field>
        <Field label={t('companyForm.phone')} error={errors.phone?.message}>
          <input {...register('phone')} className={inputClass} placeholder="+389 47 ..." />
        </Field>
      </div>
      <Field label={t('companyForm.email')} error={errors.email?.message}>
        <input {...register('email')} className={inputClass} placeholder="info@firma.mk" />
      </Field>
      <Field label={t('companyForm.bankAccount')} error={errors.bankAccount?.message}>
        <input {...register('bankAccount')} className={inputClass} placeholder="300000000..." />
      </Field>
      <Field label={t('companyForm.businessType')} error={errors.businessType?.message}>
        <select {...register('businessType')} className={inputClass}>
          {businessTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label={t('companyForm.aiContext')}
        error={errors.aiContext?.message}
      >
        <textarea
          {...register('aiContext')}
          rows={5}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          placeholder={t('companyForm.aiContextPlaceholder')}
        />
        <p className="mt-1 text-xs text-slate-500">
          {t('companyForm.aiContextHelp')}
        </p>
      </Field>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={closeModal}>
          {t('companyForm.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {editingId ? t('companyForm.saveChanges') : t('companyForm.addCompany')}
        </Button>
      </div>
    </form>
  );
}

const inputClass =
  'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
