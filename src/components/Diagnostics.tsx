import React, { useMemo, useState } from 'react';
import Plot from 'react-plotly.js';
import { type ModelResult, getIntervals } from '../utils/rsm';
// @ts-ignore
import jStat from 'jstat';
import { Download, LayoutGrid, Activity, BarChart3, Target, Eye, EyeOff } from 'lucide-react';

interface DiagnosticsProps {
  result: ModelResult;
  factors: string[];
  data: any[];
}

export default function Diagnostics({ result, factors, data }: DiagnosticsProps) {
  const [activeGroup, setActiveGroup] = useState<'all' | 'residuals' | 'influence' | 'fit'>('all');
  const [showCI, setShowCI] = useState(false);
  const [showPI, setShowPI] = useState(false);
  const [showBands, setShowBands] = useState(true);

  const paretoData = useMemo(() => {
    const effects = result.termNames.slice(1).map((name, i) => ({
      name,
      tValue: Math.abs(result.tValues[i + 1]),
      pValue: result.pValues[i + 1]
    }));
    effects.sort((a, b) => b.tValue - a.tValue);
    return {
      x: effects.map(e => e.tValue),
      y: effects.map(e => e.name),
      colors: effects.map(e => e.pValue < 0.05 ? '#4f46e5' : '#a1a1aa')
    };
  }, [result]);

  const qqData = useMemo(() => {
    const residuals = [...result.residuals].sort((a, b) => a - b);
    const n = residuals.length;
    const theoretical = residuals.map((_, i) => {
      const p = (i + 0.5) / n;
      return jStat.normal.inv(p, 0, 1);
    });
    const mean = jStat.mean(residuals);
    const stdev = jStat.stdev(residuals, true);
    const stdResiduals = residuals.map(r => (r - mean) / (stdev || 1));
    return { x: theoretical, y: stdResiduals };
  }, [result]);

  const tCritical = useMemo(() => {
    const df = result.anova.residual.df;
    if (df <= 0) return 0;
    return Math.abs(jStat.studentt.inv(0.025, df));
  }, [result.anova.residual.df]);

  const actualVsPredicted = useMemo(() => {
    const actual = result.predictions.map((p, i) => p + result.residuals[i]);
    
    // Calculate intervals if needed
    const intervals = data.map(row => {
      const factorValues = factors.map(f => Number(row[f]));
      return getIntervals(factorValues, result);
    });

    return { 
      x: actual, 
      y: result.predictions,
      ciLow: intervals.map(i => i.ci[0]),
      ciHigh: intervals.map(i => i.ci[1]),
      piLow: intervals.map(i => i.pi[0]),
      piHigh: intervals.map(i => i.pi[1])
    };
  }, [result, data, factors]);

  const resVsPred = useMemo(() => ({ x: result.predictions, y: result.residuals }), [result]);
  const histData = useMemo(() => ({ x: result.residuals }), [result]);
  const runOrderData = useMemo(() => ({
    x: Array.from({ length: result.residuals.length }, (_, i) => i + 1),
    y: result.residuals
  }), [result]);
  const cooksData = useMemo(() => ({
    x: Array.from({ length: result.cooksDistances.length }, (_, i) => i + 1),
    y: result.cooksDistances
  }), [result]);
  const leverageData = useMemo(() => ({
    x: result.leverages,
    y: result.studentizedResiduals
  }), [result]);
  const studResVsPredData = useMemo(() => ({
    x: result.predictions,
    y: result.studentizedResiduals
  }), [result]);

  const exportChartData = (name: string, data: any) => {
    let content = '';
    if (Array.isArray(data.x)) {
      content = 'X,Y\n';
      data.x.forEach((x: any, i: number) => {
        content += `${x},${data.y ? data.y[i] : ''}\n`;
      });
    } else {
      content = JSON.stringify(data, null, 2);
    }
    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.toLowerCase().replace(/\s+/g, '_')}_data.csv`;
    a.click();
  };

  const ChartCard = ({ title, subtitle, children, dataToExport, controls }: { title: string, subtitle: string, children: React.ReactNode, dataToExport?: any, controls?: React.ReactNode }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden flex flex-col">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-zinc-800 mb-1">{title}</h3>
            {controls}
          </div>
          <p className="text-sm text-zinc-500">{subtitle}</p>
        </div>
        {dataToExport && (
          <button 
            onClick={() => exportChartData(title, dataToExport)}
            className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors ml-4"
            title="Export Data"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="w-full aspect-square flex-1">
        {children}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Grouping Controls */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-xl shadow-sm border border-zinc-200">
        <button 
          onClick={() => setActiveGroup('all')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeGroup === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-100'}`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>All Charts</span>
        </button>
        <button 
          onClick={() => setActiveGroup('fit')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeGroup === 'fit' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-100'}`}
        >
          <Target className="w-4 h-4" />
          <span>Model Fit</span>
        </button>
        <button 
          onClick={() => setActiveGroup('residuals')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeGroup === 'residuals' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-100'}`}
        >
          <Activity className="w-4 h-4" />
          <span>Residual Analysis</span>
        </button>
        <button 
          onClick={() => setActiveGroup('influence')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeGroup === 'influence' ? 'bg-indigo-600 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-100'}`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Influence & Leverage</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        
        {(activeGroup === 'all' || activeGroup === 'fit') && (
          <>
            <ChartCard 
              title="Pareto Chart of Standardized Effects" 
              subtitle={`Absolute t-values. Reference line at α = 0.05 (t = ${tCritical.toFixed(2)})`}
              dataToExport={paretoData}
            >
              <Plot
                data={[{
                  type: 'bar', x: paretoData.x, y: paretoData.y, orientation: 'h',
                  marker: { color: paretoData.colors }
                } as any]}
                layout={{
                  autosize: true, margin: { l: 150, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Standardized Effect (Absolute t-value)' } },
                  yaxis: { autorange: 'reversed', tickfont: { size: 10 } },
                  shapes: [{
                    type: 'line', x0: tCritical, x1: tCritical, y0: -0.5, y1: paretoData.y.length - 0.5,
                    line: { color: '#ef4444', width: 2, dash: 'dash' }
                  }]
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Predicted vs. Actual" 
              subtitle="How well the model matches the observed data."
              dataToExport={actualVsPredicted}
              controls={
                <div className="flex items-center space-x-4">
                  <label className="flex items-center space-x-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      checked={showCI} 
                      onChange={e => setShowCI(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                    />
                    <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-600 transition-colors">95% CI</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer group">
                    <input 
                      type="checkbox" 
                      checked={showPI} 
                      onChange={e => setShowPI(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                    />
                    <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-600 transition-colors">95% PI</span>
                  </label>
                </div>
              }
            >
              <Plot
                data={[
                  { 
                    type: 'scatter', 
                    mode: 'markers', 
                    x: actualVsPredicted.x, 
                    y: actualVsPredicted.y, 
                    marker: { color: '#4f46e5', size: 8, opacity: 0.7 }, 
                    name: 'Data',
                    error_y: showCI ? {
                      type: 'data',
                      symmetric: false,
                      array: actualVsPredicted.y.map((y, i) => actualVsPredicted.ciHigh[i] - y),
                      arrayminus: actualVsPredicted.y.map((y, i) => y - actualVsPredicted.ciLow[i]),
                      color: 'rgba(79, 70, 229, 0.3)',
                      thickness: 1,
                      width: 0
                    } : undefined
                  } as any,
                  showPI ? {
                    type: 'scatter',
                    mode: 'markers',
                    x: actualVsPredicted.x,
                    y: actualVsPredicted.y,
                    marker: { opacity: 0 },
                    error_y: {
                      type: 'data',
                      symmetric: false,
                      array: actualVsPredicted.y.map((y, i) => actualVsPredicted.piHigh[i] - y),
                      arrayminus: actualVsPredicted.y.map((y, i) => y - actualVsPredicted.piLow[i]),
                      color: 'rgba(239, 68, 68, 0.2)',
                      thickness: 1,
                      width: 0
                    },
                    name: '95% PI',
                    hoverinfo: 'none'
                  } as any : null,
                  { type: 'scatter', mode: 'lines', x: [Math.min(...actualVsPredicted.x), Math.max(...actualVsPredicted.x)], y: [Math.min(...actualVsPredicted.x), Math.max(...actualVsPredicted.x)], line: { color: '#ef4444', dash: 'dash' }, name: 'Reference' } as any
                ].filter(Boolean)}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Actual Values' } },
                  yaxis: { title: { text: 'Predicted Values' } },
                  showlegend: false
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>
          </>
        )}

        {(activeGroup === 'all' || activeGroup === 'residuals') && (
          <>
            <ChartCard 
              title="Normal Q-Q Plot" 
              subtitle="Standardized residuals vs. theoretical normal quantiles."
              dataToExport={qqData}
            >
              <Plot
                data={[
                  { type: 'scatter', mode: 'markers', x: qqData.x, y: qqData.y, marker: { color: '#4f46e5', size: 8, opacity: 0.7 }, name: 'Residuals' } as any,
                  { type: 'scatter', mode: 'lines', x: [Math.min(...qqData.x), Math.max(...qqData.x)], y: [Math.min(...qqData.x), Math.max(...qqData.x)], line: { color: '#ef4444', dash: 'dash' }, name: 'Reference' } as any
                ]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Theoretical Quantiles' } },
                  yaxis: { title: { text: 'Standardized Residuals' } },
                  showlegend: false
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Residuals vs. Predicted" 
              subtitle="Check for non-constant variance or patterns."
              dataToExport={resVsPred}
              controls={
                <label className="flex items-center space-x-2 cursor-pointer group">
                  <input 
                    type="checkbox" 
                    checked={showBands} 
                    onChange={e => setShowBands(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                  />
                  <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-600 transition-colors">Bands</span>
                </label>
              }
            >
              <Plot
                data={[{ type: 'scatter', mode: 'markers', x: resVsPred.x, y: resVsPred.y, marker: { color: '#4f46e5', size: 8, opacity: 0.7 }, name: 'Residuals' } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Predicted Values' } },
                  yaxis: { title: { text: 'Residuals' } },
                  shapes: [
                    { type: 'line', x0: Math.min(...resVsPred.x), x1: Math.max(...resVsPred.x), y0: 0, y1: 0, line: { color: '#ef4444', dash: 'dash' } },
                    ...(showBands ? [
                      { type: 'line', x0: Math.min(...resVsPred.x), x1: Math.max(...resVsPred.x), y0: 2 * Math.sqrt(result.msRes), y1: 2 * Math.sqrt(result.msRes), line: { color: 'rgba(239, 68, 68, 0.2)', dash: 'dot' } },
                      { type: 'line', x0: Math.min(...resVsPred.x), x1: Math.max(...resVsPred.x), y0: -2 * Math.sqrt(result.msRes), y1: -2 * Math.sqrt(result.msRes), line: { color: 'rgba(239, 68, 68, 0.2)', dash: 'dot' } }
                    ] : [])
                  ] as any
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Histogram of Residuals" 
              subtitle="Check for normal distribution of errors."
              dataToExport={histData}
            >
              <Plot
                data={[{ type: 'histogram', x: histData.x, marker: { color: '#4f46e5', opacity: 0.7 } } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Residuals' } },
                  yaxis: { title: { text: 'Frequency' } }
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Residuals vs. Run Order" 
              subtitle="Check for independence of errors over time."
              dataToExport={runOrderData}
              controls={
                <label className="flex items-center space-x-2 cursor-pointer group">
                  <input 
                    type="checkbox" 
                    checked={showBands} 
                    onChange={e => setShowBands(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                  />
                  <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-600 transition-colors">Bands</span>
                </label>
              }
            >
              <Plot
                data={[{ type: 'scatter', mode: 'lines+markers', x: runOrderData.x, y: runOrderData.y, marker: { color: '#4f46e5', size: 8 }, line: { color: '#a5b4fc', width: 2 }, name: 'Residuals' } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Run Order' } },
                  yaxis: { title: { text: 'Residuals' } },
                  shapes: [
                    { type: 'line', x0: Math.min(...runOrderData.x), x1: Math.max(...runOrderData.x), y0: 0, y1: 0, line: { color: '#ef4444', dash: 'dash' } },
                    ...(showBands ? [
                      { type: 'line', x0: Math.min(...runOrderData.x), x1: Math.max(...runOrderData.x), y0: 2 * Math.sqrt(result.msRes), y1: 2 * Math.sqrt(result.msRes), line: { color: 'rgba(239, 68, 68, 0.2)', dash: 'dot' } },
                      { type: 'line', x0: Math.min(...runOrderData.x), x1: Math.max(...runOrderData.x), y0: -2 * Math.sqrt(result.msRes), y1: -2 * Math.sqrt(result.msRes), line: { color: 'rgba(239, 68, 68, 0.2)', dash: 'dot' } }
                    ] : [])
                  ] as any
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>
          </>
        )}

        {(activeGroup === 'all' || activeGroup === 'influence') && (
          <>
            <ChartCard 
              title="Cook's Distance" 
              subtitle="Identify influential data points."
              dataToExport={cooksData}
            >
              <Plot
                data={[{ type: 'bar', x: cooksData.x, y: cooksData.y, marker: { color: '#4f46e5', opacity: 0.7 } } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Run Order' } },
                  yaxis: { title: { text: "Cook's Distance" } }
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Leverage vs. Stud. Residuals" 
              subtitle="Identify outliers and high leverage points."
              dataToExport={leverageData}
            >
              <Plot
                data={[{ type: 'scatter', mode: 'markers', x: leverageData.x, y: leverageData.y, marker: { color: '#4f46e5', size: 8, opacity: 0.7 } } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Leverage' } },
                  yaxis: { title: { text: 'Studentized Residuals' } },
                  shapes: [{ type: 'line', x0: Math.min(...leverageData.x), x1: Math.max(...leverageData.x), y0: 0, y1: 0, line: { color: '#ef4444', dash: 'dash' } }]
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>

            <ChartCard 
              title="Stud. Residuals vs. Predicted" 
              subtitle="Check for non-constant variance."
              dataToExport={studResVsPredData}
              controls={
                <label className="flex items-center space-x-2 cursor-pointer group">
                  <input 
                    type="checkbox" 
                    checked={showBands} 
                    onChange={e => setShowBands(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                  />
                  <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-600 transition-colors">Bands</span>
                </label>
              }
            >
              <Plot
                data={[{ type: 'scatter', mode: 'markers', x: studResVsPredData.x, y: studResVsPredData.y, marker: { color: '#4f46e5', size: 8, opacity: 0.7 } } as any]}
                layout={{
                  autosize: true, margin: { l: 50, r: 20, b: 50, t: 20 },
                  xaxis: { title: { text: 'Predicted Values' } },
                  yaxis: { title: { text: 'Studentized Residuals' } },
                  shapes: [
                    { type: 'line', x0: Math.min(...studResVsPredData.x), x1: Math.max(...studResVsPredData.x), y0: 0, y1: 0, line: { color: '#ef4444', dash: 'dash' } },
                    ...(showBands ? [
                      { type: 'line', x0: Math.min(...studResVsPredData.x), x1: Math.max(...studResVsPredData.x), y0: 3, y1: 3, line: { color: 'rgba(239, 68, 68, 0.4)', dash: 'dot' } },
                      { type: 'line', x0: Math.min(...studResVsPredData.x), x1: Math.max(...studResVsPredData.x), y0: -3, y1: -3, line: { color: 'rgba(239, 68, 68, 0.4)', dash: 'dot' } }
                    ] : [])
                  ] as any
                }}
                useResizeHandler={true} style={{ width: '100%', height: '100%' }}
              />
            </ChartCard>
          </>
        )}

      </div>
    </div>
  );
}
