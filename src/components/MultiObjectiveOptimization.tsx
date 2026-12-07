import React, { useState, useMemo } from 'react';
import { Target, Play, Info, Download, ArrowUpDown, Plus, Trash2, AlertCircle, Settings2 } from 'lucide-react';
import { type ModelResult, type OptimizationGoal, optimizeMultiObjective, type Constraint } from '../utils/rsm';

interface MultiObjectiveOptimizationProps {
  data: any[];
  factors: string[];
  responses: string[];
  modelResults: Record<string, ModelResult>;
}

interface LocalConstraint {
  id: string;
  factorCoefficients: Record<string, number>;
  operator: '<=' | '>=' | '=';
  value: number;
}

export default function MultiObjectiveOptimization({ data, factors, responses, modelResults }: MultiObjectiveOptimizationProps) {
  const [goals, setGoals] = useState<Record<string, OptimizationGoal>>({});
  const [autoBounds, setAutoBounds] = useState<Record<string, boolean>>({});
  const [constraints, setConstraints] = useState<LocalConstraint[]>([]);

  // Update goals when responses change
  React.useEffect(() => {
    setGoals(prev => {
      const newGoals = { ...prev };
      responses.forEach(r => {
        if (!newGoals[r]) {
          const values = data.map(d => Number(d[r])).filter(v => !isNaN(v));
          newGoals[r] = {
            responseName: r,
            type: 'maximize',
            low: Math.min(...values),
            high: Math.max(...values),
            weight: 1
          };
          setAutoBounds(prevAuto => ({ ...prevAuto, [r]: true }));
        }
      });
      return newGoals;
    });
  }, [responses, data]);

  const [optResult, setOptResult] = useState<{
    point: number[];
    desirability: number;
    responses: number[];
  } | null>(null);

  const updateGoal = (response: string, field: keyof OptimizationGoal, value: any) => {
    setGoals(prev => {
      const newGoal = { ...prev[response], [field]: value };
      
      // If type is target, sync high with low
      if (newGoal.type === 'target') {
        if (field === 'low') newGoal.high = value;
        if (field === 'high') newGoal.low = value;
        newGoal.target = newGoal.low;
      }

      return {
        ...prev,
        [response]: newGoal
      };
    });
    
    if (field === 'low' || field === 'high') {
      setAutoBounds(prev => ({ ...prev, [response]: false }));
    }
  };

  const toggleAuto = (response: string) => {
    const isAuto = !autoBounds[response];
    setAutoBounds(prev => ({ ...prev, [response]: isAuto }));
    if (isAuto) {
      const values = data.map(d => Number(d[response])).filter(v => !isNaN(v));
      setGoals(prev => ({
        ...prev,
        [response]: {
          ...prev[response],
          low: Math.min(...values),
          high: Math.max(...values)
        }
      }));
    }
  };

  const addConstraint = () => {
    const newConstraint: LocalConstraint = {
      id: Math.random().toString(36).substr(2, 9),
      factorCoefficients: factors.reduce((acc, f) => ({ ...acc, [f]: 0 }), {}),
      operator: '<=',
      value: 0
    };
    setConstraints([...constraints, newConstraint]);
  };

  const removeConstraint = (id: string) => {
    setConstraints(constraints.filter(c => c.id !== id));
  };

  const updateConstraint = (id: string, field: keyof LocalConstraint, value: any) => {
    setConstraints(constraints.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const updateConstraintCoef = (id: string, factor: string, value: number) => {
    setConstraints(constraints.map(c => {
      if (c.id === id) {
        return {
          ...c,
          factorCoefficients: { ...c.factorCoefficients, [factor]: value }
        };
      }
      return c;
    }));
  };

  const handleOptimize = () => {
    const modelsToOptimize = responses.map(r => ({
      coefficients: modelResults[r].coefficients,
      goal: goals[r]
    }));

    const bounds = factors.map(f => {
      const values = data.map(d => Number(d[f])).filter(v => !isNaN(v));
      return { min: Math.min(...values), max: Math.max(...values) };
    });

    const formattedConstraints: Constraint[] = constraints.map(c => ({
      coefficients: factors.map(f => c.factorCoefficients[f] || 0),
      operator: c.operator,
      value: c.value
    }));

    const result = optimizeMultiObjective(modelsToOptimize, factors.length, bounds, formattedConstraints);
    setOptResult(result);
  };

  const exportResults = () => {
    if (!optResult) return;
    let content = 'Parameter,Optimal Value\n';
    factors.forEach((f, i) => {
      content += `${f},${optResult.point[i].toFixed(6)}\n`;
    });
    content += '\nResponse,Predicted Value\n';
    responses.forEach((r, i) => {
      content += `${r},${optResult.responses[i].toFixed(6)}\n`;
    });
    content += `\nOverall Desirability,${optResult.desirability.toFixed(6)}\n`;

    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'optimization_results.csv';
    a.click();
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Goals Configuration */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
            <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-indigo-500" />
                <h2 className="text-lg font-semibold text-zinc-800">Optimization Goals</h2>
              </div>
              <button 
                onClick={handleOptimize}
                className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow-sm"
              >
                <Play className="w-4 h-4" />
                <span>Run Optimization</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200">
                  <tr>
                    <th className="px-6 py-3 font-medium">Response</th>
                    <th className="px-6 py-3 font-medium">Goal</th>
                    <th className="px-6 py-3 font-medium">Lower Bound / Target</th>
                    <th className="px-6 py-3 font-medium">Upper Bound</th>
                    <th className="px-6 py-3 font-medium">Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {responses.map(r => (
                    <tr key={r} className="hover:bg-zinc-50/50">
                      <td className="px-6 py-4 font-medium text-zinc-700">{r}</td>
                      <td className="px-6 py-4">
                        <select 
                          value={goals[r]?.type}
                          onChange={e => updateGoal(r, 'type', e.target.value)}
                          className="p-1.5 bg-white border border-zinc-300 rounded text-xs outline-none focus:border-indigo-500"
                        >
                          <option value="maximize">Maximize</option>
                          <option value="minimize">Minimize</option>
                          <option value="target">Target</option>
                          <option value="in-range">In-Range</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col space-y-1">
                          <input 
                            type="number" 
                            disabled={autoBounds[r]}
                            value={goals[r]?.low}
                            onChange={e => updateGoal(r, 'low', Number(e.target.value))}
                            className={`w-24 p-1.5 border rounded text-xs outline-none focus:border-indigo-500 ${autoBounds[r] ? 'bg-zinc-100 text-zinc-400 border-zinc-200' : 'bg-white border-zinc-300'}`}
                          />
                          <button 
                            onClick={() => toggleAuto(r)}
                            className={`text-[10px] font-bold uppercase text-left ${autoBounds[r] ? 'text-indigo-600' : 'text-zinc-400 hover:text-zinc-600'}`}
                          >
                            {autoBounds[r] ? 'Auto Active' : 'Set Auto'}
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <input 
                          type="number" 
                          disabled={autoBounds[r] || goals[r]?.type === 'target'}
                          value={goals[r]?.high}
                          onChange={e => updateGoal(r, 'high', Number(e.target.value))}
                          className={`w-24 p-1.5 border rounded text-xs outline-none focus:border-indigo-500 ${autoBounds[r] || goals[r]?.type === 'target' ? 'bg-zinc-100 text-zinc-400 border-zinc-200' : 'bg-white border-zinc-300'}`}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <input 
                          type="number" 
                          min="0.1" max="10" step="0.1"
                          value={goals[r]?.weight}
                          onChange={e => updateGoal(r, 'weight', Number(e.target.value))}
                          className="w-16 p-1.5 bg-white border border-zinc-300 rounded text-xs outline-none focus:border-indigo-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Input Constraints Section */}
          <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
            <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <Settings2 className="w-5 h-5 text-indigo-500" />
                <h2 className="text-lg font-semibold text-zinc-800">Input Parameter Constraints</h2>
              </div>
              <button 
                onClick={addConstraint}
                className="flex items-center space-x-2 px-3 py-1.5 bg-zinc-100 text-zinc-700 rounded-lg hover:bg-zinc-200 transition-colors text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>Add Constraint</span>
              </button>
            </div>
            <div className="p-6">
              {constraints.length === 0 ? (
                <div className="text-center py-8 text-zinc-400 border-2 border-dashed border-zinc-100 rounded-xl">
                  <p className="text-sm">No input constraints defined. Add one to restrict the search space.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {constraints.map((c, idx) => (
                    <div key={c.id} className="flex flex-wrap items-center gap-3 p-4 bg-zinc-50 rounded-xl border border-zinc-200 relative group">
                      <button 
                        onClick={() => removeConstraint(c.id)}
                        className="absolute -top-2 -right-2 p-1 bg-white border border-zinc-200 rounded-full text-zinc-400 hover:text-red-500 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      
                      <div className="flex flex-wrap items-center gap-2">
                        {factors.map((f, fIdx) => (
                          <React.Fragment key={f}>
                            <div className="flex items-center space-x-1">
                              <input 
                                type="number" 
                                step="0.1"
                                value={c.factorCoefficients[f]}
                                onChange={e => updateConstraintCoef(c.id, f, Number(e.target.value))}
                                className="w-14 p-1 bg-white border border-zinc-300 rounded text-xs outline-none focus:border-indigo-500"
                              />
                              <span className="text-xs font-medium text-zinc-500">× {f}</span>
                            </div>
                            {fIdx < factors.length - 1 && <span className="text-zinc-400">+</span>}
                          </React.Fragment>
                        ))}
                      </div>

                      <select 
                        value={c.operator}
                        onChange={e => updateConstraint(c.id, 'operator', e.target.value)}
                        className="p-1 bg-white border border-zinc-300 rounded text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="<=">≤</option>
                        <option value=">=">≥</option>
                        <option value="=">=</option>
                      </select>

                      <input 
                        type="number" 
                        value={c.value}
                        onChange={e => updateConstraint(c.id, 'value', Number(e.target.value))}
                        className="w-20 p-1 bg-white border border-zinc-300 rounded text-xs outline-none focus:border-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-start space-x-3">
            <Info className="w-5 h-5 text-indigo-500 mt-0.5" />
            <div className="text-sm text-indigo-700">
              <p className="font-semibold mb-1">About Multi-Objective Optimization</p>
              <p>This tool uses the <strong>Desirability Function</strong> approach. It combines individual desirability scores for each response into a single composite desirability (geometric mean). The optimizer then searches for the factor settings that maximize this overall score while respecting input constraints.</p>
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-1">
          {optResult ? (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden flex flex-col h-full">
              <div className="p-6 border-b border-zinc-200 flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-800">Optimal Solution</h2>
                  <div className="mt-2 flex items-center space-x-2">
                    <div className="text-3xl font-light text-indigo-600">
                      {(optResult.desirability * 100).toFixed(1)}%
                    </div>
                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Overall Desirability</div>
                  </div>
                </div>
                <button 
                  onClick={exportResults}
                  className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
                  title="Export Results"
                >
                  <Download className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                {optResult.desirability === 0 && (
                  <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 text-red-500 mt-0.5" />
                    <p className="text-xs text-red-700">No feasible solution found that satisfies all constraints and goals. Try relaxing some constraints.</p>
                  </div>
                )}
                
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Factor Settings</h3>
                  <div className="space-y-2">
                    {factors.map((f, i) => (
                      <div key={f} className="flex justify-between items-center p-2 bg-zinc-50 rounded-lg border border-zinc-100">
                        <span className="text-sm text-zinc-600 font-medium">{f}</span>
                        <span className="text-sm font-mono text-zinc-900 font-bold">{optResult.point[i].toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Predicted Responses</h3>
                  <div className="space-y-2">
                    {responses.map((r, i) => (
                      <div key={r} className="flex justify-between items-center p-2 bg-indigo-50/50 rounded-lg border border-indigo-100">
                        <span className="text-sm text-indigo-700 font-medium">{r}</span>
                        <span className="text-sm font-mono text-indigo-900 font-bold">{optResult.responses[i].toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 h-full flex flex-col items-center justify-center text-zinc-400 space-y-4 p-12 text-center">
              <Target className="w-12 h-12 opacity-20" />
              <p>Configure your goals and click "Run Optimization" to find the best compromise solution.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
