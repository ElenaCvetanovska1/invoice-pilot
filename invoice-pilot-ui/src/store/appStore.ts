import { create } from 'zustand';
import type { InvoiceType } from '@/types';

interface AppState {
  selectedCompanyId: string | null;
  setSelectedCompanyId: (id: string | null) => void;

  activeInvoiceTab: InvoiceType;
  setActiveInvoiceTab: (tab: InvoiceType) => void;

  isCompanyModalOpen: boolean;
  editingCompanyId: string | null;
  openCompanyModal: (id?: string | null) => void;
  closeCompanyModal: () => void;

  isUploadModalOpen: boolean;
  openUploadModal: () => void;
  closeUploadModal: () => void;

  detailInvoiceId: string | null;
  openInvoiceDetail: (id: string) => void;
  closeInvoiceDetail: () => void;

  isMobileSidebarOpen: boolean;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedCompanyId: null,
  setSelectedCompanyId: (id) => set({ selectedCompanyId: id }),

  activeInvoiceTab: 'incoming',
  setActiveInvoiceTab: (tab) => set({ activeInvoiceTab: tab }),

  isCompanyModalOpen: false,
  editingCompanyId: null,
  openCompanyModal: (id = null) => set({ isCompanyModalOpen: true, editingCompanyId: id }),
  closeCompanyModal: () => set({ isCompanyModalOpen: false, editingCompanyId: null }),

  isUploadModalOpen: false,
  openUploadModal: () => set({ isUploadModalOpen: true }),
  closeUploadModal: () => set({ isUploadModalOpen: false }),

  detailInvoiceId: null,
  openInvoiceDetail: (id) => set({ detailInvoiceId: id }),
  closeInvoiceDetail: () => set({ detailInvoiceId: null }),

  isMobileSidebarOpen: false,
  openMobileSidebar: () => set({ isMobileSidebarOpen: true }),
  closeMobileSidebar: () => set({ isMobileSidebarOpen: false }),
}));
