import {
  Camera,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { InvoiceTypeBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCompanies } from '@/hooks/useCompanies';
import { useCreateInvoice, useInvoices, useProcessInvoice } from '@/hooks/useInvoices';
import { useTranslation } from '@/hooks/useTranslation';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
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

export function Dashboard() {
  const navigate = useNavigate();
  const { data: companies = [] } = useCompanies();
  const { data: invoices = [] } = useInvoices();
  const createInvoice = useCreateInvoice();
  const processInvoice = useProcessInvoice();
  const openDetail = useAppStore((s) => s.openInvoiceDetail);
  const { t } = useTranslation();

  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [companyId, setCompanyId] = useState<string>('');
  const [type, setType] = useState<InvoiceType>('incoming');
  const [isRunning, setIsRunning] = useState(false);
  const [tab, setTab] = useState<'unprocessed' | 'processed'>('processed');
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const addFiles = (files: File[]) => {
    setJobs((prev) => prev.filter((j) => j.status !== 'done'));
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
          const url = reader.result as string;
          setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, preview: url } : j)));
        };
        reader.readAsDataURL(f);
      }
      accepted.push(job);
    }
    if (accepted.length) setJobs((prev) => [...prev, ...accepted]);
  };

  const { getRootProps, getInputProps, isDragActive, open: openFilePicker } = useDropzone({
    multiple: true,
    maxSize: MAX_SIZE,
    noClick: true,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
    onDrop: (accepted) => addFiles(accepted),
    onDropRejected: () => toast.error(t('upload.unsupported')),
  });

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) addFiles(files);
    e.target.value = '';
  };

  const removeJob = (id: string) => setJobs((prev) => prev.filter((j) => j.id !== id));

  const updateJob = (id: string, patch: Partial<UploadJob>) =>
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));

  const runOne = async (job: UploadJob) => {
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

      updateJob(job.id, { status: 'processing', progress: 85, invoiceId: invoice.id });
      await processInvoice.mutateAsync(invoice.id);
      updateJob(job.id, { status: 'done', progress: 100, invoiceId: invoice.id });
    } catch (err) {
      const message = err instanceof Error ? err.message : t('common.error');
      updateJob(job.id, { status: 'error', error: message });
    }
  };

  const runAll = async () => {
    if (!companyId) {
      toast.error(t('common.selectCompanyFirst'));
      return;
    }
    const pending = jobs.filter((j) => j.status === 'pending' || j.status === 'error');
    if (pending.length === 0) return;
    setIsRunning(true);
    for (const j of pending) {
      await runOne(j);
    }
    setIsRunning(false);
  };

  const pendingCount = jobs.filter((j) => j.status === 'pending' || j.status === 'error').length;
  const allDone = jobs.length > 0 && jobs.every((j) => j.status === 'done');

  const unprocessed = invoices.filter((i) => i.status === 'unprocessed');
  const processed = invoices.filter((i) => i.status !== 'unprocessed');
  const visible = (tab === 'unprocessed' ? unprocessed : processed)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12);

  const companyName = (id: string) => companies.find((c) => c.id === id)?.name ?? '—';

  return (
    <Layout title={t('dashboard.title')} subtitle={t('dashboard.subtitle')}>
      {/* HERO */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 shadow-[0_16px_50px_-18px_rgba(15,23,42,0.7)] sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/50 to-transparent" />

        <div className="relative">
          <div className="mb-5 flex items-center gap-2 sm:mb-6">
            <span className="h-1 w-1 rounded-full bg-amber-300" />
            <span className="text-[10px] font-medium uppercase tracking-[0.24em] text-amber-200/90 sm:text-xs">
              {t('dashboard.newInvoice')}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px] lg:gap-5">
            <div
              {...getRootProps()}
              className={`group relative rounded-xl border border-dashed transition ${
                isDragActive
                  ? 'border-amber-300 bg-white/[0.08]'
                  : 'border-white/15 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.06]'
              }`}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col items-center justify-center px-6 py-8 text-center sm:py-10">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-200 to-amber-400 text-slate-900 shadow-lg shadow-amber-500/25 sm:h-14 sm:w-14">
                  <Upload size={20} strokeWidth={2.25} />
                </div>
                <p className="text-sm font-medium text-white sm:text-base">
                  {t('dashboard.dragHere')}
                </p>
                <p className="mt-1 text-[11px] text-slate-400 sm:text-xs">
                  {t('dashboard.fileFormats')}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-md shadow-black/10 transition hover:bg-amber-50"
                  >
                    <Upload size={13} />
                    {t('dashboard.chooseFiles')}
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white backdrop-blur transition hover:bg-white/10"
                  >
                    <Camera size={13} />
                    {t('dashboard.camera')}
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
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur">
              <div>
                <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
                  {t('dashboard.company')}
                </label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  disabled={isRunning}
                  className="h-10 w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 text-sm text-white backdrop-blur focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/20 disabled:opacity-60"
                >
                  <option value="" className="bg-slate-900">
                    {t('dashboard.selectCompany')}
                  </option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id} className="bg-slate-900">
                      {company.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
                  {t('dashboard.invoiceType')}
                </label>
                <div className="inline-flex w-full rounded-lg border border-white/15 bg-white/[0.04] p-0.5">
                  <button
                    type="button"
                    onClick={() => setType('incoming')}
                    disabled={isRunning}
                    className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition ${
                      type === 'incoming'
                        ? 'bg-gradient-to-b from-amber-200 to-amber-400 text-slate-900 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t('dashboard.incoming')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('outgoing')}
                    disabled={isRunning}
                    className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition ${
                      type === 'outgoing'
                        ? 'bg-gradient-to-b from-amber-200 to-amber-400 text-slate-900 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t('dashboard.outgoing')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STAGING */}
      {jobs.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                {allDone
                  ? t('dashboard.processedInvoices')
                  : pendingCount === 0 && isRunning
                    ? t('dashboard.processing')
                    : t('dashboard.readyToProcess')}
              </h2>
              <p className="text-xs text-slate-500">
                {allDone
                  ? t('dashboard.clickToOpen')
                  : `${jobs.length} ${t('dashboard.filesInQueue')}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isRunning && pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setJobs([])}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  {t('dashboard.clear')}
                </button>
              )}
              {allDone ? (
                <Button
                  variant="secondary"
                  onClick={() => setJobs([])}
                  leftIcon={<X size={16} />}
                >
                  {t('dashboard.close')}
                </Button>
              ) : (
                <Button
                  onClick={runAll}
                  disabled={isRunning || pendingCount === 0}
                  leftIcon={isRunning ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                >
                  {isRunning ? t('dashboard.processingBtn') : `${t('dashboard.processBtn')} ${pendingCount > 0 ? `(${pendingCount})` : ''}`}
                </Button>
              )}
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => {
              const isDone = job.status === 'done' && job.invoiceId;
              const isBusy = job.status === 'uploading' || job.status === 'processing';
              const clickable = isDone && !isRunning;
              return (
                <li key={job.id}>
                  <div
                    role={clickable ? 'button' : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    onClick={clickable ? () => openDetail(job.invoiceId!) : undefined}
                    onKeyDown={
                      clickable
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openDetail(job.invoiceId!);
                            }
                          }
                        : undefined
                    }
                    className={`group relative flex items-center gap-3 rounded-xl border p-3 transition ${
                      isDone
                        ? 'border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white'
                        : job.status === 'error'
                          ? 'border-red-200 bg-gradient-to-br from-red-50/60 to-white'
                          : 'border-slate-200 bg-gradient-to-br from-white to-slate-50'
                    } ${
                      clickable
                        ? 'cursor-pointer hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md'
                        : isBusy
                          ? 'cursor-wait'
                          : ''
                    }`}
                  >
                    <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
                      {job.preview ? (
                        <img src={job.preview} alt="" className="h-full w-full object-cover" />
                      ) : job.file.type === 'application/pdf' ? (
                        <FileText size={22} className="text-red-500" />
                      ) : (
                        <ImageIcon size={22} className="text-blue-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{job.file.name}</p>
                      {isBusy ? (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-amber-400 transition-all"
                            style={{ width: `${job.progress}%` }}
                          />
                        </div>
                      ) : (
                        <p
                          className={`text-[11px] ${
                            isDone
                              ? 'text-emerald-600'
                              : job.status === 'error'
                                ? 'text-red-600'
                                : 'text-slate-500'
                          }`}
                        >
                          {job.status === 'pending' && `${(job.file.size / 1024).toFixed(0)} KB · ${t('dashboard.prepared')}`}
                          {isDone && t('dashboard.processedClick')}
                          {job.status === 'error' && (job.error ?? t('common.error'))}
                        </p>
                      )}
                    </div>
                    <div className="flex-shrink-0">
                      {isDone && <CheckCircle2 size={20} className="text-emerald-500" />}
                      {job.status === 'error' && <XCircle size={20} className="text-red-500" />}
                      {isBusy && <Loader2 size={20} className="animate-spin text-indigo-500" />}
                      {job.status === 'pending' && !isRunning && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeJob(job.id);
                          }}
                          className="rounded-md p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-700"
                          aria-label={t('dashboard.remove')}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* INVOICES TABS */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setTab('processed')}
              className={`relative rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === 'processed' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('dashboard.processed')}
              <span
                className={`ml-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                  tab === 'processed' ? 'bg-emerald-400 text-slate-900' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {processed.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('unprocessed')}
              className={`relative rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === 'unprocessed' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('dashboard.unprocessed')}
              <span
                className={`ml-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                  tab === 'unprocessed' ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {unprocessed.length}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            {t('dashboard.viewAll')}
          </button>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-sm text-slate-500">
              {tab === 'unprocessed' ? t('dashboard.noUnprocessed') : t('dashboard.noProcessed')}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((invoice) => (
              <li key={invoice.id}>
                <button
                  type="button"
                  onClick={() => openDetail(invoice.id)}
                  className="group relative flex w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        {invoice.invoiceNumber}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                        {companyName(invoice.companyId)}
                      </p>
                    </div>
                    <InvoiceTypeBadge type={invoice.type} />
                  </div>
                  <div className="mt-5 flex items-end justify-between">
                    <div>
                      <p className="text-[11px] text-slate-400">{t('dashboard.amount')}</p>
                      <p className="text-lg font-semibold text-slate-900">
                        {formatCurrency(invoice.totalAmount)}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500">{formatDate(invoice.invoiceDate)}</p>
                  </div>
                  <div
                    className={`absolute inset-x-0 bottom-0 h-0.5 rounded-b-2xl ${
                      invoice.status === 'unprocessed'
                        ? 'bg-gradient-to-r from-amber-300 to-amber-500'
                        : invoice.status === 'paid'
                          ? 'bg-gradient-to-r from-emerald-400 to-emerald-600'
                          : 'bg-gradient-to-r from-indigo-400 to-indigo-600'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* COMPACT STATS STRIP */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat label={t('dashboard.statCompanies')} value={companies.length} />
        <MiniStat label={t('dashboard.statIncoming')} value={invoices.filter((i) => i.type === 'incoming').length} />
        <MiniStat label={t('dashboard.statOutgoing')} value={invoices.filter((i) => i.type === 'outgoing').length} />
        <MiniStat label={t('dashboard.statUnpaid')} value={invoices.filter((i) => i.status !== 'paid').length} />
      </section>
    </Layout>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-0.5 text-xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}
