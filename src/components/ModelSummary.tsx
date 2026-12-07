import React, { useState, useMemo } from 'react';
import { type ModelResult } from '../utils/rsm';
import { Download, Info, Calculator, HelpCircle, ArrowUpDown } from 'lucide-react';

interface ModelSummaryProps {
  result: ModelResult;
  factors: string[];
}

export default function ModelSummary({ result, factors }: ModelSummaryProps) {
  const [coeffSort, setCoeffSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const formatEquation = () => {
    const { coefficients, termNames } = result;
    let eq = `Y = ${coefficients[0].toFixed(4)}`;
    
    for (let i = 1; i < coefficients.length; i++) {
      const coef = coefficients[i];
      const sign = coef >= 0 ? '+' : '-';
      eq += ` ${sign} ${Math.abs(coef).toFixed(4)}·(${termNames[i]})`;
    }
    return eq;
  };

  const exportToCSV = (type: 'anova' | 'coeffs' | 'summary') => {
    let content = '';
    if (type === 'anova') {
      content = 'Source,DF,SS,MS,F,P\n';
      const { anova } = result;
      content += `Regression,${anova.regression.df},${anova.regression.ss.toFixed(4)},${anova.regression.ms.toFixed(4)},${anova.regression.f.toFixed(4)},${anova.regression.p.toFixed(4)}\n`;
      content += `Residual,${anova.residual.df},${anova.residual.ss.toFixed(4)},${anova.residual.ms.toFixed(4)},,\n`;
      content += `Total,${anova.total.df},${anova.total.ss.toFixed(4)},,,\n`;
    } else if (type === 'coeffs') {
      content = 'Term,Coefficient,SE,t-Value,P-Value\n';
      result.termNames.forEach((name, i) => {
        content += `${name},${result.coefficients[i].toFixed(4)},${result.standardErrors[i].toFixed(4)},${result.tValues[i].toFixed(4)},${result.pValues[i].toFixed(4)}\n`;
      });
    } else {
      content = 'Metric,Value\n';
      content += `R-Squared,${(result.rSquared * 100).toFixed(2)}%\n`;
      content += `Adj. R-Squared,${(result.adjRSquared * 100).toFixed(2)}%\n`;
      content += `Pred. R-Squared,${(result.predictedRSquared * 100).toFixed(2)}%\n`;
      content += `Adequate Precision,${result.adequatePrecision.toFixed(4)}\n`;
      content += `CV%,${result.cvPercent.toFixed(2)}%\n`;
      content += `RMSE,${Math.sqrt(result.msRes).toFixed(4)}\n`;
    }

    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rsm_${type}.csv`;
    a.click();
  };

  const sortedCoeffs = useMemo(() => {
    const data = result.termNames.map((name, i) => ({
      name,
      coef: result.coefficients[i],
      se: result.standardErrors[i],
      t: result.tValues[i],
      p: result.pValues[i]
    }));

    if (coeffSort) {
      data.sort((a, b) => {
        const valA = (a as any)[coeffSort.key];
        const valB = (b as any)[coeffSort.key];
        if (valA < valB) return coeffSort.direction === 'asc' ? -1 : 1;
        if (valA > valB) return coeffSort.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return data;
  }, [result, coeffSort]);

  const handleCoeffSort = (key: string) => {
    setCoeffSort(prev => ({
      key,
      direction: prev?.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const rmse = Math.sqrt(result.msRes);

  return (
    <div className="space-y-6 pb-12">
      {/* Model Equation */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-indigo-600" />
            <h3 className="text-lg font-semibold text-zinc-800">Fitted Regression Equation</h3>
          </div>
          <div className="group relative">
            <HelpCircle className="w-5 h-5 text-zinc-400 cursor-help" />
            <div className="absolute right-0 w-64 p-3 bg-zinc-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-xl">
              This equation represents the quadratic response surface model. It includes linear, square, and interaction terms for all selected factors.
            </div>
          </div>
        </div>
        <div className="p-4 bg-zinc-50 rounded-lg border border-zinc-100 font-mono text-sm overflow-x-auto whitespace-nowrap text-indigo-700">
          {formatEquation()}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">R-Squared</div>
          <div className="text-xl font-bold text-zinc-800">{(result.rSquared * 100).toFixed(2)}%</div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Adj. R-Squared</div>
          <div className="text-xl font-bold text-zinc-800">{(result.adjRSquared * 100).toFixed(2)}%</div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Pred. R-Squared</div>
          <div className="text-xl font-bold text-indigo-600">{(result.predictedRSquared * 100).toFixed(2)}%</div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Adeq. Precision</div>
          <div className="text-xl font-bold text-emerald-600">{result.adequatePrecision.toFixed(2)}</div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">CV%</div>
          <div className="text-xl font-bold text-rose-600">{result.cvPercent.toFixed(2)}%</div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">RMSE</div>
          <div className="text-xl font-bold text-zinc-800">{rmse.toFixed(3)}</div>
        </div>
      </div>

      {/* ANOVA Table */}
      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
        <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <h3 className="text-lg font-semibold text-zinc-800">Analysis of Variance (ANOVA)</h3>
          </div>
          <button 
            onClick={() => exportToCSV('anova')}
            className="flex items-center space-x-2 px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-lg hover:bg-zinc-200 transition-colors text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            <span>Export ANOVA</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3 font-medium">Source</th>
                <th className="px-6 py-3 font-medium text-right">DF</th>
                <th className="px-6 py-3 font-medium text-right">Sum of Squares</th>
                <th className="px-6 py-3 font-medium text-right">Mean Square</th>
                <th className="px-6 py-3 font-medium text-right">F-Value</th>
                <th className="px-6 py-3 font-medium text-right">p-Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              <tr className="hover:bg-zinc-50/50">
                <td className="px-6 py-4 text-zinc-700 font-medium">Regression</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.regression.df}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.regression.ss.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.regression.ms.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right font-semibold text-indigo-600">{result.anova.regression.f.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right font-semibold text-indigo-600">{result.anova.regression.p < 0.0001 ? '< 0.0001' : result.anova.regression.p.toFixed(4)}</td>
              </tr>
              <tr className="hover:bg-zinc-50/50">
                <td className="px-6 py-4 text-zinc-700 font-medium">Residual</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.residual.df}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.residual.ss.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">{result.anova.residual.ms.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">-</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">-</td>
              </tr>
              <tr className="hover:bg-zinc-50/50 bg-zinc-50">
                <td className="px-6 py-4 text-zinc-700 font-semibold">Total</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right font-semibold">{result.anova.total.df}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right font-semibold">{result.anova.total.ss.toFixed(4)}</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">-</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">-</td>
                <td className="px-6 py-4 text-zinc-700 font-mono text-right">-</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Coefficients Table */}
      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
        <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <h3 className="text-lg font-semibold text-zinc-800">Coefficients (Quadratic Model)</h3>
          </div>
          <button 
            onClick={() => exportToCSV('coeffs')}
            className="flex items-center space-x-2 px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-lg hover:bg-zinc-200 transition-colors text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            <span>Export Coefficients</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3 font-medium cursor-pointer hover:bg-zinc-100" onClick={() => handleCoeffSort('name')}>
                  <div className="flex items-center space-x-1">
                    <span>Term</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="px-6 py-3 font-medium text-right cursor-pointer hover:bg-zinc-100" onClick={() => handleCoeffSort('coef')}>
                  <div className="flex items-center justify-end space-x-1">
                    <span>Coefficient</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="px-6 py-3 font-medium text-right cursor-pointer hover:bg-zinc-100" onClick={() => handleCoeffSort('se')}>
                  <div className="flex items-center justify-end space-x-1">
                    <span>SE</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="px-6 py-3 font-medium text-right cursor-pointer hover:bg-zinc-100" onClick={() => handleCoeffSort('t')}>
                  <div className="flex items-center justify-end space-x-1">
                    <span>t-Value</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="px-6 py-3 font-medium text-right cursor-pointer hover:bg-zinc-100" onClick={() => handleCoeffSort('p')}>
                  <div className="flex items-center justify-end space-x-1">
                    <span>p-Value</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {sortedCoeffs.map((row) => (
                <tr key={row.name} className="hover:bg-zinc-50/50">
                  <td className="px-6 py-4 text-zinc-700 font-medium">{row.name}</td>
                  <td className="px-6 py-4 text-zinc-700 font-mono text-right">
                    {row.coef.toFixed(6)}
                  </td>
                  <td className="px-6 py-4 text-zinc-700 font-mono text-right">
                    {row.se.toFixed(6)}
                  </td>
                  <td className="px-6 py-4 text-zinc-700 font-mono text-right">
                    {row.t.toFixed(4)}
                  </td>
                  <td className={`px-6 py-4 font-mono text-right ${row.p < 0.05 ? 'text-indigo-600 font-semibold' : 'text-zinc-700'}`}>
                    {row.p < 0.0001 ? '< 0.0001' : row.p.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
        <div className="p-6 border-b border-zinc-200">
          <h2 className="text-lg font-semibold text-zinc-800">Optimization (Bounded)</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Maximum Response</h3>
            <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200">
              <div className="text-2xl font-light text-indigo-600 mb-4">
                Y = {result.optimum.max.value.toFixed(4)}
              </div>
              <div className="space-y-2">
                {factors.map((f, i) => (
                  <div key={f} className="flex justify-between text-sm">
                    <span className="text-zinc-500 font-medium">{f}</span>
                    <span className="font-mono text-zinc-800">{result.optimum.max.point[i].toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Minimum Response</h3>
            <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200">
              <div className="text-2xl font-light text-rose-600 mb-4">
                Y = {result.optimum.min.value.toFixed(4)}
              </div>
              <div className="space-y-2">
                {factors.map((f, i) => (
                  <div key={f} className="flex justify-between text-sm">
                    <span className="text-zinc-500 font-medium">{f}</span>
                    <span className="font-mono text-zinc-800">{result.optimum.min.point[i].toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
