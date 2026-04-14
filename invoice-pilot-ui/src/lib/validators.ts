import { z } from 'zod';

export const companySchema = z.object({
  name: z.string().min(2, 'Минимум 2 карактери'),
  taxId: z
    .string()
    .min(13, 'ЕДБ мора да има 13 карактери')
    .max(15, 'ЕДБ е премногу долг'),
  address: z.string().min(1, 'Задолжително поле'),
  city: z.string().min(1, 'Задолжително поле'),
  phone: z.string().min(1, 'Задолжително поле'),
  email: z.string().email('Неправилна е-пошта'),
  bankAccount: z.string().min(1, 'Задолжително поле'),
  businessType: z.enum(['trade', 'services', 'production', 'agriculture', 'other']),
  aiContext: z.string().optional(),
});

export type CompanyFormValues = z.infer<typeof companySchema>;

export const uploadSchema = z.object({
  companyId: z.string().min(1, 'Изберете фирма'),
  type: z.enum(['incoming', 'outgoing']),
});

export type UploadFormValues = z.infer<typeof uploadSchema>;
