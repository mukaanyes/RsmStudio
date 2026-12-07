import { Matrix, pseudoInverse, solve } from 'ml-matrix';
// @ts-ignore
import jStat from 'jstat';

export interface ModelResult {
  coefficients: number[];
  termNames: string[];
  rSquared: number;
  adjRSquared: number;
  predictions: number[];
  residuals: number[];
  standardErrors: number[];
  tValues: number[];
  pValues: number[];
  anova: {
    regression: { df: number; ss: number; ms: number; f: number; p: number };
    residual: { df: number; ss: number; ms: number };
    total: { df: number; ss: number };
  };
  optimum: {
    max: { point: number[]; value: number };
    min: { point: number[]; value: number };
  };
  ztzInv: number[][];
  msRes: number;
  dfRes: number;
  leverages: number[];
  studentizedResiduals: number[];
  cooksDistances: number[];
  predictedRSquared: number;
  adequatePrecision: number;
  cvPercent: number;
}

export function getDesignRow(row: number[], k: number): number[] {
  const zRow = [1];
  // Linear
  for (let i = 0; i < k; i++) zRow.push(row[i]);
  // Quadratic
  for (let i = 0; i < k; i++) zRow.push(row[i] * row[i]);
  // Interaction
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      zRow.push(row[i] * row[j]);
    }
  }
  return zRow;
}

export function getIntervals(row: number[], result: ModelResult, alpha: number = 0.05) {
  const k = Math.floor((-3 + Math.sqrt(9 + 8 * (result.coefficients.length - 1))) / 2);
  const z0 = getDesignRow(row, k);
  const z0Mat = Matrix.columnVector(z0);
  const ztzInvMat = new Matrix(result.ztzInv);
  
  const varianceFactor = z0Mat.transpose().mmul(ztzInvMat).mmul(z0Mat).get(0, 0);
  const seMean = Math.sqrt(result.msRes * varianceFactor);
  const sePred = Math.sqrt(result.msRes * (1 + varianceFactor));
  
  const tCrit = Math.abs(jStat.studentt.inv(alpha / 2, result.dfRes));
  
  const pred = predictQuadratic(row, result.coefficients);
  
  return {
    ci: [pred - tCrit * seMean, pred + tCrit * seMean],
    pi: [pred - tCrit * sePred, pred + tCrit * sePred],
    seMean
  };
}

export function fitQuadraticModel(X: number[][], y: number[], factorNames: string[]): ModelResult {
  const n = X.length;
  const k = X[0].length; // number of factors

  const Z = [];
  const termNames = ['Intercept'];

  // Build term names
  for (let i = 0; i < k; i++) termNames.push(factorNames[i]);
  for (let i = 0; i < k; i++) termNames.push(`${factorNames[i]}^2`);
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      termNames.push(`${factorNames[i]}*${factorNames[j]}`);
    }
  }

  // Build design matrix
  for (let r = 0; r < n; r++) {
    const row = X[r];
    const zRow = [1]; // Intercept

    // Linear terms
    for (let i = 0; i < k; i++) zRow.push(row[i]);

    // Quadratic terms
    for (let i = 0; i < k; i++) zRow.push(row[i] * row[i]);

    // Interaction terms
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        zRow.push(row[i] * row[j]);
      }
    }

    Z.push(zRow);
  }

  const ZMatrix = new Matrix(Z);
  const YMatrix = Matrix.columnVector(y);

  const ZT = ZMatrix.transpose();
  const ZTZ = ZT.mmul(ZMatrix);
  const ZTY = ZT.mmul(YMatrix);

  let betaMatrix;
  let ZTZInv;
  try {
    ZTZInv = pseudoInverse(ZTZ);
    betaMatrix = solve(ZTZ, ZTY);
  } catch (e) {
    // Fallback to pseudo-inverse if singular
    ZTZInv = pseudoInverse(ZTZ);
    betaMatrix = ZTZInv.mmul(ZTY);
  }

  const coefficients = betaMatrix.to1DArray();

  // Calculate predictions and R-squared
  const predictionsMatrix = ZMatrix.mmul(betaMatrix);
  const predictions = predictionsMatrix.to1DArray();

  const residuals = y.map((yi, i) => yi - predictions[i]);

  const yMean = y.reduce((a, b) => a + b, 0) / n;
  const ssTot = y.reduce((acc, yi) => acc + Math.pow(yi - yMean, 2), 0);
  const ssRes = residuals.reduce((acc, res) => acc + Math.pow(res, 2), 0);
  const ssReg = ssTot - ssRes;

  const p = coefficients.length - 1; // number of predictors
  const dfReg = p;
  const dfRes = n - p - 1;
  const dfTot = n - 1;

  const msReg = dfReg > 0 ? ssReg / dfReg : 0;
  const msRes = dfRes > 0 ? ssRes / dfRes : 0;
  const fValue = msRes > 0 ? msReg / msRes : 0;
  const pValueF = (dfReg > 0 && dfRes > 0) ? 1 - jStat.centralF.cdf(fValue, dfReg, dfRes) : 1;

  const rSquared = ssTot === 0 ? 0 : 1 - (ssRes / ssTot);
  const adjRSquared = dfRes <= 0 || ssTot === 0 ? 0 : 1 - ((1 - rSquared) * dfTot / dfRes);

  // Standard Errors, t-values, p-values
  const standardErrors = [];
  const tValues = [];
  const pValues = [];

  for (let i = 0; i < coefficients.length; i++) {
    const variance = msRes * ZTZInv.get(i, i);
    const se = variance > 0 ? Math.sqrt(variance) : 0;
    standardErrors.push(se);
    
    const t = se > 0 ? coefficients[i] / se : 0;
    tValues.push(t);
    
    const pVal = dfRes > 0 ? 2 * (1 - jStat.studentt.cdf(Math.abs(t), dfRes)) : 1;
    pValues.push(pVal);
  }

  // Optimization
  const bounds = [];
  for (let i = 0; i < k; i++) {
    const col = X.map(row => row[i]);
    bounds.push({ min: Math.min(...col), max: Math.max(...col) });
  }

  const optimumMax = optimizeQuadratic(coefficients, k, bounds, true);
  const optimumMin = optimizeQuadratic(coefficients, k, bounds, false);

  // Diagnostics: Leverages, Studentized Residuals, Cook's Distance
  const leverages: number[] = [];
  const studentizedResiduals: number[] = [];
  const cooksDistances: number[] = [];

  for (let i = 0; i < n; i++) {
    const zi = ZMatrix.getRowVector(i);
    const hii = zi.mmul(ZTZInv).mmul(zi.transpose()).get(0, 0);
    leverages.push(hii);

    const res = residuals[i];
    // Studentized residual (internally studentized)
    // Prevent division by zero if hii is close to 1
    const studRes = hii < 1 && msRes > 0 ? res / Math.sqrt(msRes * (1 - hii)) : 0;
    studentizedResiduals.push(studRes);

    // Cook's distance
    const d = hii < 1 && msRes > 0 ? (res * res / ((dfReg + 1) * msRes)) * (hii / Math.pow(1 - hii, 2)) : 0;
    cooksDistances.push(d);
  }

  // Predicted R-squared (using PRESS)
  const press = residuals.reduce((acc, res, i) => {
    const hii = leverages[i];
    return acc + Math.pow(res / (1 - hii), 2);
  }, 0);
  const predictedRSquared = ssTot === 0 ? 0 : 1 - (press / ssTot);

  // Adequate Precision
  const maxPred = Math.max(...predictions);
  const minPred = Math.min(...predictions);
  const avgVar = (p + 1) * msRes / n;
  const adequatePrecision = avgVar > 0 ? (maxPred - minPred) / Math.sqrt(avgVar) : 0;

  // CV%
  const cvPercent = yMean !== 0 ? (Math.sqrt(msRes) / yMean) * 100 : 0;

  return {
    coefficients,
    termNames,
    rSquared,
    adjRSquared,
    predictions,
    residuals,
    standardErrors,
    tValues,
    pValues,
    anova: {
      regression: { df: dfReg, ss: ssReg, ms: msReg, f: fValue, p: pValueF },
      residual: { df: dfRes, ss: ssRes, ms: msRes },
      total: { df: dfTot, ss: ssTot }
    },
    optimum: {
      max: optimumMax,
      min: optimumMin
    },
    ztzInv: ZTZInv.to2DArray(),
    msRes: msRes,
    dfRes: dfRes,
    leverages,
    studentizedResiduals,
    cooksDistances,
    predictedRSquared,
    adequatePrecision,
    cvPercent
  };
}

export function predictQuadratic(row: number[], coefficients: number[]): number {
  const p = coefficients.length - 1;
  const k = Math.floor((-3 + Math.sqrt(9 + 8 * p)) / 2);
  let idx = 0;
  let y = coefficients[idx++]; // Intercept

  // Linear
  for (let i = 0; i < k; i++) y += coefficients[idx++] * row[i];

  // Quadratic
  for (let i = 0; i < k; i++) y += coefficients[idx++] * (row[i] * row[i]);

  // Interaction
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      y += coefficients[idx++] * (row[i] * row[j]);
    }
  }

  return y;
}

function optimizeQuadratic(
  coefficients: number[],
  k: number,
  bounds: { min: number; max: number }[],
  maximize: boolean
) {
  let bestPoint = bounds.map(b => (b.min + b.max) / 2);
  let bestValue = predictQuadratic(bestPoint, coefficients);
  
  for (let restart = 0; restart < 100; restart++) {
    let point = bounds.map(b => b.min + Math.random() * (b.max - b.min));
    let lr = 0.01;
    
    for (let step = 0; step < 500; step++) {
      const grad = getGradient(point, coefficients, k);
      let newPoint = point.map((p, i) => {
        let np = p + (maximize ? lr : -lr) * grad[i];
        return Math.max(bounds[i].min, Math.min(bounds[i].max, np));
      });
      
      let newValue = predictQuadratic(newPoint, coefficients);
      if ((maximize && newValue > bestValue) || (!maximize && newValue < bestValue)) {
        bestValue = newValue;
        bestPoint = newPoint;
      }
      point = newPoint;
    }
  }
  
  return { point: bestPoint, value: bestValue };
}

function getGradient(point: number[], coefficients: number[], k: number) {
  const grad = new Array(k).fill(0);
  let idx = 1; // Skip intercept
  
  // Linear
  for (let i = 0; i < k; i++) {
    grad[i] += coefficients[idx++];
  }
  
  // Quadratic
  for (let i = 0; i < k; i++) {
    grad[i] += 2 * coefficients[idx++] * point[i];
  }
  
  // Interaction
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      const coef = coefficients[idx++];
      grad[i] += coef * point[j];
      grad[j] += coef * point[i];
    }
  }
  
  return grad;
}

export interface OptimizationGoal {
  responseName: string;
  type: 'maximize' | 'minimize' | 'target' | 'in-range';
  low: number;
  high: number;
  target?: number;
  weight: number; // Importance/Weighting
}

export function calculateDesirability(value: number, goal: OptimizationGoal): number {
  const { type, low, high, target } = goal;
  
  if (type === 'maximize') {
    if (value <= low) return 0;
    if (value >= high) return 1;
    return Math.pow((value - low) / (high - low), goal.weight);
  } else if (type === 'minimize') {
    if (value <= low) return 1;
    if (value >= high) return 0;
    return Math.pow((high - value) / (high - low), goal.weight);
  } else if (type === 'target' && target !== undefined) {
    if (value <= low || value >= high) return 0;
    if (value === target) return 1;
    if (value < target) {
      return Math.pow((value - low) / (target - low), goal.weight);
    } else {
      return Math.pow((high - value) / (high - target), goal.weight);
    }
  } else if (type === 'in-range') {
    if (value >= low && value <= high) return 1;
    return 0;
  }
  return 0;
}

// Simple LCG for deterministic random numbers during optimization
function seededRandom(seed: number) {
  return function() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export interface Constraint {
  coefficients: number[];
  operator: '<=' | '>=' | '=';
  value: number;
}

export function optimizeMultiObjective(
  models: { coefficients: number[]; goal: OptimizationGoal }[],
  k: number,
  bounds: { min: number; max: number }[],
  constraints: Constraint[] = []
) {
  const rand = seededRandom(42); // Fixed seed for consistency
  let bestPoint = bounds.map(b => (b.min + b.max) / 2);
  
  const satisfiesConstraints = (point: number[]) => {
    for (const c of constraints) {
      const sum = c.coefficients.reduce((acc, coef, i) => acc + coef * point[i], 0);
      if (c.operator === '<=' && sum > c.value + 1e-7) return false;
      if (c.operator === '>=' && sum < c.value - 1e-7) return false;
      if (c.operator === '=' && Math.abs(sum - c.value) > 1e-4) return false;
    }
    return true;
  };

  // Ensure initial bestPoint is feasible if possible
  if (!satisfiesConstraints(bestPoint)) {
    // Try to find a feasible starting point
    for (let i = 0; i < 1000; i++) {
      const p = bounds.map(b => b.min + rand() * (b.max - b.min));
      if (satisfiesConstraints(p)) {
        bestPoint = p;
        break;
      }
    }
  }

  let bestDesirability = -1;

  // Increase restarts and steps for better convergence
  for (let restart = 0; restart < 200; restart++) {
    let point = bounds.map(b => b.min + rand() * (b.max - b.min));
    
    // Skip if initial point is not feasible
    if (!satisfiesConstraints(point)) {
      // Try a few times to find a feasible point for this restart
      let found = false;
      for (let i = 0; i < 50; i++) {
        const p = bounds.map(b => b.min + rand() * (b.max - b.min));
        if (satisfiesConstraints(p)) {
          point = p;
          found = true;
          break;
        }
      }
      if (!found) continue;
    }

    let lr = 0.05;

    for (let step = 0; step < 500; step++) {
      // Calculate overall desirability (geometric mean)
      const individualDesirabilities = models.map(m => {
        const val = predictQuadratic(point, m.coefficients);
        return calculateDesirability(val, m.goal);
      });
      
      const overallDesirability = Math.pow(
        individualDesirabilities.reduce((a, b) => a * b, 1),
        1 / models.length
      );

      if (overallDesirability > bestDesirability) {
        bestDesirability = overallDesirability;
        bestPoint = [...point];
      }

      // Random walk with decaying step size
      let nextPoint = point.map((p, i) => {
        let np = p + (rand() - 0.5) * lr * (bounds[i].max - bounds[i].min);
        return Math.max(bounds[i].min, Math.min(bounds[i].max, np));
      });

      // Check constraints for nextPoint
      if (!satisfiesConstraints(nextPoint)) {
        lr *= 0.95; // Shrink step size faster if we hit a boundary
        continue;
      }

      const nextIndividualDesirabilities = models.map(m => {
        const val = predictQuadratic(nextPoint, m.coefficients);
        return calculateDesirability(val, m.goal);
      });
      
      const nextOverallDesirability = Math.pow(
        nextIndividualDesirabilities.reduce((a, b) => a * b, 1),
        1 / models.length
      );

      if (nextOverallDesirability > overallDesirability) {
        point = nextPoint;
      } else {
        lr *= 0.98;
      }
    }
  }

  const finalResponses = models.map(m => predictQuadratic(bestPoint, m.coefficients));

  return {
    point: bestPoint,
    desirability: bestDesirability,
    responses: finalResponses
  };
}

