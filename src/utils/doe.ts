export interface FactorSettings {
  name: string;
  type: 'continuous' | 'categorical';
  low: number | string;
  high: number | string;
}

export interface DesignPoint {
  [key: string]: number | string;
}

// Generate full factorial 2^k
function generateFactorial(k: number): number[][] {
  const n = Math.pow(2, k);
  const points = [];
  for (let i = 0; i < n; i++) {
    const point = [];
    for (let j = 0; j < k; j++) {
      // Use bitwise operations to get -1 or 1
      const val = (i & (1 << j)) ? 1 : -1;
      point.push(val);
    }
    points.push(point);
  }
  return points;
}

export function generateFullFactorial(
  factors: FactorSettings[],
  levels: 2 | 3 = 2
): DesignPoint[] {
  let design: any[][] = [[]];
  
  for (let i = 0; i < factors.length; i++) {
    const f = factors[i];
    const currentLevels = f.type === 'categorical' ? [f.low, f.high] : 
                          (levels === 2 ? [-1, 1] : [-1, 0, 1]);
    
    const newDesign: any[][] = [];
    for (const row of design) {
      for (const val of currentLevels) {
        newDesign.push([...row, val]);
      }
    }
    design = newDesign;
  }

  return design.map(point => {
    const row: DesignPoint = {};
    factors.forEach((f, i) => {
      const val = point[i];
      if (f.type === 'categorical') {
        row[f.name] = val;
      } else {
        const coded = val as number;
        const low = Number(f.low);
        const high = Number(f.high);
        const center = (high + low) / 2;
        const range = (high - low) / 2;
        row[f.name] = center + coded * range;
      }
    });
    return row;
  });
}

export function generateCCD(
  factors: FactorSettings[],
  alphaType: 'rotatable' | 'face-centered' | 'orthogonal' | 'custom',
  customAlpha: number = 1,
  centerPoints: number = 5
): DesignPoint[] {
  const k = factors.length;
  let alpha = 1;

  if (alphaType === 'rotatable') {
    alpha = Math.pow(2, k / 4);
  } else if (alphaType === 'face-centered') {
    alpha = 1;
  } else if (alphaType === 'orthogonal') {
    // Approximation for orthogonal CCD
    const f = Math.pow(2, k);
    alpha = Math.sqrt((Math.sqrt(f * (f + 2 * k + centerPoints)) - f) / 2);
  } else {
    alpha = customAlpha;
  }

  const design: number[][] = [];

  // 1. Factorial points
  const factorial = generateFactorial(k);
  design.push(...factorial);

  // 2. Axial (star) points
  for (let i = 0; i < k; i++) {
    const p1 = new Array(k).fill(0);
    p1[i] = alpha;
    design.push(p1);

    const p2 = new Array(k).fill(0);
    p2[i] = -alpha;
    design.push(p2);
  }

  // 3. Center points
  for (let i = 0; i < centerPoints; i++) {
    design.push(new Array(k).fill(0));
  }

  // Convert to actual values and create objects
  return design.map(point => {
    const row: DesignPoint = {};
    factors.forEach((f, i) => {
      const coded = point[i];
      const low = Number(f.low);
      const high = Number(f.high);
      const center = (high + low) / 2;
      const range = (high - low) / 2;
      row[f.name] = center + coded * range;
    });
    return row;
  });
}

export function generateBBD(
  factors: FactorSettings[],
  centerPoints: number = 3
): DesignPoint[] {
  const k = factors.length;
  const design: number[][] = [];

  if (k === 3) {
    // BBD for 3 factors
    const blocks = [
      [0, 1],
      [0, 2],
      [1, 2]
    ];
    
    for (const block of blocks) {
      const fact = generateFactorial(2);
      for (const fPoint of fact) {
        const point = new Array(3).fill(0);
        point[block[0]] = fPoint[0];
        point[block[1]] = fPoint[1];
        design.push(point);
      }
    }
  } else if (k === 4) {
    // BBD for 4 factors
    const blocks = [
      [0, 1],
      [2, 3],
      [0, 2],
      [1, 3],
      [0, 3],
      [1, 2]
    ];
    
    for (const block of blocks) {
      const fact = generateFactorial(2);
      for (const fPoint of fact) {
        const point = new Array(4).fill(0);
        point[block[0]] = fPoint[0];
        point[block[1]] = fPoint[1];
        design.push(point);
      }
    }
  } else if (k === 5) {
    // BBD for 5 factors (requires more complex blocking, simplified here)
    const blocks = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [1, 2], [1, 3], [1, 4],
      [2, 3], [2, 4],
      [3, 4]
    ];
    for (const block of blocks) {
      const fact = generateFactorial(2);
      for (const fPoint of fact) {
        const point = new Array(5).fill(0);
        point[block[0]] = fPoint[0];
        point[block[1]] = fPoint[1];
        design.push(point);
      }
    }
  } else {
    throw new Error("Box-Behnken Design is only supported for 3 to 5 factors in this tool.");
  }

  // Center points
  for (let i = 0; i < centerPoints; i++) {
    design.push(new Array(k).fill(0));
  }

  // Convert to actual values
  return design.map(point => {
    const row: DesignPoint = {};
    factors.forEach((f, i) => {
      const coded = point[i];
      const low = Number(f.low);
      const high = Number(f.high);
      const center = (high + low) / 2;
      const range = (high - low) / 2;
      row[f.name] = center + coded * range;
    });
    return row;
  });
}
