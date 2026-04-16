import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { CompanyForm } from '@/components/companies/CompanyForm';
import { InvoiceDetail } from '@/components/invoices/InvoiceDetail';
import { InvoiceUpload } from '@/components/invoices/InvoiceUpload';
import { Modal } from '@/components/ui/Modal';
import { CompaniesPage } from '@/pages/CompaniesPage';
import { Dashboard } from '@/pages/Dashboard';
import { InvoicesPage } from '@/pages/InvoicesPage';
import { useTranslation } from '@/hooks/useTranslation';
import { useAppStore } from '@/store/appStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

function GlobalModals() {
  const isCompanyModalOpen = useAppStore((s) => s.isCompanyModalOpen);
  const closeCompanyModal = useAppStore((s) => s.closeCompanyModal);
  const editingCompanyId = useAppStore((s) => s.editingCompanyId);
  const isUploadModalOpen = useAppStore((s) => s.isUploadModalOpen);
  const closeUploadModal = useAppStore((s) => s.closeUploadModal);
  const detailInvoiceId = useAppStore((s) => s.detailInvoiceId);
  const { t } = useTranslation();

  return (
    <>
      <Modal
        open={isCompanyModalOpen}
        onClose={closeCompanyModal}
        title={editingCompanyId ? t('companyForm.editTitle') : t('companyForm.addTitle')}
      >
        {isCompanyModalOpen && <CompanyForm key={editingCompanyId ?? 'new'} />}
      </Modal>
      <Modal open={isUploadModalOpen} onClose={closeUploadModal} title={t('upload.title')}>
        {isUploadModalOpen && <InvoiceUpload />}
      </Modal>
      {detailInvoiceId && <InvoiceDetail />}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
        </Routes>
        <GlobalModals />
        <Toaster position="top-right" richColors closeButton />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
