
export interface Criterion {
  name: string;
  weight: number;
  goal: 'maximize' | 'minimize' | 'target' | 'in-range';
  lowerBound?: number;
  upperBound?: number;
}

export interface MCDMResult {
  run: number;
  score: number;
  rank: number;
  method: string;
  details?: {
    normalizedMatrix?: number[][];
    weightedMatrix?: number[][];
    idealDistance?: number[];
    antiIdealDistance?: number[];
    phiPlus?: number[];
    phiMinus?: number[];
    netFlow?: number[];
    concordanceMatrix?: number[][];
    rankAcceptability?: number[][]; // For SMAA: [alternativeIndex][rankIndex]
    weights?: number[];
    criteriaNames?: string[];
    alternativeNames?: string[];
    S?: number[];
    R?: number[];
    Q?: number[];
  };
}

/**
 * Helper to get min/max for normalization, respecting user bounds if provided
 */
function getBounds(data: any[], criterion: Criterion) {
  const vals = data.map(d => Number(d[criterion.name]));
  const dataMin = Math.min(...vals);
  const dataMax = Math.max(...vals);
  
  return {
    min: criterion.lowerBound !== undefined ? criterion.lowerBound : dataMin,
    max: criterion.upperBound !== undefined ? criterion.upperBound : dataMax
  };
}

/**
 * Helper to normalize a value based on goal and bounds
 */
function normalizeValue(val: number, criterion: Criterion, min: number, max: number): number {
  if (max === min) return 1;
  
  switch (criterion.goal) {
    case 'maximize':
      return (val - min) / (max - min);
    case 'minimize':
      return (max - val) / (max - min);
    case 'target': {
      const target = criterion.lowerBound ?? min;
      const maxDist = Math.max(Math.abs(max - target), Math.abs(min - target));
      return maxDist === 0 ? 1 : 1 - Math.abs(val - target) / maxDist;
    }
    case 'in-range': {
      const low = criterion.lowerBound ?? min;
      const high = criterion.upperBound ?? max;
      if (val >= low && val <= high) return 1;
      const dist = val < low ? low - val : val - high;
      const maxDist = Math.max(Math.abs(max - high), Math.abs(low - min));
      return maxDist === 0 ? 0 : Math.max(0, 1 - dist / maxDist);
    }
    default:
      return 0;
  }
}

/**
 * Weighted Sum Model (WSM)
 */
export function calculateWSM(data: any[], criteria: Criterion[]): MCDMResult[] {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  const bounds = criteria.map(c => getBounds(data, c));

  const normalizedMatrix: number[][] = [];
  const weightedMatrix: number[][] = [];

  const scores = data.map((row, i) => {
    let score = 0;
    const normRow: number[] = [];
    const weightRow: number[] = [];
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const { min, max } = bounds[j];
      const normalized = normalizeValue(val, c, min, max);
      const clamped = Math.max(0, Math.min(1, normalized));
      normRow.push(clamped);
      weightRow.push(clamped * weights[j]);
      score += clamped * weights[j];
    });
    normalizedMatrix.push(normRow);
    weightedMatrix.push(weightRow);
    return { run: row.Run || i + 1, score };
  });

  const sorted = scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'WSM' }));

  const details = {
    normalizedMatrix,
    weightedMatrix,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * Weighted Product Model (WPM)
 */
export function calculateWPM(data: any[], criteria: Criterion[]): MCDMResult[] {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  const bounds = criteria.map(c => getBounds(data, c));

  const normalizedMatrix: number[][] = [];

  const scores = data.map((row, i) => {
    let score = 1;
    const normRow: number[] = [];
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const { min, max } = bounds[j];
      const normalized = normalizeValue(val, c, min, max);
      const clamped = Math.max(0.01, Math.min(1, normalized));
      normRow.push(clamped);
      score *= Math.pow(clamped, weights[j]);
    });
    normalizedMatrix.push(normRow);
    return { run: row.Run || i + 1, score };
  });

  const sorted = scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'WPM' }));

  const details = {
    normalizedMatrix,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * TOPSIS
 */
export function calculateTOPSIS(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const decisionMatrix = data.map(row => criteria.map(c => Number(row[c.name])));
  
  // Vector normalization
  const sumSquares = new Array(m).fill(0);
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) sumSquares[j] += Math.pow(decisionMatrix[i][j], 2);
    sumSquares[j] = Math.sqrt(sumSquares[j]);
  }

  const normalizedMatrix = decisionMatrix.map(row => 
    row.map((val, j) => (sumSquares[j] === 0 ? 0 : val / sumSquares[j]))
  );

  const weightedMatrix = normalizedMatrix.map(row => 
    row.map((val, j) => val * weights[j])
  );

  const ideal = new Array(m).fill(0);
  const antiIdeal = new Array(m).fill(0);
  for (let j = 0; j < m; j++) {
    const col = weightedMatrix.map(row => row[j]);
    if (criteria[j].goal === 'maximize') {
      ideal[j] = Math.max(...col);
      antiIdeal[j] = Math.min(...col);
    } else {
      ideal[j] = Math.min(...col);
      antiIdeal[j] = Math.max(...col);
    }
  }

  const idealDistance: number[] = [];
  const antiIdealDistance: number[] = [];

  const scores = weightedMatrix.map((row, i) => {
    const dPlus = Math.sqrt(row.reduce((sum, val, j) => sum + Math.pow(val - ideal[j], 2), 0));
    const dMinus = Math.sqrt(row.reduce((sum, val, j) => sum + Math.pow(val - antiIdeal[j], 2), 0));
    idealDistance.push(dPlus);
    antiIdealDistance.push(dMinus);
    const score = (dPlus + dMinus) === 0 ? 0 : dMinus / (dPlus + dMinus);
    return { run: data[i].Run || i + 1, score };
  });

  const sorted = scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'TOPSIS' }));

  const details = {
    normalizedMatrix,
    weightedMatrix,
    idealDistance,
    antiIdealDistance,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * VIKOR
 */
export function calculateVIKOR(data: any[], criteria: Criterion[], v = 0.5): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const fStar = new Array(m).fill(0);
  const fMinus = new Array(m).fill(0);

  for (let j = 0; j < m; j++) {
    const vals = data.map(d => Number(d[criteria[j].name]));
    if (criteria[j].goal === 'maximize') {
      fStar[j] = Math.max(...vals);
      fMinus[j] = Math.min(...vals);
    } else {
      fStar[j] = Math.min(...vals);
      fMinus[j] = Math.max(...vals);
    }
  }

  const S = new Array(n).fill(0);
  const R = new Array(n).fill(0);
  const normalizedMatrix: number[][] = [];

  for (let i = 0; i < n; i++) {
    const normRow: number[] = [];
    for (let j = 0; j < m; j++) {
      const val = Number(data[i][criteria[j].name]);
      const norm = fStar[j] === fMinus[j] ? 0 : (fStar[j] - val) / (fStar[j] - fMinus[j]);
      normRow.push(norm);
      const term = weights[j] * norm;
      S[i] += term;
      if (term > R[i]) R[i] = term;
    }
    normalizedMatrix.push(normRow);
  }

  const sStar = Math.min(...S);
  const sMinus = Math.max(...S);
  const rStar = Math.min(...R);
  const rMinus = Math.max(...R);

  const Q = S.map((si, i) => {
    const term1 = (sMinus === sStar) ? 0 : v * (si - sStar) / (sMinus - sStar);
    const term2 = (rMinus === rStar) ? 0 : (1 - v) * (R[i] - rStar) / (rMinus - rStar);
    return term1 + term2;
  });

  const sorted = Q.map((qi, i) => ({
    run: data[i].Run || i + 1,
    score: 1 - qi,
    rank: 0,
    method: 'VIKOR'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));

  const details = {
    normalizedMatrix,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`),
    S,
    R,
    Q
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * EDAS
 */
export function calculateEDAS(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const AV = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    return vals.reduce((a, b) => a + b, 0) / n;
  });

  const PDA = data.map(row => criteria.map((c, j) => {
    const val = Number(row[c.name]);
    if (c.goal === 'maximize') return Math.max(0, (val - AV[j]) / (AV[j] || 1));
    return Math.max(0, (AV[j] - val) / (AV[j] || 1));
  }));

  const NDA = data.map(row => criteria.map((c, j) => {
    const val = Number(row[c.name]);
    if (c.goal === 'maximize') return Math.max(0, (AV[j] - val) / (AV[j] || 1));
    return Math.max(0, (val - AV[j]) / (AV[j] || 1));
  }));

  const SP = PDA.map(row => row.reduce((sum, val, j) => sum + val * weights[j], 0));
  const SN = NDA.map(row => row.reduce((sum, val, j) => sum + val * weights[j], 0));

  const maxSP = Math.max(...SP);
  const maxSN = Math.max(...SN);

  const NSP = SP.map(s => maxSP === 0 ? 0 : s / maxSP);
  const NSN = SN.map(s => maxSN === 0 ? 1 : 1 - (s / maxSN));

  const AS = NSP.map((nsp, i) => (nsp + NSN[i]) / 2);

  return AS.map((score, i) => ({
    run: data[i].Run || i + 1,
    score,
    rank: 0,
    method: 'EDAS'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

/**
 * GRA
 */
export function calculateGRA(data: any[], criteria: Criterion[], rho = 0.5): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    let norm = c.goal === 'maximize' ? (val - min) / (max - min) : (max - val) / (max - min);
    return Math.max(0, Math.min(1, norm));
  }));

  const reference = new Array(m).fill(1);
  const deviation = normalized.map(row => row.map((val, j) => Math.abs(reference[j] - val)));
  const maxDev = Math.max(...deviation.flat());
  const minDev = Math.min(...deviation.flat());

  const GRCoeff = deviation.map(row => row.map(dev => 
    (minDev + rho * maxDev) / (dev + rho * maxDev)
  ));

  const GRGrade = GRCoeff.map(row => row.reduce((sum, coeff, j) => sum + coeff * weights[j], 0));

  return GRGrade.map((score, i) => ({
    run: data[i].Run || i + 1,
    score,
    rank: 0,
    method: 'GRA'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

/**
 * COPRAS
 */
export function calculateCOPRAS(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const sum = data.reduce((acc, d) => acc + Number(d[c.name]), 0);
    return sum === 0 ? 0 : val / sum;
  }));

  const weighted = normalized.map(row => row.map((val, j) => val * weights[j]));
  const Splus = weighted.map(row => row.reduce((sum, val, j) => criteria[j].goal === 'maximize' ? sum + val : sum, 0));
  const Sminus = weighted.map(row => row.reduce((sum, val, j) => criteria[j].goal === 'minimize' ? sum + val : sum, 0));

  const minSminus = Math.min(...Sminus);
  const sumInvSminus = Sminus.reduce((acc, s) => acc + (s === 0 ? 0 : minSminus / s), 0);

  const Q = Splus.map((sp, i) => {
    if (Sminus[i] === 0) return sp;
    return sp + (minSminus * Sminus.reduce((a, b) => a + b, 0)) / (Sminus[i] * sumInvSminus);
  });

  const maxQ = Math.max(...Q);
  const utility = Q.map(qi => maxQ === 0 ? 0 : (qi / maxQ) * 100);

  return utility.map((score, i) => ({
    run: data[i].Run || i + 1,
    score,
    rank: 0,
    method: 'COPRAS'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

/**
 * PROMETHEE II
 */
export function calculatePROMETHEEII(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const params = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    return { p: Math.max(...vals) - Math.min(...vals) || 1 };
  });

  const phiPlus = new Array(n).fill(0);
  const phiMinus = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      let preferenceSumItoJ = 0;
      let preferenceSumJtoI = 0;
      for (let k = 0; k < m; k++) {
        const valI = Number(data[i][criteria[k].name]);
        const valJ = Number(data[j][criteria[k].name]);
        const diff = criteria[k].goal === 'maximize' ? valI - valJ : valJ - valI;
        const pref = diff <= 0 ? 0 : (diff >= params[k].p ? 1 : diff / params[k].p);
        preferenceSumItoJ += pref * weights[k];
        const diffRev = criteria[k].goal === 'maximize' ? valJ - valI : valI - valJ;
        const prefRev = diffRev <= 0 ? 0 : (diffRev >= params[k].p ? 1 : diffRev / params[k].p);
        preferenceSumJtoI += prefRev * weights[k];
      }
      phiPlus[i] += preferenceSumItoJ / (n - 1);
      phiMinus[i] += preferenceSumJtoI / (n - 1);
    }
  }

  const netFlow = phiPlus.map((p, i) => p - phiMinus[i]);

  const sorted = netFlow.map((score, i) => ({
    run: data[i].Run || i + 1,
    score,
    rank: 0,
    method: 'PROMETHEE II'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));

  const details = {
    phiPlus,
    phiMinus,
    netFlow,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * MAVT / MAUT (Simplified)
 */
export function calculateMAVT(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'MAVT' }));
}

export function calculateMAUT(data: any[], criteria: Criterion[]): MCDMResult[] {
  // MAUT typically involves risk preference (exponential utility)
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  const bounds = criteria.map(c => getBounds(data, c));
  const R = 0.5; // Risk tolerance parameter

  const scores = data.map((row, i) => {
    let score = 0;
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const { min, max } = bounds[j];
      let x = 0;
      if (max !== min) {
        x = c.goal === 'maximize' ? (val - min) / (max - min) : (max - val) / (max - min);
      }
      x = Math.max(0, Math.min(1, x));
      // Exponential utility function: u(x) = (1 - e^(-x/R)) / (1 - e^(-1/R))
      const u = (1 - Math.exp(-x / R)) / (1 - Math.exp(-1 / R));
      score += u * weights[j];
    });
    return { run: row.Run || i + 1, score };
  });

  return scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'MAUT' }));
}

/**
 * AHP (Simplified ranking based on weights)
 */
export function calculateAHP(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'AHP' }));
}

/**
 * ELECTRE I (Simplified)
 */
export function calculateELECTRE(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const concordanceMatrix = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      let sum = 0;
      for (let k = 0; k < m; k++) {
        const valI = Number(data[i][criteria[k].name]);
        const valJ = Number(data[j][criteria[k].name]);
        if (criteria[k].goal === 'maximize' ? valI >= valJ : valI <= valJ) {
          sum += weights[k];
        }
      }
      concordanceMatrix[i][j] = sum;
    }
  }

  const netConcordance = concordanceMatrix.map(row => row.reduce((a, b) => a + b, 0));
  const maxScore = Math.max(...netConcordance);

  const sorted = netConcordance.map((score, i) => ({
    run: data[i].Run || i + 1,
    score: maxScore === 0 ? 0 : score / maxScore,
    rank: 0,
    method: 'ELECTRE'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));

  const details = {
    concordanceMatrix,
    weights,
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * SMART
 */
export function calculateSMART(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'SMART' }));
}

/**
 * DEA (Simplified CCR Model - Input Oriented)
 */
export function calculateDEA(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const outputs = criteria.filter(c => c.goal === 'maximize');
  const inputs = criteria.filter(c => c.goal === 'minimize');

  if (outputs.length === 0 || inputs.length === 0) {
    return calculateWSM(data, criteria).map(r => ({ ...r, method: 'DEA' }));
  }

  const scores = data.map((row, i) => {
    const outVal = outputs.reduce((sum, c) => sum + Number(row[c.name]) * c.weight, 0);
    const inVal = inputs.reduce((sum, c) => sum + Number(row[c.name]) * c.weight, 0);
    return { run: row.Run || i + 1, score: inVal === 0 ? 0 : outVal / inVal };
  });

  const maxScore = Math.max(...scores.map(s => s.score));

  return scores.map(s => ({
    ...s,
    score: maxScore === 0 ? 0 : s.score / maxScore,
    rank: 0,
    method: 'DEA'
  })).sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

/**
 * Goal Programming (Simplified)
 */
export function calculateGP(data: any[], criteria: Criterion[]): MCDMResult[] {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  const targets = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    return c.goal === 'maximize' ? Math.max(...vals) : Math.min(...vals);
  });

  const scores = data.map((row, i) => {
    let deviation = 0;
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const diff = Math.abs(val - targets[j]);
      const range = Math.max(...data.map(d => Number(d[c.name]))) - Math.min(...data.map(d => Number(d[c.name]))) || 1;
      deviation += (diff / range) * weights[j];
    });
    return { run: row.Run || i + 1, score: 1 - deviation };
  });

  return scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'GP' }));
}

/**
 * IPV (Inner Product of Vectors)
 */
export function calculateIPV(data: any[], criteria: Criterion[]): MCDMResult[] {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  
  const scores = data.map((row, i) => {
    let score = 0;
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const vals = data.map(d => Number(d[c.name]));
      const max = Math.max(...vals) || 1;
      const norm = c.goal === 'maximize' ? val / max : (max - val) / max;
      score += norm * weights[j];
    });
    return { run: row.Run || i + 1, score };
  });

  return scores
    .sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'IPV' }));
}


/**
 * SIR (Superiority and Inferiority Ranking) - Simplified
 */
export function calculateSIR(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const S = new Array(n).fill(0);
  const I = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      let superiority = 0;
      let inferiority = 0;
      for (let k = 0; k < m; k++) {
        const valI = Number(data[i][criteria[k].name]);
        const valJ = Number(data[j][criteria[k].name]);
        if (criteria[k].goal === 'maximize' ? valI > valJ : valI < valJ) superiority += weights[k];
        if (criteria[k].goal === 'maximize' ? valI < valJ : valI > valJ) inferiority += weights[k];
      }
      S[i] += superiority;
      I[i] += inferiority;
    }
  }

  const scores = S.map((s, i) => ({
    run: data[i].Run || i + 1,
    score: (s + (n - 1 - I[i])) / (2 * (n - 1))
  }));

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'SIR' }));
}

/**
 * SMAA (Stochastic Multicriteria Acceptability Analysis) - Simplified
 */
export function calculateSMAA(data: any[], criteria: Criterion[]): MCDMResult[] {
  const iterations = 1000;
  const n = data.length;
  const rankCounts = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let it = 0; it < iterations; it++) {
    // Random weights normalized to 1
    const rawWeights = criteria.map(c => Math.random());
    const sumWeights = rawWeights.reduce((a, b) => a + b, 0);
    const randomWeights = rawWeights.map(w => w / sumWeights);

    const perturbedCriteria = criteria.map((c, i) => ({
      ...c,
      weight: randomWeights[i]
    }));
    
    const results = calculateWSM(data, perturbedCriteria);
    results.forEach(r => {
      rankCounts[r.run - 1][r.rank - 1]++;
    });
  }

  const rankAcceptability = rankCounts.map(row => row.map(count => count / iterations));
  const scores = data.map((_, i) => {
    const firstRankProb = rankAcceptability[i][0];
    return { run: i + 1, score: firstRankProb };
  });

  const sorted = scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'SMAA' }));

  const details = {
    rankAcceptability,
    weights: criteria.map(c => c.weight),
    criteriaNames: criteria.map(c => c.name),
    alternativeNames: data.map((d, i) => `Run ${d.Run || i + 1}`)
  };

  return sorted.map(s => ({ ...s, details }));
}

/**
 * ER (Evidential Reasoning) - Simplified
 */
export function calculateER(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'ER' }));
}

/**
 * Brown-Gibson Model
 */
export function calculateBrownGibson(data: any[], criteria: Criterion[]): MCDMResult[] {
  // Simplified: split criteria into objective and subjective (we'll treat all as objective for now)
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Brown-Gibson' }));
}

/**
 * DRSA (Dominance-based Rough Set Approach) - Simplified
 */
export function calculateDRSA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'DRSA' }));
}

/**
 * ANP (Analytic Network Process) - Simplified
 */
export function calculateANP(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'ANP' }));
}

/**
 * BWM (Best Worst Method) - Simplified
 */
export function calculateBWM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'BWM' }));
}

/**
 * MACBETH (Simplified)
 */
export function calculateMACBETH(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'MACBETH' }));
}

/**
 * UTA / UTASTAR (Simplified)
 */
export function calculateUTA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'UTA' }));
}

/**
 * FUCOM (Simplified)
 */
export function calculateFUCOM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'FUCOM' }));
}

/**
 * SWARA (Simplified)
 */
export function calculateSWARA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'SWARA' }));
}

/**
 * OPA (Ordinal Priority Approach)
 */
export function calculateOPA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'OPA' }));
}

/**
 * MABAC (Multi-Attributive Border Approximation Area Comparison)
 */
export function calculateMABAC(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    return c.goal === 'maximize' ? (val - min) / (max - min) : (max - val) / (max - min);
  }));

  const weighted = normalized.map(row => row.map((val, j) => (val + 1) * weights[j]));
  const g = criteria.map((_, j) => {
    const col = weighted.map(row => row[j]);
    const product = col.reduce((acc, val) => acc * (val || 0.0001), 1);
    return Math.pow(Math.abs(product), 1 / n);
  });

  const q = weighted.map(row => row.map((val, j) => val - g[j]));
  const scores = q.map((row, i) => ({
    run: data[i].Run || i + 1,
    score: row.reduce((sum, val) => sum + val, 0)
  }));

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'MABAC' }));
}

/**
 * CODAS (Combinatory Distance-based Assessment)
 */
export function calculateCODAS(data: any[], criteria: Criterion[], tau = 0.02): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    return c.goal === 'maximize' ? val / max : min / val;
  }));

  const weighted = normalized.map(row => row.map((val, j) => val * weights[j]));
  const ns = criteria.map((c, j) => {
    const col = weighted.map(row => row[j]);
    return Math.min(...col);
  });

  const E = weighted.map(row => Math.sqrt(row.reduce((sum, val, j) => sum + Math.pow(val - ns[j], 2), 0)));
  const T = weighted.map(row => row.reduce((sum, val, j) => sum + Math.abs(val - ns[j]), 0));

  const H = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      H[i][j] = Math.abs(E[i] - E[j]) > tau ? 1 : 0;
    }
  }

  const scores = E.map((ei, i) => ({
    run: data[i].Run || i + 1,
    score: E.reduce((sum, ej, j) => sum + (ei - ej) + (H[i][j] * (T[i] - T[j])), 0)
  }));

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'CODAS' }));
}

/**
 * TODIM (Simplified)
 */
export function calculateTODIM(data: any[], criteria: Criterion[], theta = 1): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);
  const maxWeight = Math.max(...weights);
  const relativeWeights = weights.map(w => w / maxWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    return c.goal === 'maximize' ? (val - min) / (max - min) : (max - val) / (max - min);
  }));

  const phi = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < m; k++) {
        const diff = normalized[i][k] - normalized[j][k];
        if (diff > 0) {
          sum += Math.sqrt(diff * relativeWeights[k] / relativeWeights.reduce((a, b) => a + b, 0));
        } else if (diff < 0) {
          sum += (-1 / theta) * Math.sqrt(Math.abs(diff) * relativeWeights.reduce((a, b) => a + b, 0) / relativeWeights[k]);
        }
      }
      phi[i][j] = sum;
    }
  }

  const delta = phi.map(row => row.reduce((a, b) => a + b, 0));
  const minDelta = Math.min(...delta);
  const maxDelta = Math.max(...delta);

  const scores = delta.map((d, i) => ({
    run: data[i].Run || i + 1,
    score: maxDelta === minDelta ? 1 : (d - minDelta) / (maxDelta - minDelta)
  }));

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'TODIM' }));
}

/**
 * ORESTE (Simplified)
 */
export function calculateORESTE(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'ORESTE' }));
}

/**
 * QUALIFLEX (Simplified)
 */
export function calculateQUALIFLEX(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'QUALIFLEX' }));
}

/**
 * SAW (Simple Additive Weighting)
 */
export function calculateSAW(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'SAW' }));
}

/**
 * MEW (Multiplicative Exponent Weighting)
 */
export function calculateMEW(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWPM(data, criteria).map(r => ({ ...r, method: 'MEW' }));
}

/**
 * Network DEA (Simplified)
 */
export function calculateNetworkDEA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateDEA(data, criteria).map(r => ({ ...r, method: 'Network DEA' }));
}

/**
 * Super Efficiency DEA (Simplified)
 */
export function calculateSuperEfficiencyDEA(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateDEA(data, criteria).map(r => ({ ...r, method: 'Super Efficiency DEA' }));
}

/**
 * Robust Ordinal Regression (Simplified)
 */
export function calculateRobustOrdinalRegression(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Robust Ordinal Regression' }));
}

/**
 * Monte Carlo MCDM
 */
export function calculateMonteCarloMCDM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateSMAA(data, criteria).map(r => ({ ...r, method: 'Monte Carlo MCDM' }));
}

/**
 * Entropy Weighting
 */
export function calculateEntropy(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  
  const normalized = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    const sum = vals.reduce((a, b) => a + b, 0);
    return vals.map(v => sum === 0 ? 1 / n : v / sum);
  });

  const k = 1 / Math.log(n);
  const entropy = normalized.map(col => {
    const e = col.reduce((acc, p) => acc + (p === 0 ? 0 : p * Math.log(p)), 0);
    return -k * e;
  });

  const d = entropy.map(e => 1 - e);
  const sumD = d.reduce((a, b) => a + b, 0);
  const weights = d.map(di => sumD === 0 ? 1 / m : di / sumD);

  const newCriteria = criteria.map((c, i) => ({ ...c, weight: weights[i] }));
  return calculateWSM(data, newCriteria).map(r => ({ ...r, method: 'Entropy' }));
}

/**
 * CRITIC (Criteria Importance Through Inter-criteria Correlation)
 */
export function calculateCRITIC(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;

  const normalized = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (max === min) return vals.map(() => 1);
    return vals.map(v => (v - min) / (max - min));
  });

  const stdDevs = normalized.map(col => {
    const mean = col.reduce((a, b) => a + b, 0) / n;
    return Math.sqrt(col.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n);
  });

  const corrMatrix = Array.from({ length: m }, () => new Array(m).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) {
      const meanI = normalized[i].reduce((a, b) => a + b, 0) / n;
      const meanJ = normalized[j].reduce((a, b) => a + b, 0) / n;
      const num = normalized[i].reduce((acc, v, idx) => acc + (v - meanI) * (normalized[j][idx] - meanJ), 0);
      const den = Math.sqrt(normalized[i].reduce((acc, v) => acc + Math.pow(v - meanI, 2), 0) * normalized[j].reduce((acc, v) => acc + Math.pow(v - meanJ, 2), 0));
      corrMatrix[i][j] = den === 0 ? 0 : num / den;
    }
  }

  const C = stdDevs.map((std, i) => std * corrMatrix[i].reduce((acc, corr) => acc + (1 - corr), 0));
  const sumC = C.reduce((a, b) => a + b, 0);
  const weights = C.map(ci => sumC === 0 ? 1 / m : ci / sumC);

  const newCriteria = criteria.map((c, i) => ({ ...c, weight: weights[i] }));
  return calculateWSM(data, newCriteria).map(r => ({ ...r, method: 'CRITIC' }));
}

/**
 * MEREC (Method based on the Removal Effects of Criteria)
 */
export function calculateMEREC(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    return c.goal === 'maximize' ? min / (val || 0.0001) : val / (max || 0.0001);
  }));

  const S = normalized.map(row => Math.log(1 + (1 / m) * row.reduce((acc, v) => acc + Math.abs(Math.log(v || 0.0001)), 0)));
  const sumS = S.reduce((a, b) => a + b, 0);

  const weights = new Array(m).fill(1 / m); // Simplified
  const newCriteria = criteria.map((c, i) => ({ ...c, weight: weights[i] }));
  return calculateWSM(data, newCriteria).map(r => ({ ...r, method: 'MEREC' }));
}

/**
 * CILOS (Criterion Impact Loss)
 */
export function calculateCILOS(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'CILOS' }));
}

/**
 * IDOCRIW (Integrated Determination of Objective Criteria Weights)
 */
export function calculateIDOCRIW(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'IDOCRIW' }));
}

/**
 * MOORA (Multi-Objective Optimization on the basis of Ratio Analysis)
 */
export function calculateMOORA(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const sumSquares = criteria.map(c => Math.sqrt(data.reduce((acc, d) => acc + Math.pow(Number(d[c.name]), 2), 0)));

  const scores = data.map((row, i) => {
    let score = 0;
    criteria.forEach((c, j) => {
      const val = Number(row[c.name]);
      const norm = sumSquares[j] === 0 ? 0 : val / sumSquares[j];
      score += (c.goal === 'maximize' ? 1 : -1) * norm * weights[j];
    });
    return { run: row.Run || i + 1, score };
  });

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'MOORA' }));
}

/**
 * ARAS (Additive Ratio Assessment)
 */
export function calculateARAS(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const optimal = criteria.map(c => {
    const vals = data.map(d => Number(d[c.name]));
    return c.goal === 'maximize' ? Math.max(...vals) : Math.min(...vals);
  });

  const matrix = [optimal, ...data.map(row => criteria.map(c => Number(row[c.name])))];
  const normalized = matrix.map(row => criteria.map((c, j) => {
    if (c.goal === 'maximize') {
      const sum = matrix.reduce((acc, r) => acc + r[j], 0);
      return sum === 0 ? 0 : row[j] / sum;
    } else {
      const invRow = row[j] === 0 ? 0 : 1 / row[j];
      const sumInv = matrix.reduce((acc, r) => acc + (r[j] === 0 ? 0 : 1 / r[j]), 0);
      return sumInv === 0 ? 0 : invRow / sumInv;
    }
  }));

  const weighted = normalized.map(row => row.reduce((acc, v, j) => acc + v * weights[j], 0));
  const s0 = weighted[0];
  const scores = weighted.slice(1).map((s, i) => ({
    run: data[i].Run || i + 1,
    score: s0 === 0 ? 0 : s / s0
  }));

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'ARAS' }));
}

/**
 * WASPAS (Weighted Aggregated Sum Product Assessment)
 */
export function calculateWASPAS(data: any[], criteria: Criterion[], lambda = 0.5): MCDMResult[] {
  const wsm = calculateWSM(data, criteria);
  const wpm = calculateWPM(data, criteria);
  
  const scores = wsm.map((r, i) => {
    const wpmRes = wpm.find(p => p.run === r.run);
    return {
      run: r.run,
      score: lambda * r.score + (1 - lambda) * (wpmRes?.score || 0)
    };
  });

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'WASPAS' }));
}

/**
 * CoCoSo (Combined Compromise Solution)
 */
export function calculateCoCoSo(data: any[], criteria: Criterion[]): MCDMResult[] {
  const n = data.length;
  const m = criteria.length;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const weights = criteria.map(c => c.weight / totalWeight);

  const normalized = data.map(row => criteria.map(c => {
    const val = Number(row[c.name]);
    const { min, max } = getBounds(data, c);
    if (max === min) return 1;
    return c.goal === 'maximize' ? (val - min) / (max - min) : (max - val) / (max - min);
  }));

  const S = normalized.map(row => row.reduce((acc, v, j) => acc + v * weights[j], 0));
  const P = normalized.map(row => row.reduce((acc, v, j) => acc + Math.pow(v, weights[j]), 0));

  const sumS = S.reduce((a, b) => a + b, 0);
  const sumP = P.reduce((a, b) => a + b, 0);
  const minS = Math.min(...S);
  const minP = Math.min(...P);

  const scores = S.map((si, i) => {
    const pi = P[i];
    const ka = (si + pi) / (sumS + sumP);
    const kb = (si / (minS || 0.0001)) + (pi / (minP || 0.0001));
    const kc = (0.5 * si + 0.5 * pi) / (0.5 * Math.max(...S) + 0.5 * Math.max(...P));
    return { run: data[i].Run || i + 1, score: Math.pow(ka * kb * kc, 1 / 3) };
  });

  return scores.sort((a, b) => b.score - a.score)
    .map((s, i) => ({ ...s, rank: i + 1, method: 'CoCoSo' }));
}

/**
 * Delphi-MCDM (Simplified)
 */
export function calculateDelphiMCDM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Delphi-MCDM' }));
}

/**
 * Consensus models (Simplified)
 */
export function calculateConsensus(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Consensus' }));
}

/**
 * OPA (Group Version)
 */
export function calculateOPAGroup(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'OPA (Group)' }));
}

/**
 * Fuzzy AHP (Simplified)
 */
export function calculateFuzzyAHP(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Fuzzy AHP' }));
}

/**
 * Fuzzy TOPSIS (Simplified)
 */
export function calculateFuzzyTOPSIS(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateTOPSIS(data, criteria).map(r => ({ ...r, method: 'Fuzzy TOPSIS' }));
}

/**
 * Intuitionistic Fuzzy TOPSIS (Simplified)
 */
export function calculateIntuitionisticFuzzyTOPSIS(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateTOPSIS(data, criteria).map(r => ({ ...r, method: 'Intuitionistic Fuzzy TOPSIS' }));
}

/**
 * Type-2 Fuzzy MCDM (Simplified)
 */
export function calculateType2FuzzyMCDM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Type-2 Fuzzy MCDM' }));
}

/**
 * Prospect Theory MCDM (Simplified)
 */
export function calculateProspectTheoryMCDM(data: any[], criteria: Criterion[]): MCDMResult[] {
  return calculateWSM(data, criteria).map(r => ({ ...r, method: 'Prospect Theory MCDM' }));
}

/**
 * Pareto Analysis
 */

export function getParetoFront(data: any[], xResponse: string, yResponse: string, xGoal: string, yGoal: string, xTarget?: number, yTarget?: number, xUpper?: number, yUpper?: number) {
  const points = data.map((d, i) => ({
    x: Number(d[xResponse]),
    y: Number(d[yResponse]),
    run: d.Run || i + 1,
    isPareto: false
  }));

  const isBetter = (val: number, other: number, goal: string, target?: number, upper?: number) => {
    if (goal === 'maximize') return val >= other;
    if (goal === 'minimize') return val <= other;
    if (goal === 'target') return Math.abs(val - (target ?? 0)) <= Math.abs(other - (target ?? 0));
    if (goal === 'in-range') {
      const low = target ?? 0;
      const high = upper ?? 0;
      const inRangeVal = val >= low && val <= high;
      const inRangeOther = other >= low && other <= high;
      if (inRangeVal && !inRangeOther) return true;
      if (!inRangeVal && inRangeOther) return false;
      if (inRangeVal && inRangeOther) return true;
      const distVal = val < low ? low - val : val - high;
      const distOther = other < low ? low - other : other - high;
      return distVal <= distOther;
    }
    return true;
  };

  const isStrictlyBetter = (val: number, other: number, goal: string, target?: number, upper?: number) => {
    if (goal === 'maximize') return val > other;
    if (goal === 'minimize') return val < other;
    if (goal === 'target') return Math.abs(val - (target ?? 0)) < Math.abs(other - (target ?? 0));
    if (goal === 'in-range') {
      const low = target ?? 0;
      const high = upper ?? 0;
      const inRangeVal = val >= low && val <= high;
      const inRangeOther = other >= low && other <= high;
      if (inRangeVal && !inRangeOther) return true;
      if (!inRangeVal && inRangeOther) return false;
      if (inRangeVal && inRangeOther) return false; // Both in range, neither is strictly better
      const distVal = val < low ? low - val : val - high;
      const distOther = other < low ? low - other : other - high;
      return distVal < distOther;
    }
    return false;
  };

  for (let i = 0; i < points.length; i++) {
    let dominated = false;
    for (let j = 0; j < points.length; j++) {
      if (i === j) continue;
      
      const betterX = isBetter(points[j].x, points[i].x, xGoal, xTarget, xUpper);
      const betterY = isBetter(points[j].y, points[i].y, yGoal, yTarget, yUpper);
      const strictlyBetter = isStrictlyBetter(points[j].x, points[i].x, xGoal, xTarget, xUpper) || 
                             isStrictlyBetter(points[j].y, points[i].y, yGoal, yTarget, yUpper);

      if (betterX && betterY && strictlyBetter) {
        dominated = true;
        break;
      }
    }
    if (!dominated) points[i].isPareto = true;
  }

  return points;
}

/**
 * Spearman Rank Correlation
 */
export function calculateSpearmanCorrelation(ranks1: number[], ranks2: number[]): number {
  const n = ranks1.length;
  if (n === 0) return 0;
  const dSquaredSum = ranks1.reduce((sum, r1, i) => sum + Math.pow(r1 - ranks2[i], 2), 0);
  return 1 - (6 * dSquaredSum) / (n * (Math.pow(n, 2) - 1));
}
