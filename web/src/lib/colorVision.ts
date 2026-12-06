import { FruitCounts, LeafDistribution } from '@/types/chigrow';

export const getTotalFruits = (counts: FruitCounts): number => {
  return (counts.hijau || 0) + (counts.hijauKemerahan || 0) + (counts.merah || 0);
};

export const rgbToHsv = (r: number, g: number, b: number) => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
};

export const getLeafDiagnosis = (leafDist: LeafDistribution) => {
  const chlorosisSum = (leafDist.hijauKekuningan || 0) + (leafDist.kuning || 0);
  if (leafDist.coklat >= 8 || leafDist.kuning >= 12) {
    return {
      level: 'warning' as const,
      badge: 'Klorosis / Cek Nutrisi',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      summary:
        'Proporsi daun kuning/coklat cukup tinggi. Evaluasi kepekatan larutan nutrisi AB Mix (EC) dan kestabilan pH (5.5–6.5).',
    };
  }
  if (chlorosisSum >= 24) {
    return {
      level: 'notice' as const,
      badge: 'Indikasi Awal Hara',
      badgeClass: 'bg-lime-100 text-lime-800 border-lime-200',
      summary:
        'Terdeteksi pergeseran daun Hijau Kekuningan (>20%). Pantau fluktuasi EC-pH dan kecukupan unsur Nitrogen/Magnesium.',
    };
  }
  return {
    level: 'healthy' as const,
    badge: 'Nutrisi Optimal',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    summary:
      'Kanopi daun didominasi warna hijau sehat. Serapan nutrisi hidroponik berada pada rentang optimal.',
  };
};

export const segmentRgbImageData = (imgData: Uint8ClampedArray) => {
  let fruitHijauPx = 0;
  let fruitTransisiPx = 0;
  let fruitMerahPx = 0;

  let leafHijauPx = 0;
  let leafHijauKuningPx = 0;
  let leafKuningPx = 0;
  let leafCoklatPx = 0;
  let hueSum = 0;
  let validSamples = 0;

  for (let i = 0; i < imgData.length; i += 16) {
    const r = imgData[i];
    const g = imgData[i + 1];
    const b = imgData[i + 2];
    const { h, s, v } = rgbToHsv(r, g, b);

    if (s < 22 || v < 18) continue;
    hueSum += h;
    validSamples++;

    if ((h <= 14 || h >= 345) && s >= 55 && v >= 35) {
      fruitMerahPx++;
    } else if (h >= 15 && h <= 37 && s >= 50 && v >= 40) {
      fruitTransisiPx++;
    } else if (h >= 12 && h <= 35 && v < 58 && s >= 28) {
      leafCoklatPx++;
    } else if (h >= 38 && h <= 62 && s >= 42 && v >= 58) {
      leafKuningPx++;
    } else if (h > 62 && h <= 95 && s >= 32 && v >= 45) {
      leafHijauKuningPx++;
    } else if (h > 95 && h <= 165 && s >= 35 && v >= 30) {
      leafHijauPx++;
      if (s >= 58 && v >= 52) {
        fruitHijauPx++;
      }
    }
  }

  const countsEst: FruitCounts = {
    hijau: Math.max(1, Math.min(16, Math.round(fruitHijauPx / 190) + 2)),
    hijauKemerahan: Math.min(
      12,
      Math.round(fruitTransisiPx / 95) + (fruitMerahPx > 25 ? 2 : 0)
    ),
    merah: Math.min(14, Math.round(fruitMerahPx / 75)),
  };

  const totalLeafPx = leafHijauPx + leafHijauKuningPx + leafKuningPx + leafCoklatPx;
  let leafEst: LeafDistribution = {
    hijau: 80,
    hijauKekuningan: 12,
    kuning: 5,
    coklat: 3,
  };

  if (totalLeafPx >= 25) {
    const pH = Math.round((leafHijauPx / totalLeafPx) * 100);
    const pHK = Math.round((leafHijauKuningPx / totalLeafPx) * 100);
    const pK = Math.round((leafKuningPx / totalLeafPx) * 100);
    const pC = Math.max(0, 100 - (pH + pHK + pK));
    leafEst = {
      hijau: pH,
      hijauKekuningan: pHK,
      kuning: pK,
      coklat: pC,
    };
  }

  const inView = Math.max(
    1,
    Math.round((countsEst.hijau + countsEst.hijauKemerahan + countsEst.merah) * 0.45)
  );

  return {
    countsEst,
    leafEst,
    inView,
    dominantHue: validSamples > 0 ? Math.round(hueSum / validSamples) : 78,
  };
};
