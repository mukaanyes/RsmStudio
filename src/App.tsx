import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Upload, Table, BarChart2, Layers, Activity, Settings2, Target, Play, CheckCircle2 } from 'lucide-react';
import { fitQuadraticModel, type ModelResult } from './utils/rsm';
import DataPreview from './components/DataPreview';
import ModelSummary from './components/ModelSummary';
import Plots from './components/Plots';
import Diagnostics from './components/Diagnostics';
import DesignOfExperiments from './components/DesignOfExperiments';
import MultiObjectiveOptimization from './components/MultiObjectiveOptimization';
import CorrelationHeatmap from './components/CorrelationHeatmap';
import Simulation from './components/Simulation';
import MCDM from './components/MCDM';

export default function App() {
  const [data, setData] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [factors, setFactors] = useState<string[]>([]);
  const [responses, setResponses] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'doe' | 'data' | 'correlation' | 'model' | 'diagnostics' | 'plots' | 'optimize' | 'simulation' | 'mcdm'>('doe');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();

    if (extension === 'csv') {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data && results.data.length > 0) {
            processData(results.data);
          }
        },
      });
    } else if (extension === 'xlsx' || extension === 'xls') {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        processData(data);
      };
      reader.readAsBinaryString(file);
    }
  };

  const processData = (newData: any[]) => {
    setData(newData);
    const cols = Object.keys(newData[0] as object);
    setColumns(cols);
    setFactors([]);
    setResponses([]);
    setActiveTab('data');
  };

  const loadExampleData = () => {
    const exampleData = [
      { X1: -1, X2: -1, Y1: 10.5, Y2: 50 },
      { X1: 1, X2: -1, Y1: 12.1, Y2: 45 },
      { X1: -1, X2: 1, Y1: 11.2, Y2: 55 },
      { X1: 1, X2: 1, Y1: 15.3, Y2: 40 },
      { X1: -1.414, X2: 0, Y1: 10.0, Y2: 52 },
      { X1: 1.414, X2: 0, Y1: 14.2, Y2: 42 },
      { X1: 0, X2: -1.414, Y1: 11.0, Y2: 48 },
      { X1: 0, X2: 1.414, Y1: 13.5, Y2: 53 },
      { X1: 0, X2: 0, Y1: 16.0, Y2: 60 },
      { X1: 0, X2: 0, Y1: 15.8, Y2: 58 },
      { X1: 0, X2: 0, Y1: 16.2, Y2: 62 },
    ];
    setData(exampleData);
    setColumns(['X1', 'X2', 'Y1', 'Y2']);
    setFactors(['X1', 'X2']);
    setResponses(['Y1']);
    setActiveTab('data');
  };

  const handleUseDesign = (newData: any[], newColumns: string[], newFactors: string[]) => {
    setData(newData);
    setColumns(newColumns);
    setFactors(newFactors);
    setResponses(['Y']);
    setActiveTab('data');
  };

  const handleDataChange = (newData: any[]) => {
    setData(newData);
  };

  const modelResults = useMemo(() => {
    if (data.length === 0 || factors.length === 0 || responses.length === 0) return {};
    
    const results: Record<string, ModelResult> = {};
    
    for (const responseVar of responses) {
      const hasEmptyResponses = data.some(row => row[responseVar] === '' || row[responseVar] === undefined || row[responseVar] === null);
      if (hasEmptyResponses) continue;

      try {
        const X = data.map(row => factors.map(f => Number(row[f])));
        const y = data.map(row => Number(row[responseVar]));
        results[responseVar] = fitQuadraticModel(X, y, factors);
      } catch (err) {
        console.error(`Error fitting model for ${responseVar}:`, err);
      }
    }
    
    return results;
  }, [data, factors, responses]);

  const toggleFactor = (col: string) => {
    setFactors(prev => 
      prev.includes(col) ? prev.filter(f => f !== col) : [...prev, col]
    );
  };

  const toggleResponse = (col: string) => {
    setResponses(prev => 
      prev.includes(col) ? prev.filter(f => f !== col) : [...prev, col]
    );
  };

  const [selectedResponseForView, setSelectedResponseForView] = useState<string>('');
  
  // Update selectedResponseForView when responses change
  useMemo(() => {
    if (responses.length > 0 && !responses.includes(selectedResponseForView)) {
      setSelectedResponseForView(responses[0]);
    }
  }, [responses]);

  return (
    <div className="flex h-screen bg-zinc-50 text-zinc-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <div className="w-80 bg-white border-r border-zinc-200 flex flex-col shadow-sm z-10">
        <div className="p-6 border-b border-zinc-100">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-800">RSM Studio</h1>
          <p className="text-sm text-zinc-500 mt-1">Response Surface Methodology</p>
        </div>
        
        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          {/* Data Upload */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">1. Data Source</h2>
            <label className="flex items-center justify-center w-full p-4 border-2 border-dashed border-zinc-300 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 transition-colors cursor-pointer group">
              <div className="flex flex-col items-center space-y-2">
                <Upload className="w-6 h-6 text-zinc-400 group-hover:text-indigo-500" />
                <span className="text-sm font-medium text-zinc-600 group-hover:text-indigo-600">Upload CSV/XLSX</span>
              </div>
              <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileUpload} />
            </label>
            <button 
              onClick={loadExampleData}
              className="w-full py-2 text-sm text-indigo-600 font-medium hover:bg-indigo-50 rounded-lg transition-colors"
            >
              Load Example Data
            </button>
          </div>

          {/* Variable Selection */}
          {columns.length > 0 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">2. Select Factors (X)</h2>
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => setFactors(columns.filter(c => !responses.includes(c) && c !== 'Run'))} 
                      className="text-xs text-indigo-600 hover:underline"
                    >
                      All
                    </button>
                    <button 
                      onClick={() => setFactors([])} 
                      className="text-xs text-zinc-500 hover:underline"
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                  {columns.map(col => (
                    <label key={col} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-zinc-50 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={factors.includes(col)}
                        onChange={() => toggleFactor(col)}
                        className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                      />
                      <span className="text-sm font-medium text-zinc-700">{col}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">3. Select Responses (Y)</h2>
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => setResponses(columns.filter(c => !factors.includes(c) && c !== 'Run'))} 
                      className="text-xs text-indigo-600 hover:underline"
                    >
                      All
                    </button>
                    <button 
                      onClick={() => setResponses([])} 
                      className="text-xs text-zinc-500 hover:underline"
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                  {columns.filter(c => !factors.includes(c)).map(col => (
                    <label key={col} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-zinc-50 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={responses.includes(col)}
                        onChange={() => toggleResponse(col)}
                        className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                      />
                      <span className="text-sm font-medium text-zinc-700">{col}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-zinc-50/50">
        {/* Top Navigation */}
        <div className="bg-white border-b border-zinc-200 px-8 py-4 flex space-x-8">
          <button 
            onClick={() => setActiveTab('doe')}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${activeTab === 'doe' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Design (DOE)</span>
          </button>
          <button 
            onClick={() => setActiveTab('data')}
            disabled={data.length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${data.length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'data' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Table className="w-4 h-4" />
            <span>Data Preview</span>
          </button>
          <button 
            onClick={() => setActiveTab('correlation')}
            disabled={data.length === 0 || factors.length < 2}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${data.length === 0 || factors.length < 2 ? 'opacity-50 cursor-not-allowed' : activeTab === 'correlation' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Activity className="w-4 h-4" />
            <span>Correlation</span>
          </button>
          <button 
            onClick={() => setActiveTab('model')}
            disabled={Object.keys(modelResults).length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${Object.keys(modelResults).length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'model' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Model Summary</span>
          </button>
          <button 
            onClick={() => setActiveTab('diagnostics')}
            disabled={Object.keys(modelResults).length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${Object.keys(modelResults).length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'diagnostics' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Activity className="w-4 h-4" />
            <span>Diagnostics</span>
          </button>
          <button 
            onClick={() => setActiveTab('plots')}
            disabled={Object.keys(modelResults).length === 0 || factors.length < 2}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${Object.keys(modelResults).length === 0 || factors.length < 2 ? 'opacity-50 cursor-not-allowed' : activeTab === 'plots' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Layers className="w-4 h-4" />
            <span>Surface Plots</span>
          </button>
          <button 
            onClick={() => setActiveTab('optimize')}
            disabled={Object.keys(modelResults).length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${Object.keys(modelResults).length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'optimize' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Target className="w-4 h-4" />
            <span>Optimization</span>
          </button>
          <button 
            onClick={() => setActiveTab('simulation')}
            disabled={Object.keys(modelResults).length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${Object.keys(modelResults).length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'simulation' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <Play className="w-4 h-4" />
            <span>Simulation</span>
          </button>
          <button 
            onClick={() => setActiveTab('mcdm')}
            disabled={data.length === 0 || responses.length === 0}
            className={`flex items-center space-x-2 text-sm font-medium pb-4 -mb-4 border-b-2 transition-colors ${data.length === 0 || responses.length === 0 ? 'opacity-50 cursor-not-allowed' : activeTab === 'mcdm' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>MCDM</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto h-full">
            {activeTab === 'doe' && <DesignOfExperiments onUseDesign={handleUseDesign} />}
            {activeTab === 'data' && <DataPreview data={data} columns={columns} onDataChange={handleDataChange} />}
            {activeTab === 'correlation' && data.length > 0 && factors.length >= 2 && (
              <CorrelationHeatmap data={data} factors={factors} responses={responses} />
            )}
            {activeTab === 'simulation' && Object.keys(modelResults).length > 0 && (
              <Simulation factors={factors} responses={responses} modelResults={modelResults} />
            )}
            {activeTab === 'mcdm' && data.length > 0 && responses.length > 0 && (
              <MCDM data={data} responses={responses} />
            )}
            
            {/* Response Selector for single-response tabs */}
            {(activeTab === 'model' || activeTab === 'diagnostics' || activeTab === 'plots') && responses.length > 1 && (
              <div className="mb-6 flex items-center space-x-4 bg-white p-4 rounded-xl border border-zinc-200 shadow-sm">
                <span className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Viewing Response:</span>
                <div className="flex space-x-2">
                  {responses.map(r => (
                    <button
                      key={r}
                      onClick={() => setSelectedResponseForView(r)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${selectedResponseForView === r ? 'bg-indigo-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'model' && modelResults[selectedResponseForView] && (
              <ModelSummary result={modelResults[selectedResponseForView]} factors={factors} />
            )}
            {activeTab === 'diagnostics' && modelResults[selectedResponseForView] && (
              <Diagnostics result={modelResults[selectedResponseForView]} factors={factors} data={data} />
            )}
            {activeTab === 'plots' && modelResults[selectedResponseForView] && factors.length >= 2 && (
              <Plots data={data} factors={factors} responseVar={selectedResponseForView} modelResult={modelResults[selectedResponseForView]} />
            )}
            {activeTab === 'optimize' && Object.keys(modelResults).length > 0 && (
              <MultiObjectiveOptimization 
                data={data}
                factors={factors}
                responses={responses}
                modelResults={modelResults}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
