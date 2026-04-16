import { Camera, CheckCircle2, FileText, Image as ImageIcon, Loader2, Upload, X, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useCreateInvoice, useProcessInvoice } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/appStore';
import type { InvoiceType } from '@/types';

type JobStatus = 'pending' | 'uploading' | 'processing' | 'done' | 'error';

interface UploadJob {
  id: string;
  file: File;
  preview: string | null;
  status: JobStatus;
  progress: number;
  error?: string;
  invoiceId?: string;
}

const MAX_SIZE = 10 * 1024 * 1024;

export function InvoiceUpload() {
  const { data: companies = [] } = useCompanies();
  const selectedCompanyId = useAppStore((s) => s.selectedCompanyId);
  const closeModal = useAppStore((s) => s.closeUploadModal);
  const openDetail = useAppStore((s) => s.openInvoiceDetail);
  const activeTab = useAppStore((s) => s.activeInvoiceTab);
  const createInvoice = useCreateInvoice();
  const processInvoice = useProcessInvoice();
  const { t } = useTranslation();

  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [companyId, setCompanyId] = useState<string>(selectedCompanyId ?? '');
  const [type, setType] = useState<InvoiceType>(activeTab);
  const [isRunning, setIsRunning] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedCompanyId) setCompanyId(selectedCompanyId);
  }, [selectedCompanyId]);

  const addFiles = (files: File[]) => {
    const accepted: UploadJob[] = [];
    for (const f of files) {
      if (f.size > MAX_SIZE) {
        toast.error(`${f.name}: ${t('upload.tooLarge')}`);
        continue;
      }
      const job: UploadJob = {
        id: `${f.name}-${f.size}-${Date.now()}-${Math.random()}`,
        file: f,
        preview: null,
        status: 'pending',
        progress: 0,
      };
      if (f.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          job.preview = reader.result as string;
          setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, preview: job.preview } : j)));
        };
        reader.readAsDataURL(f);
      }
      accepted.push(job);
    }
    if (accepted.length) setJobs((prev) => [...prev, ...accepted]);
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) addFiles(files);
    e.target.value = '';
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: true,
    maxSize: MAX_SIZE,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
    onDrop: (accepted) => addFiles(accepted),
    onDropRejected: () => toast.error(t('upload.unsupported')),
  });

  const removeJob = (id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const updateJob = (id: string, patch: Partial<UploadJob>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  };

  const runOne = async (job: UploadJob): Promise<{ ok: boolean; invoiceId?: string }> => {
    try {
      updateJob(job.id, { status: 'uploading', progress: 10 });
      const formData = new FormData();
      formData.append('file', job.file);
      const { data: uploadResult } = await api.post<{ fileUrl: string }>(
        '/api/upload',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (e.total) {
              const p = 10 + Math.round((e.loaded / e.total) * 50);
              updateJob(job.id, { progress: p });
            }
          },
        }
      );

      const company = companies.find((c) => c.id === companyId);
      updateJob(job.id, { progress: 65 });

      const invoice = await createInvoice.mutateAsync({
        companyId,
        type,
        invoiceNumber: `F-${Date.now().toString().slice(-6)}`,
        invoiceDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        supplier: type === 'incoming' ? t('common.unknownSupplier') : company?.name ?? '',
        customer: type === 'incoming' ? company?.name ?? '' : t('common.unknownCustomer'),
        items: [],
        netAmount: 0,
        vatAmount: 0,
        totalAmount: 0,
        vatRate: 18,
        status: 'unprocessed',
        fileUrl: uploadResult.fileUrl,
      });

      updateJob(job.id, { status: 'processing', progress: 80, invoiceId: invoice.id });
      await processInvoice.mutateAsync(invoice.id);
      updateJob(job.id, { status: 'done', progress: 100 });
      return { ok: true, invoiceId: invoice.id };
    } catch (err) {
      const message = err instanceof Error ? err.message : t('common.error');
      updateJob(job.id, { status: 'error', error: message });
      return { ok: false };
    }
  };

  const runAll = async () => {
    if (!companyId) {
      toast.error(t('upload.selectCompanyError'));
      return;
    }
    if (jobs.length === 0) {
      toast.error(t('upload.addFileError'));
      return;
    }
    setIsRunning(true);
    const pending = jobs.filter((j) => j.status === 'pending' || j.status === 'error');
    const successIds: string[] = [];
    let failures = 0;
    for (const j of pending) {
      const result = await runOne({ ...j, status: 'pending' });
      if (result.ok && result.invoiceId) successIds.push(result.invoiceId);
      else failures += 1;
    }
    setIsRunning(false);

    if (failures === 0 && successIds.length > 0) {
      if (successIds.length === 1) {
        toast.success(t('upload.singleSuccess'));
      } else {
        toast.success(t('upload.multiSuccess', { count: successIds.length }));
      }
      setTimeout(() => {
        closeModal();
        if (successIds.length === 1) openDetail(successIds[0]);
      }, 1000);
    } else if (failures > 0 && successIds.length > 0) {
      toast.error(t('upload.partialError', { success: successIds.length, failures }));
    } else if (failures > 0) {
      toast.error(t('upload.allFailed', { failures }));
    }
  };

  const allDone = jobs.length > 0 && jobs.every((j) => j.status === 'done');

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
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
          {t('upload.dragHere')}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {t('upload.fileFormats')}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Camera size={16} className="text-blue-500" />
          {t('upload.camera')}
        </button>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={handleCameraChange}
        />
      </div>

      {jobs.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {jobs.length} {t('upload.filesCount')}
            </span>
            {!isRunning && (
              <button
                type="button"
                onClick={() => setJobs([])}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                {t('upload.clear')}
              </button>
            )}
          </div>
          <ul className="max-h-60 space-y-2 overflow-y-auto">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-50 ring-1 ring-slate-200">
                  {job.preview ? (
                    <img src={job.preview} alt="" className="h-full w-full object-cover" />
                  ) : job.file.type === 'application/pdf' ? (
                    <FileText size={18} className="text-red-500" />
                  ) : (
                    <ImageIcon size={18} className="text-blue-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-700">
                    {job.file.name}
                  </p>
                  {job.status === 'uploading' || job.status === 'processing' ? (
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      {job.status === 'pending' && `${(job.file.size / 1024).toFixed(0)} KB`}
                      {job.status === 'done' && t('upload.done')}
                      {job.status === 'error' && (job.error ?? t('common.error'))}
                    </p>
                  )}
                </div>
                <div className="flex-shrink-0">
                  {job.status === 'done' && <CheckCircle2 size={18} className="text-emerald-500" />}
                  {job.status === 'error' && <XCircle size={18} className="text-red-500" />}
                  {(job.status === 'uploading' || job.status === 'processing') && (
                    <Loader2 size={18} className="animate-spin text-blue-500" />
                  )}
                  {job.status === 'pending' && !isRunning && (
                    <button
                      type="button"
                      onClick={() => removeJob(job.id)}
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">{t('upload.company')}</label>
        <select
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          disabled={isRunning}
          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
        >
          <option value="">{t('upload.selectCompany')}</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">{t('upload.invoiceType')}</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 has-[:checked]:text-blue-700">
            <input
              type="radio"
              value="incoming"
              checked={type === 'incoming'}
              onChange={() => setType('incoming')}
              disabled={isRunning}
              className="accent-blue-500"
            />
            {t('upload.incoming')}
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50 has-[:checked]:text-orange-700">
            <input
              type="radio"
              value="outgoing"
              checked={type === 'outgoing'}
              onChange={() => setType('outgoing')}
              disabled={isRunning}
              className="accent-orange-500"
            />
            {t('upload.outgoing')}
          </label>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={closeModal} disabled={isRunning}>
          {allDone ? t('upload.close') : t('upload.cancel')}
        </Button>
        <Button type="button" onClick={runAll} disabled={isRunning || jobs.length === 0}>
          {isRunning
            ? t('upload.processing')
            : jobs.length > 1
              ? t('upload.uploadMultiple', { count: jobs.length })
              : t('upload.uploadAndProcess')}
        </Button>
      </div>
    </div>
  );
}
