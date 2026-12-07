import React, { useState, useMemo } from 'react';
import { Table, ArrowDown, ArrowUp, CheckCircle2, BarChart2, Layers, TrendingUp, Info, Download } from 'lucide-react';
import Plot from 'react-plotly.js';
import { 
  calculateTOPSIS, 
  calculateWSM, 
  calculateWPM, 
  calculateVIKOR, 
  calculateEDAS, 
  calculateGRA,
  calculateCOPRAS,
  calculatePROMETHEEII,
  calculateMAVT,
  calculateMAUT,
  calculateAHP,
  calculateELECTRE,
  calculateSMART,
  calculateDEA,
  calculateGP,
  calculateIPV,
  calculateSIR,
  calculateSMAA,
  calculateER,
  calculateBrownGibson,
  calculateDRSA,
  calculateANP,
  calculateBWM,
  calculateMACBETH,
  calculateUTA,
  calculateFUCOM,
  calculateSWARA,
  calculateOPA,
  calculateMABAC,
  calculateCODAS,
  calculateTODIM,
  calculateORESTE,
  calculateQUALIFLEX,
  calculateSAW,
  calculateMEW,
  calculateNetworkDEA,
  calculateSuperEfficiencyDEA,
  calculateRobustOrdinalRegression,
  calculateMonteCarloMCDM,
  calculateEntropy,
  calculateCRITIC,
  calculateMEREC,
  calculateCILOS,
  calculateIDOCRIW,
  calculateMOORA,
  calculateARAS,
  calculateWASPAS,
  calculateCoCoSo,
  calculateDelphiMCDM,
  calculateConsensus,
  calculateOPAGroup,
  calculateFuzzyAHP,
  calculateFuzzyTOPSIS,
  calculateIntuitionisticFuzzyTOPSIS,
  calculateType2FuzzyMCDM,
  calculateProspectTheoryMCDM,
  getParetoFront,
  calculateSpearmanCorrelation,
  type Criterion,
  type MCDMResult
} from '../utils/mcdm';
import { Settings, Eye, Sliders, Share2, Maximize2 } from 'lucide-react';

interface MCDMProps {
  data: any[];
  responses: string[];
}

type MCDMTab = 'config' | 'results' | 'comparison' | 'pareto' | 'visualization';

const PLOT_CATEGORIES = [
  { id: 'decision_heatmap', name: 'Decision Matrix Heatmap', methods: ['all'] },
  { id: 'norm_heatmap', name: 'Normalized Matrix Heatmap', methods: ['all'] },
  { id: 'criteria_corr', name: 'Criteria Correlation Heatmap', methods: ['all'] },
  { id: 'score_bar', name: 'Final Score Bar Chart', methods: ['all'] },
  { id: 'rank_comparison', name: 'Ranking Comparison Bar Chart', methods: ['all'] },
  { id: 'spearman_heatmap', name: 'Spearman Rank Correlation', methods: ['all'] },
  { id: 'radar', name: 'Radar / Spider Chart', methods: ['all'] },
  { id: 'parallel', name: 'Parallel Coordinate Plot', methods: ['all'] },
  { id: 'tornado', name: 'Tornado Diagram (Sensitivity)', methods: ['all'] },
  { id: 'weight_stability', name: 'Weight Variation vs Stability', methods: ['all'] },
  { id: 'rank_acceptability', name: 'Rank Acceptability (SMAA)', methods: ['SMAA'] },
  { id: 'distance_ideal', name: 'Distance-to-Ideal (TOPSIS/VIKOR)', methods: ['TOPSIS', 'VIKOR'] },
  { id: 'promethee_flows', name: 'PROMETHEE Flows', methods: ['PROMETHEE II'] },
  { id: 'concordance_heatmap', name: 'Concordance Matrix (ELECTRE)', methods: ['ELECTRE'] },
];

const METHOD_FAMILIES = [
  {
    name: 'Utility/Value Theory',
    methods: ['MAVT', 'MAUT', 'MACBETH', 'UTA / UTASTAR']
  },
  {
    name: 'Criteria Weighting',
    methods: ['AHP', 'ANP', 'BWM', 'FUCOM', 'SWARA', 'OPA']
  },
  {
    name: 'Outranking Approaches',
    methods: ['ELECTRE', 'PROMETHEE II', 'SIR', 'ORESTE', 'QUALIFLEX']
  },
  {
    name: 'Compromise Ranking',
    methods: ['TOPSIS', 'VIKOR', 'EDAS', 'GRA', 'MABAC', 'CODAS', 'TODIM']
  },
  {
    name: 'Basic Aggregation',
    methods: ['WSM', 'WPM', 'SMART', 'IPV', 'COPRAS', 'SAW', 'MEW']
  },
  {
    name: 'Efficiency / Frontier-Based',
    methods: ['DEA', 'Network DEA', 'Super Efficiency DEA']
  },
  {
    name: 'Uncertainty / Stochastic',
    methods: ['SMAA', 'ER', 'DRSA', 'Robust Ordinal Regression', 'Monte Carlo MCDM']
  },
  {
    name: 'Mathematical Programming',
    methods: ['GP', 'Brown-Gibson']
  },
  {
    name: 'Objective Weighting',
    methods: ['Entropy', 'CRITIC', 'MEREC', 'CILOS', 'IDOCRIW']
  },
  {
    name: 'Ratio-based Methods',
    methods: ['MOORA', 'ARAS', 'WASPAS', 'CoCoSo']
  },
  {
    name: 'Group Decision Making',
    methods: ['Delphi-MCDM', 'Consensus models', 'OPA (group)']
  },
  {
    name: 'Fuzzy Decision Making',
    methods: ['Fuzzy AHP', 'Fuzzy TOPSIS', 'Intuitionistic Fuzzy TOPSIS', 'Type-2 Fuzzy MCDM']
  },
  {
    name: 'Behavioral Decision Models',
    methods: ['TODIM', 'Prospect Theory MCDM']
  }
];

export default function MCDM({ data, responses }: MCDMProps) {
  const [activeTab, setActiveTab] = useState<MCDMTab>('config');
  const [criteria, setCriteria] = useState<Criterion[]>(
    responses.map(r => ({ name: r, weight: 1, goal: 'maximize' }))
  );
  const [selectedMethod, setSelectedMethod] = useState<string>('TOPSIS');
  const [selectedMethods, setSelectedMethods] = useState<string[]>(['TOPSIS', 'WSM', 'VIKOR', 'PROMETHEE II']);
  const [paretoX, setParetoX] = useState(responses[0] || '');
  const [paretoY, setParetoY] = useState(responses[1] || responses[0] || '');
  const [selectedPlots, setSelectedPlots] = useState<string[]>(['score_bar']);
  const [sensitivityCriterion, setSensitivityCriterion] = useState<string>(responses[0] || '');
  const [sensitivityWeight, setSensitivityWeight] = useState<number>(1);
  
  const [resultsSort, setResultsSort] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'rank', direction: 'asc' });
  const [comparisonSort, setComparisonSort] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'run', direction: 'asc' });

  const updateCriteria = (index: number, field: keyof Criterion, value: any) => {
    const newCriteria = [...criteria];
    let updated = { ...newCriteria[index], [field]: value };
    
    if (field === 'goal' && value === 'target') {
      updated.upperBound = updated.lowerBound;
    }
    if (field === 'lowerBound' && updated.goal === 'target') {
      updated.upperBound = value;
    }
    
    newCriteria[index] = updated;
    setCriteria(newCriteria);
  };

  const toggleMethod = (method: string) => {
    if (selectedMethods.includes(method)) {
      if (selectedMethods.length > 1) {
        const next = selectedMethods.filter(m => m !== method);
        setSelectedMethods(next);
        if (selectedMethod === method) setSelectedMethod(next[0]);
      }
    } else {
      setSelectedMethods([...selectedMethods, method]);
    }
  };

  const results = useMemo(() => {
    if (data.length === 0 || criteria.length === 0) return null;
    
    const allResults: any = {
      TOPSIS: calculateTOPSIS(data, criteria),
      WSM: calculateWSM(data, criteria),
      WPM: calculateWPM(data, criteria),
      VIKOR: calculateVIKOR(data, criteria),
      EDAS: calculateEDAS(data, criteria),
      GRA: calculateGRA(data, criteria),
      COPRAS: calculateCOPRAS(data, criteria),
      'PROMETHEE II': calculatePROMETHEEII(data, criteria),
      MAVT: calculateMAVT(data, criteria),
      MAUT: calculateMAUT(data, criteria),
      AHP: calculateAHP(data, criteria),
      ELECTRE: calculateELECTRE(data, criteria),
      SMART: calculateSMART(data, criteria),
      DEA: calculateDEA(data, criteria),
      GP: calculateGP(data, criteria),
      IPV: calculateIPV(data, criteria),
      SIR: calculateSIR(data, criteria),
      SMAA: calculateSMAA(data, criteria),
      ER: calculateER(data, criteria),
      'Brown-Gibson': calculateBrownGibson(data, criteria),
      DRSA: calculateDRSA(data, criteria),
      ANP: calculateANP(data, criteria),
      BWM: calculateBWM(data, criteria),
      MACBETH: calculateMACBETH(data, criteria),
      'UTA / UTASTAR': calculateUTA(data, criteria),
      FUCOM: calculateFUCOM(data, criteria),
      SWARA: calculateSWARA(data, criteria),
      OPA: calculateOPA(data, criteria),
      MABAC: calculateMABAC(data, criteria),
      CODAS: calculateCODAS(data, criteria),
      TODIM: calculateTODIM(data, criteria),
      ORESTE: calculateORESTE(data, criteria),
      QUALIFLEX: calculateQUALIFLEX(data, criteria),
      SAW: calculateSAW(data, criteria),
      MEW: calculateMEW(data, criteria),
      'Network DEA': calculateNetworkDEA(data, criteria),
      'Super Efficiency DEA': calculateSuperEfficiencyDEA(data, criteria),
      'Robust Ordinal Regression': calculateRobustOrdinalRegression(data, criteria),
      'Monte Carlo MCDM': calculateMonteCarloMCDM(data, criteria),
      Entropy: calculateEntropy(data, criteria),
      CRITIC: calculateCRITIC(data, criteria),
      MEREC: calculateMEREC(data, criteria),
      CILOS: calculateCILOS(data, criteria),
      IDOCRIW: calculateIDOCRIW(data, criteria),
      MOORA: calculateMOORA(data, criteria),
      ARAS: calculateARAS(data, criteria),
      WASPAS: calculateWASPAS(data, criteria),
      CoCoSo: calculateCoCoSo(data, criteria),
      'Delphi-MCDM': calculateDelphiMCDM(data, criteria),
      'Consensus models': calculateConsensus(data, criteria),
      'OPA (group)': calculateOPAGroup(data, criteria),
      'Fuzzy AHP': calculateFuzzyAHP(data, criteria),
      'Fuzzy TOPSIS': calculateFuzzyTOPSIS(data, criteria),
      'Intuitionistic Fuzzy TOPSIS': calculateIntuitionisticFuzzyTOPSIS(data, criteria),
      'Type-2 Fuzzy MCDM': calculateType2FuzzyMCDM(data, criteria),
      'Prospect Theory MCDM': calculateProspectTheoryMCDM(data, criteria)
    };

    const filtered: any = {};
    selectedMethods.forEach(m => {
      if (allResults[m]) filtered[m] = allResults[m];
    });
    return filtered;
  }, [data, criteria, selectedMethods]);

  const paretoData = useMemo(() => {
    if (!paretoX || !paretoY || data.length === 0) return null;
    const xCrit = criteria.find(c => c.name === paretoX);
    const yCrit = criteria.find(c => c.name === paretoY);
    if (!xCrit || !yCrit) return null;
    return getParetoFront(data, paretoX, paretoY, xCrit.goal, yCrit.goal, xCrit.lowerBound, yCrit.lowerBound, xCrit.upperBound, yCrit.upperBound);
  }, [data, paretoX, paretoY, criteria]);

  const exportCSV = (tableData: any[], filename: string) => {
    if (tableData.length === 0) return;
    const headers = Object.keys(tableData[0]).join(',');
    const rows = tableData.map(row => 
      Object.values(row).map(val => typeof val === 'string' ? `"${val}"` : val).join(',')
    ).join('\n');
    const csvContent = `${headers}\n${rows}`;
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
  };

  if (responses.length === 0) {
    return (
      <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 text-center text-zinc-500">
        Please select at least one response variable in the sidebar.
      </div>
    );
  }

  const currentResults = results ? (results as any)[selectedMethod] as MCDMResult[] : [];
  
  const sortedResults = [...currentResults].sort((a, b) => {
    const factor = resultsSort.direction === 'asc' ? 1 : -1;
    if (resultsSort.key === 'rank') return (a.rank - b.rank) * factor;
    if (resultsSort.key === 'run') return (a.run - b.run) * factor;
    if (resultsSort.key === 'score') return (a.score - b.score) * factor;
    return 0;
  });

  const comparisonData = data.map((row, i) => {
    const run = row.Run || i + 1;
    const rowData: any = { run };
    Object.keys(results || {}).forEach(method => {
      rowData[method] = (results as any)[method]?.find((r: any) => r.run === run)?.rank || '-';
    });
    return rowData;
  });

  const sortedComparison = [...comparisonData].sort((a, b) => {
    const factor = comparisonSort.direction === 'asc' ? 1 : -1;
    const valA = a[comparisonSort.key];
    const valB = b[comparisonSort.key];
    if (typeof valA === 'number' && typeof valB === 'number') return (valA - valB) * factor;
    return String(valA).localeCompare(String(valB)) * factor;
  });

  const spearmanMatrix = useMemo(() => {
    if (!results) return null;
    const methods = Object.keys(results);
    const matrix: number[][] = [];
    methods.forEach((m1) => {
      const row: number[] = [];
      const res1 = (results as any)[m1].sort((a: any, b: any) => a.run - b.run);
      methods.forEach((m2) => {
        const res2 = (results as any)[m2].sort((a: any, b: any) => a.run - b.run);
        const ranks1 = res1.map((r: any) => r.rank);
        const ranks2 = res2.map((r: any) => r.rank);
        row.push(calculateSpearmanCorrelation(ranks1, ranks2));
      });
      matrix.push(row);
    });
    return { methods, matrix };
  }, [results]);

  const sensitivityResults = useMemo(() => {
    if (!results || !sensitivityCriterion) return null;
    const currentCrit = criteria.find(c => c.name === sensitivityCriterion);
    if (!currentCrit) return null;

    const variations = [-0.5, -0.25, -0.1, 0, 0.1, 0.25, 0.5];
    return variations.map(v => {
      const modifiedCriteria = criteria.map(c => 
        c.name === sensitivityCriterion ? { ...c, weight: Math.max(0, c.weight * (1 + v)) } : c
      );
      // Recalculate only the selected method
      let res;
      switch(selectedMethod) {
        case 'TOPSIS': res = calculateTOPSIS(data, modifiedCriteria); break;
        case 'WSM': res = calculateWSM(data, modifiedCriteria); break;
        case 'WPM': res = calculateWPM(data, modifiedCriteria); break;
        case 'VIKOR': res = calculateVIKOR(data, modifiedCriteria); break;
        case 'PROMETHEE II': res = calculatePROMETHEEII(data, modifiedCriteria); break;
        case 'ELECTRE': res = calculateELECTRE(data, modifiedCriteria); break;
        default: res = calculateWSM(data, modifiedCriteria);
      }
      return { variation: v * 100, results: res };
    });
  }, [results, sensitivityCriterion, selectedMethod, criteria, data]);

  const SortIcon = ({ currentKey, targetKey, sortState }: { currentKey: string, targetKey: string, sortState: any }) => {
    if (currentKey !== targetKey) return <ArrowUp className="w-3 h-3 opacity-20" />;
    return sortState.direction === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />;
  };

  const renderPlot = (plotId: string) => {
    const res = (results as any)[selectedMethod] as MCDMResult[];
    if (!res || res.length === 0) return null;
    const details = res[0].details;
    if (!details) return null;

    switch (plotId) {
      case 'decision_heatmap':
        return (
          <Plot
            data={[{
              z: data.map(row => criteria.map(c => Number(row[c.name]))),
              x: criteria.map(c => c.name),
              y: data.map((_, i) => `Run ${data[i].Run || i + 1}`),
              type: 'heatmap',
              colorscale: 'Viridis'
            }]}
            layout={{ title: { text: `Decision Matrix Heatmap (${selectedMethod})` }, autosize: true, margin: { l: 100, r: 20, b: 100, t: 40 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'norm_heatmap':
        if (!details.normalizedMatrix) return null;
        return (
          <Plot
            data={[{
              z: details.normalizedMatrix,
              x: details.criteriaNames,
              y: details.alternativeNames,
              type: 'heatmap',
              colorscale: 'Blues'
            }]}
            layout={{ title: { text: `Normalized Matrix Heatmap (${selectedMethod})` }, autosize: true, margin: { l: 100, r: 20, b: 100, t: 40 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'score_bar':
        const sortedByScore = [...res].sort((a, b) => b.score - a.score);
        return (
          <Plot
            data={[{
              x: sortedByScore.map(r => `Run ${r.run}`),
              y: sortedByScore.map(r => r.score),
              type: 'bar',
              marker: { color: sortedByScore.map((_, i) => i === 0 ? '#10b981' : '#4f46e5') }
            }]}
            layout={{ title: { text: `Final Scores (${selectedMethod})` }, xaxis: { tickangle: -45 }, yaxis: { title: { text: 'Score' } } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'radar':
        if (!details.normalizedMatrix) return null;
        return (
          <Plot
            data={res.slice(0, 5).map((r, i) => ({
              type: 'scatterpolar',
              r: details.normalizedMatrix![r.run - 1],
              theta: details.criteriaNames,
              fill: 'toself',
              name: `Run ${r.run}`
            })) as any}
            layout={{ polar: { radialaxis: { visible: true, range: [0, 1] } }, showlegend: true, title: { text: `Top 5 Alternatives Radar (${selectedMethod})` } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'spearman_heatmap':
        if (!spearmanMatrix) return null;
        return (
          <Plot
            data={[{
              z: spearmanMatrix.matrix,
              x: spearmanMatrix.methods,
              y: spearmanMatrix.methods,
              type: 'heatmap',
              colorscale: 'RdBu',
              zmin: -1, zmax: 1
            }]}
            layout={{ title: { text: 'Spearman Rank Correlation' }, autosize: true, margin: { l: 100, r: 20, b: 100, t: 40 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'rank_acceptability':
        if (selectedMethod !== 'SMAA' || !details.rankAcceptability) return null;
        return (
          <Plot
            data={details.rankAcceptability.slice(0, 10).map((probs, i) => ({
              x: probs.map((_, idx) => idx + 1),
              y: probs,
              name: `Run ${i + 1}`,
              type: 'bar'
            })) as any}
            layout={{ barmode: 'stack', title: { text: 'Rank Acceptability Indices (Top 10)' }, xaxis: { title: { text: 'Rank' } }, yaxis: { title: { text: 'Probability' } } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'promethee_flows':
        if (selectedMethod !== 'PROMETHEE II' || !details.phiPlus) return null;
        return (
          <Plot
            data={[
              { x: details.alternativeNames, y: details.phiPlus, name: 'Phi+', type: 'bar', marker: { color: '#10b981' } },
              { x: details.alternativeNames, y: details.phiMinus?.map(v => -v), name: 'Phi-', type: 'bar', marker: { color: '#ef4444' } },
              { x: details.alternativeNames, y: details.netFlow, name: 'Net Flow', type: 'scatter', marker: { color: '#4f46e5' } }
            ] as any}
            layout={{ barmode: 'relative', title: { text: 'PROMETHEE Flows' }, xaxis: { tickangle: -45 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'tornado':
        if (!sensitivityResults) return null;
        const baseRes = sensitivityResults.find(s => s.variation === 0)?.results || [];
        const topRun = baseRes[0]?.run;
        const variationData = sensitivityResults.map(s => {
          const runRes = s.results.find(r => r.run === topRun);
          return { variation: s.variation, score: runRes?.score || 0 };
        });
        return (
          <Plot
            data={[{
              x: variationData.map(d => d.variation),
              y: variationData.map(d => d.score),
              type: 'scatter',
              mode: 'lines+markers',
              name: `Run ${topRun} Score`
            }]}
            layout={{ 
              title: { text: `Sensitivity: ${sensitivityCriterion} weight vs Top Alternative Score (${selectedMethod})` },
              xaxis: { title: { text: 'Weight Variation (%)' } },
              yaxis: { title: { text: 'Score' } }
            }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'criteria_corr':
        const criteriaData = criteria.map(c => data.map(row => Number(row[c.name])));
        const corrMatrix: number[][] = [];
        criteriaData.forEach((d1, i) => {
          const row: number[] = [];
          criteriaData.forEach((d2, j) => {
            // Simple Pearson correlation
            const n = d1.length;
            const mean1 = d1.reduce((a, b) => a + b, 0) / n;
            const mean2 = d2.reduce((a, b) => a + b, 0) / n;
            const num = d1.reduce((acc, v, idx) => acc + (v - mean1) * (d2[idx] - mean2), 0);
            const den = Math.sqrt(d1.reduce((acc, v) => acc + Math.pow(v - mean1, 2), 0) * d2.reduce((acc, v) => acc + Math.pow(v - mean2, 2), 0));
            row.push(den === 0 ? 0 : num / den);
          });
          corrMatrix.push(row);
        });
        return (
          <Plot
            data={[{
              z: corrMatrix,
              x: criteria.map(c => c.name),
              y: criteria.map(c => c.name),
              type: 'heatmap',
              colorscale: 'RdBu',
              zmin: -1, zmax: 1
            }]}
            layout={{ title: { text: `Criteria Correlation Heatmap (${selectedMethod})` }, autosize: true, margin: { l: 100, r: 20, b: 100, t: 40 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'concordance_heatmap':
        if (selectedMethod !== 'ELECTRE' || !details.concordanceMatrix) return null;
        return (
          <Plot
            data={[{
              z: details.concordanceMatrix,
              x: details.alternativeNames,
              y: details.alternativeNames,
              type: 'heatmap',
              colorscale: 'YlGnBu'
            }]}
            layout={{ title: { text: 'ELECTRE Concordance Matrix' }, autosize: true, margin: { l: 100, r: 20, b: 100, t: 40 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'distance_ideal':
        if ((selectedMethod !== 'TOPSIS' && selectedMethod !== 'VIKOR') || !details.idealDistance) return null;
        return (
          <Plot
            data={[
              { x: details.alternativeNames, y: details.idealDistance, name: 'D+', type: 'bar', marker: { color: '#ef4444' } },
              { x: details.alternativeNames, y: details.antiIdealDistance, name: 'D-', type: 'bar', marker: { color: '#10b981' } }
            ] as any}
            layout={{ barmode: 'group', title: { text: 'Distance to Ideal / Anti-Ideal' }, xaxis: { tickangle: -45 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'rank_comparison':
        const methods = Object.keys(results || {}).slice(0, 5); // Limit to 5 for clarity
        return (
          <Plot
            data={methods.map(method => ({
              x: data.map((_, i) => `Run ${data[i].Run || i + 1}`),
              y: (results as any)[method].sort((a: any, b: any) => a.run - b.run).map((r: any) => r.rank),
              name: method,
              type: 'scatter',
              mode: 'lines+markers'
            })) as any}
            layout={{ title: { text: 'Ranking Comparison (Top 5 Methods)' }, yaxis: { autorange: 'reversed', title: { text: 'Rank' } }, xaxis: { tickangle: -45 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      case 'parallel':
        if (!details.normalizedMatrix) return null;
        return (
          <Plot
            data={[{
              type: 'parcoords',
              line: { color: res.map(r => r.score), colorscale: 'Viridis', showscale: true },
              dimensions: details.criteriaNames?.map((name, i) => ({
                range: [0, 1],
                label: name,
                values: details.normalizedMatrix?.map(row => row[i])
              }))
            }] as any}
            layout={{ title: { text: `Parallel Coordinate Plot (${selectedMethod})` }, margin: { l: 80, r: 80, b: 40, t: 80 } }}
            useResizeHandler style={{ width: '100%', height: '400px' }}
          />
        );
      default:
        return <div className="p-4 text-zinc-400 text-center border border-dashed rounded-lg">Plot type "{plotId}" not yet implemented or incompatible.</div>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Tab Navigation */}
      <div className="flex items-center space-x-1 bg-zinc-100 p-1 rounded-lg w-fit">
        <button 
          onClick={() => setActiveTab('config')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'config' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Configuration
        </button>
        <button 
          onClick={() => setActiveTab('results')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'results' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Method Results
        </button>
        <button 
          onClick={() => setActiveTab('comparison')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'comparison' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Comparison
        </button>
        <button 
          onClick={() => setActiveTab('pareto')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'pareto' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Pareto Analysis
        </button>
        <button 
          onClick={() => setActiveTab('visualization')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'visualization' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
        >
          Visualization
        </button>
      </div>

      {activeTab === 'config' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex items-center space-x-2 mb-4">
              <Layers className="w-5 h-5 text-indigo-500" />
              <h3 className="text-lg font-semibold text-zinc-800">Method Selection</h3>
            </div>
            <p className="text-sm text-zinc-500 mb-6">
              Select the MCDM methods you want to employ for this analysis. Results and comparisons will be generated for all selected methods.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {METHOD_FAMILIES.map(family => (
                <div key={family.name} className="p-4 bg-zinc-50 rounded-lg border border-zinc-100">
                  <h4 className="text-xs font-bold text-zinc-400 uppercase mb-3 tracking-wider">{family.name}</h4>
                  <div className="space-y-2">
                    {family.methods.map(method => (
                      <label key={method} className="flex items-center space-x-2 cursor-pointer group">
                        <input 
                          type="checkbox"
                          checked={selectedMethods.includes(method)}
                          onChange={() => toggleMethod(method)}
                          className="w-4 h-4 text-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
                        />
                        <span className={`text-sm transition-colors ${selectedMethods.includes(method) ? 'text-zinc-900 font-medium' : 'text-zinc-500 group-hover:text-zinc-700'}`}>
                          {method}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-indigo-500" />
                <h3 className="text-lg font-semibold text-zinc-800">Criteria Configuration</h3>
              </div>
              <button 
                onClick={() => exportCSV(criteria, 'mcdm_criteria')}
                className="flex items-center space-x-2 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Download className="w-4 h-4" />
                <span>Export Criteria</span>
              </button>
            </div>
            <p className="text-sm text-zinc-500 mb-6">
              Assign weights, goals, and optional bounds to each response variable. Bounds are used for normalization instead of data min/max if provided.
            </p>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200">
                  <tr>
                    <th className="px-6 py-3 font-medium">Response</th>
                    <th className="px-6 py-3 font-medium">Weight</th>
                    <th className="px-6 py-3 font-medium">Goal</th>
                    <th className="px-6 py-3 font-medium">Lower Bound / Target</th>
                    <th className="px-6 py-3 font-medium">Upper Bound</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {criteria.map((c, idx) => (
                    <tr key={c.name} className="hover:bg-zinc-50/50">
                      <td className="px-6 py-3 text-zinc-700 font-medium">{c.name}</td>
                      <td className="px-6 py-3">
                        <input 
                          type="number" 
                          min="0" step="0.1"
                          value={c.weight}
                          onChange={e => updateCriteria(idx, 'weight', Number(e.target.value))}
                          className="w-20 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                        />
                      </td>
                      <td className="px-6 py-3">
                        <select 
                          value={c.goal}
                          onChange={e => updateCriteria(idx, 'goal', e.target.value)}
                          className="w-32 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                        >
                          <option value="maximize">Maximize</option>
                          <option value="minimize">Minimize</option>
                          <option value="target">Target</option>
                          <option value="in-range">In-Range</option>
                        </select>
                      </td>
                      <td className="px-6 py-3">
                        <input 
                          type="number" 
                          step="0.1"
                          placeholder="Auto"
                          value={c.lowerBound ?? ''}
                          onChange={e => updateCriteria(idx, 'lowerBound', e.target.value === '' ? undefined : Number(e.target.value))}
                          className="w-24 p-1.5 bg-white border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500"
                        />
                      </td>
                      <td className="px-6 py-3">
                        <input 
                          type="number" 
                          step="0.1"
                          placeholder={c.goal === 'target' ? 'Linked' : 'Auto'}
                          disabled={c.goal === 'target'}
                          value={c.upperBound ?? ''}
                          onChange={e => updateCriteria(idx, 'upperBound', e.target.value === '' ? undefined : Number(e.target.value))}
                          className={`w-24 p-1.5 border border-zinc-300 rounded text-sm outline-none focus:border-indigo-500 ${c.goal === 'target' ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed' : 'bg-white'}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'results' && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-zinc-200 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <label className="text-sm font-medium text-zinc-700">Select Method:</label>
              <select 
                value={selectedMethod}
                onChange={e => setSelectedMethod(e.target.value)}
                className="p-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {METHOD_FAMILIES.map(family => {
                  const availableMethods = family.methods.filter(m => selectedMethods.includes(m));
                  if (availableMethods.length === 0) return null;
                  return (
                    <optgroup key={family.name} label={family.name}>
                      {availableMethods.map(method => (
                        <option key={method} value={method}>{method}</option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
            <div className="flex items-center space-x-2 text-xs text-zinc-400">
              <Info className="w-4 h-4" />
              <span>Higher scores indicate better ranked alternatives</span>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-zinc-800">{selectedMethod} Rankings</h3>
                <button 
                  onClick={() => exportCSV(sortedResults, `mcdm_${selectedMethod}_results`)}
                  className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
                  title="Export Results"
                >
                  <Download className="w-5 h-5" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 max-h-[500px]">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200 sticky top-0">
                    <tr>
                      <th 
                        className="px-6 py-3 font-medium cursor-pointer hover:bg-zinc-100 transition-colors"
                        onClick={() => setResultsSort({ key: 'rank', direction: resultsSort.key === 'rank' && resultsSort.direction === 'asc' ? 'desc' : 'asc' })}
                      >
                        <div className="flex items-center space-x-1">
                          <span>Rank</span>
                          <SortIcon currentKey={resultsSort.key} targetKey="rank" sortState={resultsSort} />
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 font-medium cursor-pointer hover:bg-zinc-100 transition-colors"
                        onClick={() => setResultsSort({ key: 'run', direction: resultsSort.key === 'run' && resultsSort.direction === 'asc' ? 'desc' : 'asc' })}
                      >
                        <div className="flex items-center space-x-1">
                          <span>Run</span>
                          <SortIcon currentKey={resultsSort.key} targetKey="run" sortState={resultsSort} />
                        </div>
                      </th>
                      <th 
                        className="px-6 py-3 font-medium cursor-pointer hover:bg-zinc-100 transition-colors"
                        onClick={() => setResultsSort({ key: 'score', direction: resultsSort.key === 'score' && resultsSort.direction === 'asc' ? 'desc' : 'asc' })}
                      >
                        <div className="flex items-center space-x-1">
                          <span>Score</span>
                          <SortIcon currentKey={resultsSort.key} targetKey="score" sortState={resultsSort} />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {sortedResults.map((res, idx) => (
                      <tr key={res.run} className={res.rank === 1 ? "bg-emerald-50/50" : "hover:bg-zinc-50/50"}>
                        <td className="px-6 py-3 text-zinc-700 font-medium flex items-center space-x-2">
                          <span>{res.rank}</span>
                          {res.rank === 1 && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                        </td>
                        <td className="px-6 py-3 text-zinc-700">Run {res.run}</td>
                        <td className="px-6 py-3 text-zinc-700 font-mono text-xs">
                          {res.score.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
              <h3 className="text-lg font-semibold text-zinc-800 mb-4">Top 10 Performance</h3>
              <div className="w-full aspect-square">
                <Plot
                  data={[
                    {
                      type: 'bar',
                      x: [...currentResults].sort((a, b) => b.score - a.score).slice(0, 10).map(r => `Run ${r.run}`),
                      y: [...currentResults].sort((a, b) => b.score - a.score).slice(0, 10).map(r => r.score),
                      marker: {
                        color: [...currentResults].sort((a, b) => b.score - a.score).slice(0, 10).map((_, i) => i === 0 ? '#10b981' : '#4f46e5')
                      }
                    } as any
                  ]}
                  layout={{
                    autosize: true,
                    margin: { l: 50, r: 20, b: 80, t: 20 },
                    xaxis: { title: { text: 'Alternative' }, tickangle: -45 },
                    yaxis: { title: { text: 'Score' } }
                  }}
                  useResizeHandler={true}
                  style={{ width: '100%', height: '100%' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'comparison' && results && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-zinc-800">Method Rank Comparison</h3>
            <button 
              onClick={() => exportCSV(sortedComparison, 'mcdm_method_comparison')}
              className="p-2 text-zinc-400 hover:text-indigo-600 transition-colors"
              title="Export Comparison"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-zinc-500 mb-6">
            Compare how different MCDM methods rank all alternatives. Consistency across methods increases confidence in the selection.
          </p>
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 border-b border-zinc-200 sticky top-0">
                <tr>
                  <th 
                    className="px-6 py-3 font-medium bg-zinc-50 cursor-pointer hover:bg-zinc-100 transition-colors sticky left-0 z-10"
                    onClick={() => setComparisonSort({ key: 'run', direction: comparisonSort.key === 'run' && comparisonSort.direction === 'asc' ? 'desc' : 'asc' })}
                  >
                    <div className="flex items-center space-x-1">
                      <span>Run</span>
                      <SortIcon currentKey={comparisonSort.key} targetKey="run" sortState={comparisonSort} />
                    </div>
                  </th>
                  {Object.keys(results).map(method => (
                    <th 
                      key={method} 
                      className="px-6 py-3 font-medium bg-zinc-50 cursor-pointer hover:bg-zinc-100 transition-colors"
                      onClick={() => setComparisonSort({ key: method, direction: comparisonSort.key === method && comparisonSort.direction === 'asc' ? 'desc' : 'asc' })}
                    >
                      <div className="flex items-center space-x-1">
                        <span>{method}</span>
                        <SortIcon currentKey={comparisonSort.key} targetKey={method} sortState={comparisonSort} />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {sortedComparison.map((row) => (
                  <tr key={row.run} className="hover:bg-zinc-50/50">
                    <td className="px-6 py-3 font-medium text-zinc-900 sticky left-0 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Run {row.run}</td>
                    {Object.keys(results).map(method => (
                      <td key={method} className="px-6 py-3">{row[method]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pareto' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
              <div className="flex-1">
                <label className="block text-sm font-medium text-zinc-700 mb-1">X-Axis Response</label>
                <select 
                  value={paretoX}
                  onChange={e => setParetoX(e.target.value)}
                  className="w-full p-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {responses.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-zinc-700 mb-1">Y-Axis Response</label>
                <select 
                  value={paretoY}
                  onChange={e => setParetoY(e.target.value)}
                  className="w-full p-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {responses.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>

            <div className="w-full aspect-[2/1]">
              {paretoData && (
                <Plot
                  data={[
                    {
                      x: paretoData.filter(p => !p.isPareto).map(p => p.x),
                      y: paretoData.filter(p => !p.isPareto).map(p => p.y),
                      text: paretoData.filter(p => !p.isPareto).map(p => `Run ${p.run}`),
                      mode: 'markers',
                      type: 'scatter',
                      name: 'Dominated',
                      marker: { color: '#d1d5db', size: 8 }
                    },
                    {
                      x: paretoData.filter(p => p.isPareto).map(p => p.x),
                      y: paretoData.filter(p => p.isPareto).map(p => p.y),
                      text: paretoData.filter(p => p.isPareto).map(p => `Run ${p.run}`),
                      mode: 'markers+lines',
                      type: 'scatter',
                      name: 'Pareto Optimal',
                      marker: { color: '#ef4444', size: 12, symbol: 'star' },
                      line: { shape: 'hv', color: '#ef4444', width: 1, dash: 'dot' }
                    }
                  ] as any}
                  layout={{
                    autosize: true,
                    margin: { l: 60, r: 20, b: 60, t: 20 },
                    xaxis: { title: { text: paretoX } },
                    yaxis: { title: { text: paretoY } },
                    hovermode: 'closest',
                    legend: { orientation: 'h', y: -0.2 }
                  }}
                  useResizeHandler={true}
                  style={{ width: '100%', height: '100%' }}
                />
              )}
            </div>
            <div className="mt-4 p-4 bg-zinc-50 rounded-lg border border-zinc-100 flex items-start space-x-3">
              <Info className="w-5 h-5 text-zinc-400 mt-0.5" />
              <p className="text-xs text-zinc-500 leading-relaxed">
                The **Pareto Front** (red stars) represents the set of non-dominated solutions. 
                These are the "best" trade-offs where you cannot improve one objective without worsening the other. 
                The line shows the boundary of the feasible design space.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'visualization' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex-1">
                <label className="block text-sm font-medium text-zinc-700 mb-1">Select Plots</label>
                <div className="flex flex-wrap gap-2">
                  {PLOT_CATEGORIES.map(plot => {
                    const isCompatible = plot.methods.includes('all') || plot.methods.includes(selectedMethod);
                    return (
                      <button
                        key={plot.id}
                        disabled={!isCompatible}
                        onClick={() => {
                          if (selectedPlots.includes(plot.id)) {
                            setSelectedPlots(selectedPlots.filter(p => p !== plot.id));
                          } else {
                            setSelectedPlots([...selectedPlots, plot.id]);
                          }
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all border ${
                          selectedPlots.includes(plot.id)
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : isCompatible
                              ? 'bg-white text-zinc-600 border-zinc-200 hover:border-indigo-400'
                              : 'bg-zinc-50 text-zinc-300 border-zinc-100 cursor-not-allowed'
                        }`}
                      >
                        {plot.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {selectedPlots.length === 0 ? (
              <div className="py-20 text-center border-2 border-dashed border-zinc-100 rounded-xl">
                <BarChart2 className="w-12 h-12 text-zinc-200 mx-auto mb-4" />
                <p className="text-zinc-400">Select one or more plots from the list above to visualize the results.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {selectedPlots.map(plotId => (
                  <div key={plotId} className="bg-white p-4 rounded-xl border border-zinc-100 shadow-sm relative group">
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex space-x-1">
                      <button className="p-1.5 bg-white/80 backdrop-blur border border-zinc-200 rounded shadow-sm hover:text-indigo-600" title="Expand">
                        <Maximize2 className="w-4 h-4" />
                      </button>
                      <button className="p-1.5 bg-white/80 backdrop-blur border border-zinc-200 rounded shadow-sm hover:text-indigo-600" title="Share">
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                    {renderPlot(plotId)}
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedPlots.includes('tornado') && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-zinc-200">
              <div className="flex items-center space-x-2 mb-6">
                <Sliders className="w-5 h-5 text-indigo-500" />
                <h3 className="text-lg font-semibold text-zinc-800">Sensitivity Analysis Controls</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-2">Target Criterion</label>
                  <select
                    value={sensitivityCriterion}
                    onChange={e => setSensitivityCriterion(e.target.value)}
                    className="w-full p-2 bg-zinc-50 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    {criteria.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-2">
                    Weight Variation: {(sensitivityWeight * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0" max="2" step="0.1"
                    value={sensitivityWeight}
                    onChange={e => setSensitivityWeight(Number(e.target.value))}
                    className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                    <span>0%</span>
                    <span>100% (Base)</span>
                    <span>200%</span>
                  </div>
                </div>
              </div>
              <div className="mt-6 p-4 bg-indigo-50 rounded-lg border border-indigo-100">
                <p className="text-xs text-indigo-700 leading-relaxed">
                  <strong>How it works:</strong> Adjust the weight of a criterion to see how it affects the final scores and rankings. 
                  The Tornado diagram above shows the score of the currently top-ranked alternative across different weight variations.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
