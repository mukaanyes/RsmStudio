import React, { useState } from 'react';
import { Download, Plus, Trash2, ArrowRight, Table, HelpCircle } from 'lucide-react';
import { generateCCD, generateBBD, generateFullFactorial, type FactorSettings } from '../utils/doe';
import Papa from 'papaparse';

interface DOEProps {
  onUseDesign: (data: any[], columns: string[], factors: string[]) => void;
}

export default function DesignOfExperiments({ onUseDesign }: DOEProps) {
  const [designType, setDesignType] = useState<'ccd' | 'bbd' | 'factorial'>('ccd');
  const [factors, setFactors] = useState<FactorSettings[]>([
    { name: 'X1', type: 'continuous', low: -1, high: 1 },
    { name: 'X2', type: 'continuous', low: -1, high: 1 },
    { name: 'X3', type: 'continuous', low: -1, high: 1 }
  ]);
  const [centerPoints, setCenterPoints] = useState(5);
  const [alphaType, setAlphaType] = useState<'rotatable' | 'face-centered' | 'orthogonal' | 'custom'>('rotatable');
  const [customAlpha, setCustomAlpha] = useState(1.414);
  const [factorialLevels, setFactorialLevels] = useState<2 | 3>(2);
  const [generatedDesign, setGeneratedDesign] = useState<any[] | null>(null);

  const hasCategorical = factors.some(f => f.type === 'categorical');

  const addFactor = () => {
    if (factors.length >= 5) return;
    setFactors([...factors, { name: `X${factors.length + 1}`, type: 'continuous', low: -1, high: 1 }]);
  };

  const removeFactor = (index: number) => {
    if (factors.length <= 2) return;
    setFactors(factors.filter((_, i) => i !== index));
  };

  const updateFactor = (index: number, field: keyof FactorSettings, value: string | number) => {
    const newFactors = [...factors];
    newFactors[index] = { ...newFactors[index], [field]: value };
    
    // If changing type to categorical, ensure design type is factorial
    if (field === 'type' && value === 'categorical' && designType !== 'factorial') {
      setDesignType('factorial');
    }
    
    // Set default values when switching types
    if (field === 'type' && value === 'categorical') {
      newFactors[index].low = 'Level 1';
      newFactors[index].high = 'Level 2';
    } else if (field === 'type' && value === 'continuous') {
      newFactors[index].low = -1;
      newFactors[index].high = 1;
    }
    
    setFactors(newFactors);
  };

  const handleGenerate = () => {
    try {
      let design;
      if (designType === 'ccd') {
        design = generateCCD(factors, alphaType, customAlpha, centerPoints);
      } else if (designType === 'bbd') {
        if (factors.length < 3 || factors.length > 5) {
          alert("Box-Behnken Design requires 3 to 5 factors.");
          return;
        }
        design = generateBBD(factors, centerPoints);
      } else {
        design = generateFullFactorial(factors, factorialLevels);
      }
      
      // Add empty response column
      const designWithResponse = design.map((row, i) => ({
        Run: i + 1,
        ...row,
        Y: ''
      }));
      
      setGeneratedDesign(designWithResponse);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDownload = () => {
    if (!generatedDesign) return;
    const csv = Papa.unparse(generatedDesign);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${designType.toUpperCase()}_Design.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleUseDesign = () => {
    if (!generatedDesign) return;
    const factorNames = factors.map(f => f.name);
    const columns = ['Run', ...factorNames, 'Y'];
    onUseDesign(generatedDesign, columns, factorNames);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Configuration Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <h3 className="text-lg font-semibold text-zinc-800 mb-4">Design Settings</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Design Type</label>
                <select 
                  value={designType} 
                  onChange={e => setDesignType(e.target.value as any)}
                  className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="ccd" disabled={hasCategorical}>Central Composite Design (CCD)</option>
                  <option value="bbd" disabled={hasCategorical}>Box-Behnken Design (BBD)</option>
                  <option value="factorial">Full Factorial Design</option>
                </select>
                {hasCategorical && (
                  <p className="text-xs text-amber-600 mt-1">
                    CCD and BBD are disabled because they require all factors to be continuous.
                  </p>
                )}
              </div>

              {designType === 'factorial' && (
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Levels</label>
                  <select 
                    value={factorialLevels} 
                    onChange={e => setFactorialLevels(Number(e.target.value) as 2 | 3)}
                    className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option value={2}>2-Level (2^k)</option>
                    <option value={3}>3-Level (3^k)</option>
                  </select>
                </div>
              )}

              {designType === 'ccd' && (
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <label className="block text-sm font-medium text-zinc-700">Alpha (Axial Distance)</label>
                    <div className="group relative">
                      <HelpCircle className="w-4 h-4 text-zinc-400 cursor-help" />
                      <div className="absolute left-0 w-64 p-3 bg-zinc-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-xl">
                        Rotatable: Constant variance at equal distance. Face-Centered: Axial points on factor faces (α=1).
                      </div>
                    </div>
                  </div>
                  <select 
                    value={alphaType} 
                    onChange={e => setAlphaType(e.target.value as any)}
                    className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option value="rotatable">Rotatable</option>
                    <option value="face-centered">Face-Centered (α = 1)</option>
                    <option value="orthogonal">Orthogonal</option>
                    <option value="custom">Custom</option>
                  </select>
                  {alphaType === 'custom' && (
                    <input 
                      type="number" 
                      step="0.001"
                      value={customAlpha}
                      onChange={e => setCustomAlpha(Number(e.target.value))}
                      className="mt-2 w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  )}
                </div>
              )}

              {designType !== 'factorial' && (
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <label className="block text-sm font-medium text-zinc-700">Center Points</label>
                    <div className="group relative">
                      <HelpCircle className="w-4 h-4 text-zinc-400 cursor-help" />
                      <div className="absolute left-0 w-64 p-3 bg-zinc-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-xl">
                        Center points are used to estimate pure error and check for curvature.
                      </div>
                    </div>
                  </div>
                  <input 
                    type="number" 
                    min="1" max="20"
                    value={centerPoints}
                    onChange={e => setCenterPoints(Number(e.target.value))}
                    className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-zinc-800">Factors</h3>
              <button 
                onClick={addFactor}
                disabled={factors.length >= 5 || (designType === 'bbd' && factors.length >= 5)}
                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-3">
              {factors.map((factor, idx) => (
                <div key={idx} className="flex flex-col space-y-2 bg-zinc-50 p-3 rounded-lg border border-zinc-200">
                  <div className="flex items-center space-x-2">
                    <input 
                      type="text" 
                      value={factor.name}
                      onChange={e => updateFactor(idx, 'name', e.target.value)}
                      className="w-24 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                      placeholder="Name"
                    />
                    <select
                      value={factor.type}
                      onChange={e => updateFactor(idx, 'type', e.target.value)}
                      className="flex-1 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="continuous">Continuous</option>
                      <option value="categorical">Categorical</option>
                    </select>
                    <button 
                      onClick={() => removeFactor(idx)}
                      disabled={factors.length <= 2}
                      className="p-1.5 text-zinc-400 hover:text-rose-500 disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-zinc-500 w-12">Low:</span>
                    {factor.type === 'continuous' ? (
                      <input 
                        type="number" 
                        step="0.1"
                        value={factor.low}
                        onChange={e => updateFactor(idx, 'low', Number(e.target.value))}
                        className="flex-1 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                      />
                    ) : (
                      <input 
                        type="text" 
                        value={factor.low}
                        onChange={e => updateFactor(idx, 'low', e.target.value)}
                        className="flex-1 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                        placeholder="Level 1"
                      />
                    )}
                    <span className="text-xs text-zinc-500 w-12 text-center">High:</span>
                    {factor.type === 'continuous' ? (
                      <input 
                        type="number" 
                        step="0.1"
                        value={factor.high}
                        onChange={e => updateFactor(idx, 'high', Number(e.target.value))}
                        className="flex-1 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                      />
                    ) : (
                      <input 
                        type="text" 
                        value={factor.high}
                        onChange={e => updateFactor(idx, 'high', e.target.value)}
                        className="flex-1 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                        placeholder="Level 2"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={handleGenerate}
              className="w-full mt-6 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
            >
              Generate Design
            </button>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-2">
          {generatedDesign ? (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden flex flex-col h-full">
              <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-800">Generated Design</h2>
                  <p className="text-sm text-zinc-500 mt-1">{generatedDesign.length} runs generated.</p>
                </div>
                <div className="flex space-x-3">
                  <button 
                    onClick={handleDownload}
                    className="flex items-center space-x-2 px-4 py-2 bg-white border border-zinc-300 text-zinc-700 rounded-lg hover:bg-zinc-50 transition-colors text-sm font-medium"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download CSV</span>
                  </button>
                  <button 
                    onClick={handleUseDesign}
                    className="flex items-center space-x-2 px-4 py-2 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors text-sm font-medium"
                  >
                    <span>Use this Design</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200 sticky top-0">
                    <tr>
                      {Object.keys(generatedDesign[0]).map(col => (
                        <th key={col} className="px-6 py-3 font-medium">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {generatedDesign.map((row, idx) => (
                      <tr key={idx} className="hover:bg-zinc-50/50">
                        {Object.keys(row).map(col => (
                          <td key={col} className="px-6 py-3 text-zinc-700 font-mono text-xs">
                            {typeof row[col] === 'number' ? Number(row[col]).toFixed(4) : row[col]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 h-full flex flex-col items-center justify-center text-zinc-400 space-y-4 p-12">
              <div className="w-16 h-16 rounded-full bg-zinc-50 flex items-center justify-center">
                <Table className="w-8 h-8 text-zinc-300" />
              </div>
              <p>Configure your factors and click Generate Design</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
