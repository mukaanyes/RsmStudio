import React, { useState, useMemo } from 'react';
import Plot from 'react-plotly.js';
import { type ModelResult, predictQuadratic } from '../utils/rsm';
// @ts-ignore
import jStat from 'jstat';
import { Play, Settings2, BarChart2, Activity, Info, Download, Table as TableIcon } from 'lucide-react';

interface SimulationProps {
  factors: string[];
  responses: string[];
  modelResults: Record<string, ModelResult>;
}

type SimMethod = 'monte-carlo' | 'lhs' | 'qmc' | 'grid';

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71];

function halton(index: number, base: number) {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result = result + f * (i % base);
    i = Math.floor(i / base);
    f = f / base;
  }
  return result;
}

export default function Simulation({ factors, responses, modelResults }: SimulationProps) {
  const [numSimulations, setNumSimulations] = useState(1000);
  const [simMethod, setSimMethod] = useState<SimMethod>('monte-carlo');
  const [factorSettings, setFactorSettings] = useState<Record<string, { mean: number; stdDev: number }>>(() => {
    const initial: Record<string, { mean: number; stdDev: number }> = {};
    factors.forEach(f => {
      initial[f] = { mean: 0, stdDev: 0.1 };
    });
    return initial;
  });
  const [selectedResponse, setSelectedResponse] = useState(responses[0] || '');
  const [simulationResults, setSimulationResults] = useState<number[] | null>(null);

  const handleSettingChange = (factor: string, field: 'mean' | 'stdDev', value: number) => {
    setFactorSettings(prev => ({
      ...prev,
      [factor]: { ...prev[factor], [field]: value }
    }));
  };

  const runSimulation = () => {
    if (!selectedResponse || !modelResults[selectedResponse]) return;
    
    const result = modelResults[selectedResponse];
    const simData: number[] = [];
    const se = Math.sqrt(result.msRes);

    if (simMethod === 'monte-carlo') {
      for (let i = 0; i < numSimulations; i++) {
        const row = factors.map(f => {
          const { mean, stdDev } = factorSettings[f];
          return jStat.normal.sample(mean, stdDev);
        });

        const predicted = predictQuadratic(row, result.coefficients);
        const error = jStat.normal.sample(0, se);
        simData.push(predicted + error);
      }
    } else if (simMethod === 'lhs') {
      // Latin Hypercube Sampling
      const intervals = numSimulations;
      const factorSamples: number[][] = factors.map(f => {
        const { mean, stdDev } = factorSettings[f];
        const samples = [];
        for (let i = 0; i < intervals; i++) {
          const u = (i + Math.random()) / intervals;
          samples.push(jStat.normal.inv(u, mean, stdDev));
        }
        // Shuffle samples
        for (let i = samples.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [samples[i], samples[j]] = [samples[j], samples[i]];
        }
        return samples;
      });

      for (let i = 0; i < numSimulations; i++) {
        const row = factorSamples.map(samples => samples[i]);
        const predicted = predictQuadratic(row, result.coefficients);
        const error = jStat.normal.sample(0, se);
        simData.push(predicted + error);
      }
    } else if (simMethod === 'qmc') {
      // Quasi-Monte Carlo (Halton Sequence)
      for (let i = 1; i <= numSimulations; i++) {
        const row = factors.map((f, j) => {
          const { mean, stdDev } = factorSettings[f];
          const u = halton(i, PRIMES[j % PRIMES.length]);
          // Avoid 0 and 1 for normal.inv
          const safeU = Math.max(0.0001, Math.min(0.9999, u));
          return jStat.normal.inv(safeU, mean, stdDev);
        });

        const predicted = predictQuadratic(row, result.coefficients);
        const error = jStat.normal.sample(0, se);
        simData.push(predicted + error);
      }
    } else if (simMethod === 'grid') {
      // Grid Search (Full Factorial)
      const numFactors = factors.length;
      const levels = Math.max(2, Math.floor(Math.pow(numSimulations, 1 / numFactors)));
      const actualSamples = Math.pow(levels, numFactors);
      
      for (let i = 0; i < actualSamples; i++) {
        const row: number[] = [];
        let temp = i;
        for (let j = 0; j < numFactors; j++) {
          const levelIdx = temp % levels;
          temp = Math.floor(temp / levels);
          const u = (levelIdx + 0.5) / levels; 
          const { mean, stdDev } = factorSettings[factors[j]];
          row.push(jStat.normal.inv(u, mean, stdDev));
        }
        
        const predicted = predictQuadratic(row, result.coefficients);
        // For deterministic grid, we might still want to add random error or keep it strictly deterministic.
        // Usually, simulation includes error to see distribution. We'll add error to match other methods.
        const error = jStat.normal.sample(0, se);
        simData.push(predicted + error);
      }
    }

    setSimulationResults(simData);
  };

  const stats = useMemo(() => {
    if (!simulationResults) return null;
    const sorted = [...simulationResults].sort((a, b) => a - b);
    const mean = jStat.mean(simulationResults);
    const std = jStat.stdev(simulationResults, true);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const p5 = sorted[Math.floor(sorted.length * 0.05)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];

    // CDF data
    const cdfX = sorted;
    const cdfY = sorted.map((_, i) => (i + 1) / sorted.length);

    return { mean, std, min, max, p5, p95, cdfX, cdfY };
  }, [simulationResults]);

  const sensitivityData = useMemo(() => {
    if (!selectedResponse || !modelResults[selectedResponse]) return null;
    const result = modelResults[selectedResponse];
    
    // Calculate impact of +/- 1 std dev for each factor
    return factors.map((f, idx) => {
      const baseRow = factors.map(fact => factorSettings[fact].mean);
      const { stdDev } = factorSettings[f];
      
      const rowPlus = [...baseRow];
      rowPlus[idx] += stdDev;
      const predPlus = predictQuadratic(rowPlus, result.coefficients);
      
      const rowMinus = [...baseRow];
      rowMinus[idx] -= stdDev;
      const predMinus = predictQuadratic(rowMinus, result.coefficients);
      
      return {
        factor: f,
        impact: Math.abs(predPlus - predMinus),
        direction: predPlus > predMinus ? 1 : -1
      };
    }).sort((a, b) => b.impact - a.impact);
  }, [selectedResponse, modelResults, factors, factorSettings]);

  const exportSimulationData = () => {
    if (!simulationResults) return;
    const csvContent = `Sample,${selectedResponse}\n` + 
      simulationResults.map((val, i) => `${i + 1},${val}`).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `simulation_results_${selectedResponse}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Settings Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex items-center space-x-2 mb-4">
              <Settings2 className="w-5 h-5 text-zinc-500" />
              <h3 className="text-lg font-semibold text-zinc-800">Simulation Settings</h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Target Response</label>
                <select 
                  value={selectedResponse} 
                  onChange={e => setSelectedResponse(e.target.value)}
                  className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {responses.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Simulation Method</label>
                <select 
                  value={simMethod} 
                  onChange={e => setSimMethod(e.target.value as SimMethod)}
                  className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="monte-carlo">Monte Carlo (Random)</option>
                  <option value="lhs">Latin Hypercube Sampling (Stratified)</option>
                  <option value="qmc">Quasi-Monte Carlo (Halton Sequence)</option>
                  <option value="grid">Grid Search (Full Factorial)</option>
                </select>
                {simMethod === 'grid' && (
                  <p className="text-xs text-zinc-500 mt-1">
                    Note: Grid Search generates a full factorial design. The actual number of samples may be lower than requested to maintain a balanced grid across all factors.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Number of Samples</label>
                <select 
                  value={numSimulations} 
                  onChange={e => setNumSimulations(Number(e.target.value))}
                  className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value={500}>500</option>
                  <option value={1000}>1,000</option>
                  <option value={5000}>5,000</option>
                  <option value={10000}>10,000</option>
                </select>
              </div>

              <div className="pt-4 border-t border-zinc-100">
                <h4 className="text-sm font-medium text-zinc-700 mb-3">Factor Distributions (Normal)</h4>
                <div className="space-y-3">
                  {factors.map(f => (
                    <div key={f} className="bg-zinc-50 p-3 rounded-lg border border-zinc-200">
                      <div className="text-sm font-medium text-zinc-800 mb-2">{f}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs text-zinc-500 mb-1">Mean</label>
                          <input 
                            type="number" 
                            step="0.1"
                            value={factorSettings[f].mean}
                            onChange={e => handleSettingChange(f, 'mean', Number(e.target.value))}
                            className="w-full p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-zinc-500 mb-1">Std Dev</label>
                          <input 
                            type="number" 
                            step="0.01"
                            min="0"
                            value={factorSettings[f].stdDev}
                            onChange={e => handleSettingChange(f, 'stdDev', Number(e.target.value))}
                            className="w-full p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button 
                onClick={runSimulation}
                className="w-full mt-6 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm flex items-center justify-center space-x-2"
              >
                <Play className="w-4 h-4" />
                <span>Run Simulation</span>
              </button>
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-2 space-y-6">
          {simulationResults && stats ? (
            <>
              <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-zinc-200">
                <div className="flex space-x-8">
                  <div>
                    <div className="text-xs text-zinc-500 uppercase tracking-wider font-semibold mb-1">Mean</div>
                    <div className="text-xl font-bold text-zinc-800">{stats.mean.toFixed(4)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500 uppercase tracking-wider font-semibold mb-1">Std Dev</div>
                    <div className="text-xl font-bold text-zinc-800">{stats.std.toFixed(4)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500 uppercase tracking-wider font-semibold mb-1">90% CI</div>
                    <div className="text-xl font-bold text-zinc-800">[{stats.p5.toFixed(2)}, {stats.p95.toFixed(2)}]</div>
                  </div>
                </div>
                <button 
                  onClick={exportSimulationData}
                  className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
                  title="Export Simulation Data"
                >
                  <Download className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
                  <h3 className="text-lg font-semibold text-zinc-800 mb-4">Probability Density (PDF)</h3>
                  <div className="w-full aspect-square">
                    <Plot
                      data={[
                        {
                          type: 'histogram',
                          x: simulationResults,
                          histnorm: 'probability density',
                          marker: { color: '#4f46e5', opacity: 0.6 },
                          name: 'Simulated'
                        } as any
                      ]}
                      layout={{
                        autosize: true,
                        margin: { l: 50, r: 20, b: 50, t: 20 },
                        xaxis: { title: { text: selectedResponse } },
                        yaxis: { title: { text: 'Density' } },
                        showlegend: false
                      }}
                      useResizeHandler={true}
                      style={{ width: '100%', height: '100%' }}
                    />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
                  <h3 className="text-lg font-semibold text-zinc-800 mb-4">Cumulative Probability (CDF)</h3>
                  <div className="w-full aspect-square">
                    <Plot
                      data={[
                        {
                          x: stats.cdfX,
                          y: stats.cdfY,
                          type: 'scatter',
                          mode: 'lines',
                          line: { color: '#4f46e5', width: 2 },
                          name: 'CDF'
                        } as any
                      ]}
                      layout={{
                        autosize: true,
                        margin: { l: 50, r: 20, b: 50, t: 20 },
                        xaxis: { title: { text: selectedResponse } },
                        yaxis: { title: { text: 'Probability' }, range: [0, 1] },
                        showlegend: false
                      }}
                      useResizeHandler={true}
                      style={{ width: '100%', height: '100%' }}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-2">
                    <BarChart2 className="w-5 h-5 text-indigo-500" />
                    <h3 className="text-lg font-semibold text-zinc-800">Sensitivity Analysis (Tornado)</h3>
                  </div>
                  <div className="flex items-center space-x-2 text-xs text-zinc-400">
                    <Info className="w-4 h-4" />
                    <span>Impact of ±1 Std Dev change in factor</span>
                  </div>
                </div>
                <div className="w-full aspect-[2/1]">
                  {sensitivityData && (
                    <Plot
                      data={[
                        {
                          type: 'bar',
                          y: sensitivityData.map(d => d.factor),
                          x: sensitivityData.map(d => d.impact),
                          orientation: 'h',
                          marker: {
                            color: sensitivityData.map(d => d.direction > 0 ? '#10b981' : '#ef4444'),
                            opacity: 0.8
                          }
                        } as any
                      ]}
                      layout={{
                        autosize: true,
                        margin: { l: 120, r: 20, b: 50, t: 20 },
                        xaxis: { title: { text: 'Impact on Response Mean' } },
                        yaxis: { autorange: 'reversed' },
                        showlegend: false
                      }}
                      useResizeHandler={true}
                      style={{ width: '100%', height: '100%' }}
                    />
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
                <div className="flex items-center space-x-2 mb-4">
                  <TableIcon className="w-5 h-5 text-indigo-500" />
                  <h3 className="text-lg font-semibold text-zinc-800">Simulation Statistics</h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                    <div className="text-xs text-zinc-500 uppercase mb-1">Minimum</div>
                    <div className="text-sm font-semibold text-zinc-800">{stats.min.toFixed(4)}</div>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                    <div className="text-xs text-zinc-500 uppercase mb-1">Maximum</div>
                    <div className="text-sm font-semibold text-zinc-800">{stats.max.toFixed(4)}</div>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                    <div className="text-xs text-zinc-500 uppercase mb-1">5th Percentile</div>
                    <div className="text-sm font-semibold text-zinc-800">{stats.p5.toFixed(4)}</div>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                    <div className="text-xs text-zinc-500 uppercase mb-1">95th Percentile</div>
                    <div className="text-sm font-semibold text-zinc-800">{stats.p95.toFixed(4)}</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-zinc-200 h-full flex flex-col items-center justify-center text-zinc-400 space-y-4 p-12 min-h-[400px]">
              <div className="w-16 h-16 rounded-full bg-zinc-50 flex items-center justify-center">
                <Activity className="w-8 h-8 text-zinc-300" />
              </div>
              <p>Configure settings and run simulation to view results</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
