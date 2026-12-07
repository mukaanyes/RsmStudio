import React, { useState, useMemo } from 'react';
import Plot from 'react-plotly.js';
import { Download, Table as TableIcon, Eye, EyeOff } from 'lucide-react';
// @ts-ignore
import jStat from 'jstat';

interface CorrelationHeatmapProps {
  data: any[];
  factors: string[];
  responses: string[];
}

export default function CorrelationHeatmap({ data, factors, responses }: CorrelationHeatmapProps) {
  const [includeFactors, setIncludeFactors] = useState(true);
  const [includeResponses, setIncludeResponses] = useState(true);
  const [showValues, setShowValues] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const selectedColumns = useMemo(() => {
    const cols: string[] = [];
    if (includeFactors) cols.push(...factors);
    if (includeResponses) cols.push(...responses);
    return cols;
  }, [factors, responses, includeFactors, includeResponses]);

  const correlationMatrix = useMemo(() => {
    if (selectedColumns.length === 0) return [];
    
    const matrix: number[][] = [];
    for (let i = 0; i < selectedColumns.length; i++) {
      const row: number[] = [];
      for (let j = 0; j < selectedColumns.length; j++) {
        const x = data.map(d => Number(d[selectedColumns[i]]));
        const y = data.map(d => Number(d[selectedColumns[j]]));
        
        const stdX = jStat.stdev(x, true);
        const stdY = jStat.stdev(y, true);
        
        if (stdX === 0 || stdY === 0) {
          row.push(0);
        } else {
          row.push(jStat.corrcoeff(x, y));
        }
      }
      matrix.push(row);
    }
    return matrix;
  }, [data, selectedColumns]);

  const exportToCSV = () => {
    let content = ',' + selectedColumns.join(',') + '\n';
    correlationMatrix.forEach((row, i) => {
      content += selectedColumns[i] + ',' + row.join(',') + '\n';
    });

    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'correlation_matrix.csv';
    a.click();
  };

  const sortedMatrixData = useMemo(() => {
    const tableData = selectedColumns.map((col, i) => ({
      variable: col,
      correlations: correlationMatrix[i]
    }));

    if (sortConfig) {
      const colIdx = selectedColumns.indexOf(sortConfig.key);
      tableData.sort((a, b) => {
        const valA = colIdx === -1 ? a.variable : a.correlations[colIdx];
        const valB = colIdx === -1 ? b.variable : b.correlations[colIdx];
        
        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return tableData;
  }, [selectedColumns, correlationMatrix, sortConfig]);

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev?.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-semibold text-zinc-800">Correlation Heatmap</h3>
          <div className="flex items-center space-x-6">
            <div className="flex space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={includeFactors} 
                  onChange={e => setIncludeFactors(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-zinc-700">Input</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={includeResponses} 
                  onChange={e => setIncludeResponses(e.target.checked)}
                  className="w-4 h-4 text-rose-500 rounded border-zinc-300 focus:ring-rose-500"
                />
                <span className="text-sm font-medium text-zinc-700">Output</span>
              </label>
            </div>
            
            <button 
              onClick={() => setShowValues(!showValues)}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-colors text-sm font-medium ${showValues ? 'bg-indigo-100 text-indigo-700' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
            >
              {showValues ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showValues ? 'Hide Values' : 'Show Values'}</span>
            </button>
          </div>
        </div>
        
        {selectedColumns.length > 1 ? (
          <div className="w-full aspect-square max-w-2xl mx-auto">
            <Plot
              data={[
                {
                  z: correlationMatrix,
                  x: selectedColumns,
                  y: selectedColumns,
                  type: 'heatmap',
                  colorscale: 'RdBu',
                  zmin: -1,
                  zmax: 1,
                  text: showValues ? correlationMatrix.map(row => row.map(v => v.toFixed(2))) : undefined,
                  texttemplate: showValues ? '%{text}' : undefined,
                  colorbar: { title: 'Correlation' }
                } as any
              ]}
              layout={{
                autosize: true,
                margin: { l: 80, r: 20, b: 80, t: 20 },
                xaxis: { side: 'bottom' }
              }}
              useResizeHandler={true}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        ) : (
          <div className="flex items-center justify-center h-64 text-zinc-500 text-sm">
            Please select at least two parameters to view the correlation heatmap.
          </div>
        )}
      </div>

      {selectedColumns.length > 1 && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-semibold text-zinc-800">Pair Plots (Scatterplot Matrix)</h3>
            <p className="text-sm text-zinc-500">Visualize pairwise relationships and distributions between selected variables.</p>
          </div>
          <div className="w-full aspect-square max-w-4xl mx-auto">
            <Plot
              data={[
                {
                  type: 'splom',
                  dimensions: selectedColumns.map(col => ({
                    label: col,
                    values: data.map(d => Number(d[col]))
                  })),
                  marker: {
                    color: '#4f46e5',
                    size: 5,
                    opacity: 0.7,
                    line: {
                      color: 'white',
                      width: 0.5
                    }
                  },
                  diagonal: { visible: false }
                } as any
              ]}
              layout={{
                autosize: true,
                hovermode: 'closest',
                dragmode: 'select',
                plot_bgcolor: 'rgba(240,240,240, 0.95)',
                margin: { l: 50, r: 50, b: 50, t: 50 }
              }}
              useResizeHandler={true}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        </div>
      )}

      {selectedColumns.length > 1 && (
        <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <TableIcon className="w-5 h-5 text-zinc-500" />
              <h3 className="text-lg font-semibold text-zinc-800">Correlation Matrix Table</h3>
            </div>
            <button 
              onClick={exportToCSV}
              className="flex items-center space-x-2 px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-lg hover:bg-zinc-200 transition-colors text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200 sticky top-0">
                <tr>
                  <th 
                    className="px-6 py-3 font-medium cursor-pointer hover:bg-zinc-100 transition-colors"
                    onClick={() => handleSort('variable')}
                  >
                    Variable
                  </th>
                  {selectedColumns.map(col => (
                    <th 
                      key={col} 
                      className="px-6 py-3 font-medium text-center cursor-pointer hover:bg-zinc-100 transition-colors"
                      onClick={() => handleSort(col)}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {sortedMatrixData.map((row) => (
                  <tr key={row.variable} className="hover:bg-zinc-50/50">
                    <td className="px-6 py-3 font-medium text-zinc-700 bg-zinc-50/30 sticky left-0">{row.variable}</td>
                    {row.correlations.map((val, idx) => (
                      <td 
                        key={idx} 
                        className={`px-6 py-3 text-center font-mono text-xs ${Math.abs(val) > 0.7 ? 'font-bold text-indigo-600' : 'text-zinc-600'}`}
                      >
                        {val.toFixed(4)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
