import React, { useState } from 'react';
import { Edit2, Check } from 'lucide-react';

interface DataPreviewProps {
  data: any[];
  columns: string[];
  onDataChange?: (newData: any[]) => void;
}

export default function DataPreview({ data, columns, onDataChange }: DataPreviewProps) {
  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const handleEditClick = (idx: number, row: any) => {
    setEditingRow(idx);
    const initialValues: Record<string, string> = {};
    columns.forEach(col => {
      initialValues[col] = row[col] !== undefined && row[col] !== null ? String(row[col]) : '';
    });
    setEditValues(initialValues);
  };

  const handleSaveClick = (idx: number) => {
    if (onDataChange) {
      const newData = [...data];
      const newRow = { ...newData[idx] };
      columns.forEach(col => {
        // Try to parse as number if possible
        const val = editValues[col];
        newRow[col] = val === '' ? '' : isNaN(Number(val)) ? val : Number(val);
      });
      newData[idx] = newRow;
      onDataChange(newData);
    }
    setEditingRow(null);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
      <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold text-zinc-800">Dataset Preview</h2>
          <p className="text-sm text-zinc-500 mt-1">Showing {data.length} rows and {columns.length} columns.</p>
        </div>
        {onDataChange && (
          <div className="text-sm text-zinc-500 bg-zinc-50 px-3 py-1.5 rounded-md border border-zinc-200">
            Editable Mode Active
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200">
            <tr>
              <th className="px-6 py-3 font-medium w-16">#</th>
              {columns.map(col => (
                <th key={col} className="px-6 py-3 font-medium">{col}</th>
              ))}
              {onDataChange && <th className="px-6 py-3 font-medium w-20 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {data.slice(0, 100).map((row, idx) => (
              <tr key={idx} className="hover:bg-zinc-50/50 group">
                <td className="px-6 py-4 text-zinc-400">{idx + 1}</td>
                {columns.map(col => (
                  <td key={col} className="px-6 py-4 text-zinc-700 font-mono text-xs">
                    {editingRow === idx ? (
                      <input
                        type="text"
                        value={editValues[col] || ''}
                        onChange={(e) => setEditValues({ ...editValues, [col]: e.target.value })}
                        className="w-full p-1 border border-indigo-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                      />
                    ) : (
                      typeof row[col] === 'number' ? Number(row[col]).toFixed(4) : row[col]
                    )}
                  </td>
                ))}
                {onDataChange && (
                  <td className="px-6 py-4 text-right">
                    {editingRow === idx ? (
                      <button 
                        onClick={() => handleSaveClick(idx)}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <button 
                        onClick={() => handleEditClick(idx, row)}
                        className="p-1.5 text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length > 100 && (
        <div className="p-4 text-center text-sm text-zinc-500 bg-zinc-50 border-t border-zinc-200">
          Showing first 100 rows.
        </div>
      )}
    </div>
  );
}
