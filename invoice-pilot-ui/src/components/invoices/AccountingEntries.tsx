import { formatCurrency } from '@/lib/utils';
import type { JournalEntry } from '@/types';

interface AccountingEntriesProps {
  entry: JournalEntry;
}

export function AccountingEntries({ entry }: AccountingEntriesProps) {
  const debitTotal = entry.debit.reduce((sum, r) => sum + r.amount, 0);
  const creditTotal = entry.credit.reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-4">
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Должи
        </h4>
        <div className="overflow-hidden rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-500">
                <th className="px-3 py-2">Сметка</th>
                <th className="px-3 py-2">Назив</th>
                <th className="px-3 py-2 text-right">Износ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entry.debit.map((record, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 font-mono text-xs text-slate-700">{record.account}</td>
                  <td className="px-3 py-2 text-slate-700">{record.accountName}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-900">
                    {formatCurrency(record.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Побарува
        </h4>
        <div className="overflow-hidden rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-500">
                <th className="px-3 py-2">Сметка</th>
                <th className="px-3 py-2">Назив</th>
                <th className="px-3 py-2 text-right">Износ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entry.credit.map((record, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 font-mono text-xs text-slate-700">{record.account}</td>
                  <td className="px-3 py-2 text-slate-700">{record.accountName}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-900">
                    {formatCurrency(record.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div
        className={`flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium ${
          debitTotal === creditTotal
            ? 'bg-green-50 text-green-700'
            : 'bg-amber-50 text-amber-700'
        }`}
      >
        <span>{debitTotal === creditTotal ? 'Балансирано' : 'Небалансирано'}</span>
        <span>
          {formatCurrency(debitTotal)} / {formatCurrency(creditTotal)}
        </span>
      </div>
    </div>
  );
}
