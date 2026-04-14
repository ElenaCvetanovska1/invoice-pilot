import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useCompanies, useCreateCompany, useUpdateCompany } from '@/hooks/useCompanies';
import { companySchema, type CompanyFormValues } from '@/lib/validators';
import { useAppStore } from '@/store/appStore';

const businessTypeOptions: { value: CompanyFormValues['businessType']; label: string }[] = [
  { value: 'trade', label: 'Трговија' },
  { value: 'services', label: 'Услуги' },
  { value: 'production', label: 'Производство' },
  { value: 'agriculture', label: 'Земјоделство' },
  { value: 'other', label: 'Друго' },
];

export function CompanyForm() {
  const editingId = useAppStore((s) => s.editingCompanyId);
  const closeModal = useAppStore((s) => s.closeCompanyModal);
  const { data: companies = [] } = useCompanies();
  const createMutation = useCreateCompany();
  const updateMutation = useUpdateCompany();

  const editing = companies.find((c) => c.id === editingId);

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
        toast.success('Фирмата е успешно ажурирана');
      } else {
        await createMutation.mutateAsync(values);
        toast.success('Фирмата е успешно додадена');
      }
      closeModal();
    } catch {
      toast.error('Настана грешка. Обидете се повторно.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Назив на фирма" error={errors.name?.message}>
        <input
          {...register('name')}
          className={inputClass}
          placeholder="на пр. Blameja Uvoz-Izvoz DOOEL"
        />
      </Field>
      <Field label="Даночен број (ЕДБ)" error={errors.taxId?.message}>
        <input {...register('taxId')} className={inputClass} placeholder="MK4002010517327" />
      </Field>
      <Field label="Адреса" error={errors.address?.message}>
        <input {...register('address')} className={inputClass} placeholder="ул. Партизанска 42" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Град" error={errors.city?.message}>
          <input {...register('city')} className={inputClass} placeholder="Битола" />
        </Field>
        <Field label="Телефон" error={errors.phone?.message}>
          <input {...register('phone')} className={inputClass} placeholder="+389 47 ..." />
        </Field>
      </div>
      <Field label="Е-пошта" error={errors.email?.message}>
        <input {...register('email')} className={inputClass} placeholder="info@firma.mk" />
      </Field>
      <Field label="Жиро сметка" error={errors.bankAccount?.message}>
        <input {...register('bankAccount')} className={inputClass} placeholder="300000000..." />
      </Field>
      <Field label="Дејност" error={errors.businessType?.message}>
        <select {...register('businessType')} className={inputClass}>
          {businessTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Контекст за обработка (опционално)"
        error={errors.aiContext?.message}
      >
        <textarea
          {...register('aiContext')}
          rows={5}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          placeholder="На пр.: Трговска фирма за канцелариски материјали. Главни добавувачи: Комерц Импекс, Европа Лек. Конто 400 за набавки на стоки. ДДВ обично 18%."
        />
        <p className="mt-1 text-xs text-slate-500">
          Овој текст се користи при обработка на фактура за оваа фирма, за поточна класификација.
        </p>
      </Field>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={closeModal}>
          Откажи
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {editingId ? 'Зачувај промени' : 'Додај фирма'}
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
