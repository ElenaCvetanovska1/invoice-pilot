import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { BusinessType, InvoiceStatus, InvoiceType } from '@/types';
import {
  getBusinessTypeLabel,
  getInvoiceStatusLabel,
  getInvoiceTypeLabel,
} from '@/lib/utils';

type Tone = 'gray' | 'blue' | 'green' | 'orange' | 'red' | 'amber' | 'violet';

const toneClasses: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-green-50 text-green-700 ring-green-200',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
};

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'gray', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const statusTone: Record<InvoiceStatus, Tone> = {
  unprocessed: 'gray',
  processed: 'blue',
  paid: 'green',
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge tone={statusTone[status]}>{getInvoiceStatusLabel(status)}</Badge>;
}

const typeTone: Record<InvoiceType, Tone> = {
  incoming: 'blue',
  outgoing: 'orange',
};

export function InvoiceTypeBadge({ type }: { type: InvoiceType }) {
  return <Badge tone={typeTone[type]}>{getInvoiceTypeLabel(type)}</Badge>;
}

const businessTone: Record<BusinessType, Tone> = {
  trade: 'blue',
  services: 'violet',
  production: 'amber',
  agriculture: 'green',
  other: 'gray',
};

export function BusinessTypeBadge({ type }: { type: BusinessType }) {
  return <Badge tone={businessTone[type]}>{getBusinessTypeLabel(type)}</Badge>;
}
