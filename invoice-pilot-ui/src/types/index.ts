export type InvoiceType = 'incoming' | 'outgoing';
export type InvoiceStatus = 'unprocessed' | 'processed' | 'paid';
export type BusinessType = 'trade' | 'services' | 'production' | 'agriculture' | 'other';

export interface Company {
  id: string;
  name: string;
  taxId: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  bankAccount: string;
  businessType: BusinessType;
  aiContext?: string;
  createdAt: string;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit: string;
  priceExVat: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
}

export interface AccountingRecord {
  account: string;
  accountName: string;
  amount: number;
  description: string;
}

export interface JournalEntry {
  debit: AccountingRecord[];
  credit: AccountingRecord[];
  isBalanced: boolean;
}

export interface Invoice {
  id: string;
  companyId: string;
  type: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  supplier: string;
  customer: string;
  items: InvoiceItem[];
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  vatRate: number;
  status: InvoiceStatus;
  supplierTaxId?: string;
  supplierBankAccount?: string;
  paymentMethod?: string;
  currency?: string;
  journalEntry?: JournalEntry;
  fileUrl?: string;
  notes?: string;
  createdAt: string;
}

export interface CreateCompanyRequest {
  name: string;
  taxId: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  bankAccount: string;
  businessType: BusinessType;
  aiContext?: string;
}

export interface CreateInvoiceRequest {
  companyId: string;
  type: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  supplier: string;
  customer: string;
  items: InvoiceItem[];
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  vatRate: number;
  status: InvoiceStatus;
  fileUrl?: string;
  notes?: string;
}
