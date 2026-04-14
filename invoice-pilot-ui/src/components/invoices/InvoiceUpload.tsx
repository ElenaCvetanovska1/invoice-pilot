import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, FileText, Image as ImageIcon, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useCreateInvoice, useProcessInvoice } from '@/hooks/useInvoices';
import { api } from '@/lib/api';
import { uploadSchema, type UploadFormValues } from '@/lib/validators';
import { useAppStore } from '@/store/appStore';

export function InvoiceUpload() {
  const { data: companies = [] } = useCompanies();
  const closeModal = useAppStore((s) => s.closeUploadModal);
  const openDetail = useAppStore((s) => s.openInvoiceDetail);
  const createInvoice = useCreateInvoice();
  const processInvoice = useProcessInvoice();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = (f: File) => {
    setFile(f);
    if (f.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setPreview(reader.result as string);
      reader.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      toast.error('Сликата е преголема (максимум 10MB).');
      return;
    }
    acceptFile(f);
    e.target.value = '';
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { type: 'incoming', companyId: '' },
  });

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    maxSize: 10 * 1024 * 1024,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
    onDrop: (accepted) => {
      const f = accepted[0];
      if (!f) return;
      acceptFile(f);
    },
    onDropRejected: () => toast.error('Непоздржан формат или премногу голем фајл.'),
  });

  const clearFile = () => {
    setFile(null);
    setPreview(null);
  };

  const onSubmit = async (values: UploadFormValues) => {
    if (!file) {
      toast.error('Изберете фајл за прикачување');
      return;
    }

    try {
      setIsUploading(true);
      setProgress(10);

      const formData = new FormData();
      formData.append('file', file);
      const { data: uploadResult } = await api.post<{ fileUrl: string }>(
        '/api/upload',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (e.total) {
              setProgress(Math.round((e.loaded / e.total) * 70));
            }
          },
        }
      );

      setProgress(85);
      const company = companies.find((c) => c.id === values.companyId);

      const invoice = await createInvoice.mutateAsync({
        companyId: values.companyId,
        type: values.type,
        invoiceNumber: `F-${Date.now().toString().slice(-6)}`,
        invoiceDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        supplier: values.type === 'incoming' ? 'Непознат добавувач' : company?.name ?? '',
        customer: values.type === 'incoming' ? company?.name ?? '' : 'Непознат купувач',
        items: [],
        netAmount: 0,
        vatAmount: 0,
        totalAmount: 0,
        vatRate: 18,
        status: 'unprocessed',
        fileUrl: uploadResult.fileUrl,
      });

      setProgress(100);
      toast.success('Фактурата е успешно прикачена');

      const loadingToastId = toast.loading('Се обработува фактурата...');
      try {
        await processInvoice.mutateAsync(invoice.id);
      } finally {
        toast.dismiss(loadingToastId);
      }

      closeModal();
      openDetail(invoice.id);
    } catch {
      toast.error('Настана грешка при прикачување');
    } finally {
      setIsUploading(false);
      setProgress(0);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {!file ? (
        <div className="space-y-2">
          <div
            {...getRootProps()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
              isDragActive
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <input {...getInputProps()} />
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-slate-200">
              <Upload size={20} className="text-slate-500" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              Повлечете фактура овде или кликнете за да изберете
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Поддржани формати: PDF, JPG, PNG, WEBP — максимум 10MB
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">или</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Camera size={18} className="text-blue-500" />
            Сликај со камера
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleCameraChange}
          />
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-slate-200">
            {preview ? (
              <img src={preview} alt="preview" className="h-full w-full object-cover" />
            ) : file.type === 'application/pdf' ? (
              <FileText size={22} className="text-red-500" />
            ) : (
              <ImageIcon size={22} className="text-blue-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-700">{file.name}</p>
            <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
          <button
            type="button"
            onClick={clearFile}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Изберете фирма</label>
        <select
          {...register('companyId')}
          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="">— Изберете фирма —</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
        {errors.companyId && (
          <p className="mt-1 text-xs text-red-500">{errors.companyId.message}</p>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Тип на фактура</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 has-[:checked]:text-blue-700">
            <input
              type="radio"
              value="incoming"
              {...register('type')}
              className="accent-blue-500"
            />
            Влезна
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-700">
            <input
              type="radio"
              value="outgoing"
              {...register('type')}
              className="accent-orange-500"
            />
            Излезна
          </label>
        </div>
      </div>

      {isUploading && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-blue-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={closeModal} disabled={isUploading}>
          Откажи
        </Button>
        <Button type="submit" disabled={isUploading || !file}>
          Прикачи и обработи
        </Button>
      </div>
    </form>
  );
}
