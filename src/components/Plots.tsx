import React, { useState, useMemo } from 'react';
import Plot from 'react-plotly.js';
import { type ModelResult, predictQuadratic, getIntervals } from '../utils/rsm';
import { HelpCircle, Download } from 'lucide-react';

interface PlotsProps {
  data: any[];
  factors: string[];
  responseVar: string;
  modelResult: ModelResult;
}

export default function Plots({ data, factors, responseVar, modelResult }: PlotsProps) {
  const [xFactor, setXFactor] = useState(factors[0]);
  const [yFactor, setYFactor] = useState(factors[1] || factors[0]);
  const [intervalType, setIntervalType] = useState<'none' | 'ci' | 'pi'>('none');

  const plotData = useMemo(() => {
    const xValues = data.map(d => Number(d[xFactor]));
    const yValues = data.map(d => Number(d[yFactor]));
    
    const xMin = Math.min(...xValues);
    const xMax = Math.max(...xValues);
    const yMin = Math.min(...yValues);
    const yMax = Math.max(...yValues);
    const xRange = xMax - xMin || 1;
    const yRange = yMax - yMin || 1;

    const res = 40;
    const xGrid = Array.from({ length: res }, (_, i) => xMin + (i / (res - 1)) * xRange);
    const yGrid = Array.from({ length: res }, (_, i) => yMin + (i / (res - 1)) * yRange);

    const factorMeans = factors.reduce((acc, f) => {
      acc[f] = data.reduce((sum, row) => sum + Number(row[f]), 0) / data.length;
      return acc;
    }, {} as Record<string, number>);

    const zGrid = yGrid.map(yVal => {
      return xGrid.map(xVal => {
        const row = factors.map(f => {
          if (f === xFactor) return xVal;
          if (f === yFactor) return yVal;
          return factorMeans[f];
        });
        return predictQuadratic(row, modelResult.coefficients);
      });
    });

    let zLower: number[][] | null = null;
    let zUpper: number[][] | null = null;

    if (intervalType !== 'none') {
      zLower = yGrid.map(yVal => {
        return xGrid.map(xVal => {
          const row = factors.map(f => {
            if (f === xFactor) return xVal;
            if (f === yFactor) return yVal;
            return factorMeans[f];
          });
          const intervals = getIntervals(row, modelResult);
          return intervalType === 'ci' ? intervals.ci[0] : intervals.pi[0];
        });
      });

      zUpper = yGrid.map(yVal => {
        return xGrid.map(xVal => {
          const row = factors.map(f => {
            if (f === xFactor) return xVal;
            if (f === yFactor) return yVal;
            return factorMeans[f];
          });
          const intervals = getIntervals(row, modelResult);
          return intervalType === 'ci' ? intervals.ci[1] : intervals.pi[1];
        });
      });
    }

    return { xGrid, yGrid, zGrid, zLower, zUpper };
  }, [data, factors, xFactor, yFactor, modelResult, intervalType]);

  const exportPlotData = (type: 'surface' | 'contour') => {
    let content = `${xFactor},${yFactor},${responseVar}\n`;
    plotData.yGrid.forEach((y, i) => {
      plotData.xGrid.forEach((x, j) => {
        content += `${x},${y},${plotData.zGrid[i][j]}\n`;
      });
    });

    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rsm_${type}_plot.csv`;
    a.click();
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 flex flex-wrap gap-6 items-end">
        <div className="space-y-2 flex-1 min-w-[200px]">
          <label className="text-sm font-semibold uppercase tracking-wider text-zinc-500">X-Axis Factor</label>
          <select 
            value={xFactor} 
            onChange={e => setXFactor(e.target.value)}
            className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            {factors.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="space-y-2 flex-1 min-w-[200px]">
          <label className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Y-Axis Factor</label>
          <select 
            value={yFactor} 
            onChange={e => setYFactor(e.target.value)}
            className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            {factors.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="space-y-2 flex-1 min-w-[200px]">
          <div className="flex items-center space-x-2">
            <label className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Show Intervals</label>
            <div className="group relative">
              <HelpCircle className="w-4 h-4 text-zinc-400 cursor-help" />
              <div className="absolute left-0 w-64 p-3 bg-zinc-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-xl">
                Confidence Interval (CI): Range for the mean response. Prediction Interval (PI): Range for a single future observation.
              </div>
            </div>
          </div>
          <select 
            value={intervalType} 
            onChange={e => setIntervalType(e.target.value as any)}
            className="w-full p-2.5 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="none">None (Mean Only)</option>
            <option value="ci">95% Confidence Interval</option>
            <option value="pi">95% Prediction Interval</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-zinc-800">3D Surface Plot</h3>
            <button 
              onClick={() => exportPlotData('surface')}
              className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
              title="Export Surface Data"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
          <div className="w-full aspect-square">
            <Plot
              data={[
                {
                  z: plotData.zGrid,
                  x: plotData.xGrid,
                  y: plotData.yGrid,
                  type: 'surface',
                  colorscale: 'Viridis',
                  colorbar: { title: { text: responseVar } },
                  name: 'Mean Response'
                } as any,
                ...(plotData.zLower ? [{
                  z: plotData.zLower,
                  x: plotData.xGrid,
                  y: plotData.yGrid,
                  type: 'surface',
                  opacity: 0.3,
                  showscale: false,
                  colorscale: 'Greys',
                  name: 'Lower Bound'
                } as any] : []),
                ...(plotData.zUpper ? [{
                  z: plotData.zUpper,
                  x: plotData.xGrid,
                  y: plotData.yGrid,
                  type: 'surface',
                  opacity: 0.3,
                  showscale: false,
                  colorscale: 'Greys',
                  name: 'Upper Bound'
                } as any] : [])
              ]}
              layout={{
                autosize: true,
                margin: { l: 0, r: 0, b: 0, t: 0 },
                scene: {
                  xaxis: { title: { text: xFactor } },
                  yaxis: { title: { text: yFactor } },
                  zaxis: { title: { text: responseVar } }
                }
              }}
              useResizeHandler={true}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-zinc-800">2D Contour Plot</h3>
            <button 
              onClick={() => exportPlotData('contour')}
              className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
              title="Export Contour Data"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
          <div className="w-full aspect-square">
            <Plot
              data={[
                {
                  z: plotData.zGrid,
                  x: plotData.xGrid,
                  y: plotData.yGrid,
                  type: 'contour',
                  colorscale: 'Viridis',
                  colorbar: { title: { text: responseVar } }
                } as any
              ]}
              layout={{
                autosize: true,
                margin: { l: 50, r: 50, b: 50, t: 20 },
                xaxis: { title: { text: xFactor } },
                yaxis: { title: { text: yFactor } }
              }}
              useResizeHandler={true}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
