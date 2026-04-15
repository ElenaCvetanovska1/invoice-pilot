import { Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { AccountingRecord, JournalEntry } from '@/types';

interface AccountingEntriesProps {
  entry: JournalEntry;
  onChange?: (entry: JournalEntry) => void;
}

const EMPTY_RECORD: AccountingRecord = {
  account: '',
  accountName: '',
  amount: 0,
  description: '',
};

export function AccountingEntries({ entry, onChange }: AccountingEntriesProps) {
  const debitTotal = entry.debit.reduce((sum, r) => sum + r.amount, 0);
  const creditTotal = entry.credit.reduce((sum, r) => sum + r.amount, 0);
  const editable = !!onChange;

  const updateSide = (side: 'debit' | 'credit', records: AccountingRecord[]) => {
    if (!onChange) return;
    onChange({ ...entry, [side]: records, isBalanced: sumOf(side === 'debit' ? records : entry.debit) === sumOf(side === 'credit' ? records : entry.credit) });
  };

  const updateRecord = (side: 'debit' | 'credit', idx: number, patch: Partial<AccountingRecord>) => {
    const current = entry[side];
    const next = current.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    updateSide(side, next);
  };

  const addRecord = (side: 'debit' | 'credit') => {
    updateSide(side, [...entry[side], { ...EMPTY_RECORD }]);
  };

  const removeRecord = (side: 'debit' | 'credit', idx: number) => {
    updateSide(side, entry[side].filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <Side
        title="Должи"
        records={entry.debit}
        editable={editable}
        onUpdate={(idx, patch) => updateRecord('debit', idx, patch)}
        onAdd={() => addRecord('debit')}
        onRemove={(idx) => removeRecord('debit', idx)}
      />
      <Side
        title="Побарува"
        records={entry.credit}
        editable={editable}
        onUpdate={(idx, patch) => updateRecord('credit', idx, patch)}
        onAdd={() => addRecord('credit')}
        onRemove={(idx) => removeRecord('credit', idx)}
      />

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

function sumOf(records: AccountingRecord[]) {
  return records.reduce((s, r) => s + r.amount, 0);
}

function Side({
  title,
  records,
  editable,
  onUpdate,
  onAdd,
  onRemove,
}: {
  title: string;
  records: AccountingRecord[];
  editable: boolean;
  onUpdate: (idx: number, patch: Partial<AccountingRecord>) => void;
  onAdd: () => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</h4>
        {editable && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <Plus size={12} /> Додај
          </button>
        )}
      </div>
      <div className="overflow-hidden rounded-md border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
              <th className="px-3 py-2 font-medium">Сметка</th>
              <th className="px-3 py-2 font-medium">Назив</th>
              <th className="px-3 py-2 text-right font-medium">Износ</th>
              {editable && <th className="w-8" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 && (
              <tr>
                <td colSpan={editable ? 4 : 3} className="px-3 py-3 text-center text-xs text-slate-400">
                  Нема записи
                </td>
              </tr>
            )}
            {records.map((record, idx) => (
              <tr key={idx} className="hover:bg-slate-50/60">
                <td className="px-2 py-1">
                  {editable ? (
                    <input
                      type="text"
                      value={record.account}
                      placeholder="000"
                      onChange={(e) => onUpdate(idx, { account: e.target.value })}
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 font-mono text-xs text-slate-700 outline-none placeholder:text-slate-300 hover:border-slate-200 hover:bg-white focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    />
                  ) : (
                    <span className="px-1.5 font-mono text-xs text-slate-700">{record.account}</span>
                  )}
                </td>
                <td className="px-2 py-1">
                  {editable ? (
                    <input
                      type="text"
                      value={record.accountName}
                      placeholder="Назив"
                      onChange={(e) => onUpdate(idx, { accountName: e.target.value })}
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-700 outline-none placeholder:text-slate-300 hover:border-slate-200 hover:bg-white focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    />
                  ) : (
                    <span className="px-1.5 text-xs text-slate-700">{record.accountName}</span>
                  )}
                </td>
                <td className="px-2 py-1 text-right">
                  {editable ? (
                    <input
                      type="number"
                      value={record.amount}
                      onChange={(e) => onUpdate(idx, { amount: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-right text-xs font-medium text-slate-900 outline-none hover:border-slate-200 hover:bg-white focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    />
                  ) : (
                    <span className="px-1.5 text-xs font-medium text-slate-900">
                      {formatCurrency(record.amount)}
                    </span>
                  )}
                </td>
                {editable && (
                  <td className="pr-2">
                    <button
                      type="button"
                      onClick={() => onRemove(idx)}
                      className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                      aria-label="Избриши"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
