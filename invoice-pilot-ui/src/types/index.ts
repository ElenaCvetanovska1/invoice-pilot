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

export interface BankAccount {
  accountNumber?: string | null;
  bankName?: string | null;
}

export interface InvoiceItem {
  itemCode?: string | null;
  description: string;
  quantity?: number | null;
  unit?: string | null;
  protectedPrice?: number | null;
  discountPercent?: number | null;
  priceExVat?: number | null;
  netAmount?: number | null;
  vatRate?: number | null;
  vatAmount?: number | null;
  priceInclVat?: number | null;
  totalAmount?: number | null;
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

export interface Party {
  name?: string | null;
  taxId?: string | null;
  registrationId?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  bankAccounts?: BankAccount[];
  // Legacy single string — kept for backward compat on reads from older JSON.
  bankAccount?: string | null;
}

export interface InvoiceSummary {
  netAmount?: number | null;
  discountAmount?: number | null;
  shippingAmount?: number | null;
  additionalCharges?: number | null;
  vatAmount?: number | null;
  totalAmount?: number | null;
  paidAmount?: number | null;
  amountDue?: number | null;
}

export interface Invoice {
  id: string;
  companyId: string;
  type: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  servicePeriod?: string | null;
  placeOfIssue?: string | null;
  supplier: string;
  customer: string;
  supplierParty?: Party;
  customerParty?: Party;
  items: InvoiceItem[];
  summary?: InvoiceSummary;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  vatRate: number;
  status: InvoiceStatus;
  supplierTaxId?: string;
  supplierBankAccount?: string;
  paymentMethod?: string;
  currency?: string;
  additionalFields?: Record<string, string | number | boolean | null>;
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
  servicePeriod?: string | null;
  placeOfIssue?: string | null;
  supplier: string;
  customer: string;
  supplierParty?: Party;
  customerParty?: Party;
  items: InvoiceItem[];
  summary?: InvoiceSummary;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  vatRate: number;
  status: InvoiceStatus;
  supplierTaxId?: string;
  supplierBankAccount?: string;
  paymentMethod?: string;
  currency?: string;
  additionalFields?: Record<string, string | number | boolean | null>;
  journalEntry?: JournalEntry;
  fileUrl?: string;
  notes?: string;
}
