'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, BarChart3, Leaf, Sparkles } from 'lucide-react';
import { FRUIT_CATEGORIES, LEAF_CATEGORIES } from '@/constants/chigrowData';
import { getLeafDiagnosis, getTotalFruits } from '@/lib/colorVision';
import {
  CapturedFrameItem,
  FruitCounts,
  LeafDistribution,
  PotData,
} from '@/types/chigrow';

interface MlResultsTabProps {
  pots: PotData[];
  selectedPot: PotData;
  capturedQueue: CapturedFrameItem[];
  totalShots: number;
  angleStepDeg: number;
  aggregateStats: {
    totals: FruitCounts;
    grandTotal: number;
    avgLeafDist: LeafDistribution;
    raw2dTotal: number;
    avgConfidence: string;
  };
  onSelectPot: (potId: string) => void;
}

export function MlResultsTab({
  pots,
  selectedPot,
  capturedQueue,
  totalShots,
  angleStepDeg,
  aggregateStats,
  onSelectPot,
}: MlResultsTabProps) {
  const [mlScope, setMlScope] = useState<'selected' | 'all'>('selected');
  const [selectedFrameInspectIdx, setSelectedFrameInspectIdx] = useState<number>(0);

  const mlFruitCounts =
    mlScope === 'selected' ? selectedPot.counts : aggregateStats.totals;
  const mlTotalFruits =
    mlScope === 'selected'
      ? getTotalFruits(selectedPot.counts)
      : aggregateStats.grandTotal;
  const mlRaw2d =
    mlScope === 'selected' ? selectedPot.raw2dDetections : aggregateStats.raw2dTotal;
  const mlLeafDist =
    mlScope === 'selected' ? selectedPot.leafDist : aggregateStats.avgLeafDist;
  const mlLeafDiagnosis = getLeafDiagnosis(mlLeafDist);

  const angleInspectionList = useMemo(() => {
    if (capturedQueue.length > 0 && capturedQueue[0].potId === selectedPot.id) {
      return capturedQueue;
    }
    return Array.from({ length: totalShots }, (_, idx) => {
      const deg = idx * angleStepDeg;
      const inView =
        selectedPot.angleDetections[idx % selectedPot.angleDetections.length] ?? 0;
      const totalUnique = Math.max(1, getTotalFruits(selectedPot.counts));
      return {
        shotIndex: idx + 1,
        potId: selectedPot.id,
        angle: deg,
        image: null,
        timestamp: selectedPot.lastScanned,
        detectedFruitsInView: inView,
        occlusionPct: selectedPot.isFruiting
          ? Math.max(12, Math.min(72, 100 - Math.round((inView / totalUnique) * 100)))
          : 0,
        dominantHue: (selectedPot.meanHsv.h + idx * 3) % 120,
      };
    });
  }, [capturedQueue, selectedPot, totalShots, angleStepDeg]);

  const inspectedFrame =
    angleInspectionList[selectedFrameInspectIdx] || angleInspectionList[0];

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#284B7A]" />
            <h2 className="text-base sm:text-lg font-bold text-slate-800">
              Hasil Pipeline Machine Learning, Rekonstruksi 3DGS &amp; Ekstraksi Warna HSV/RGB
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pelacakan multi-sudut ({totalShots} foto / 360°) mencegah duplikasi perhitungan buah yang tertutup daun (oklusi kanopi)
          </p>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setMlScope('selected')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              mlScope === 'selected'
                ? 'bg-[#284B7A] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            Pot Terpilih ({selectedPot.id})
          </button>
          <button
            type="button"
            onClick={() => setMlScope('all')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              mlScope === 'all'
                ? 'bg-[#284B7A] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            Agregat 10 Pot
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          <span className="text-xs font-semibold text-slate-500 block">
            Deteksi Mentah 2D ({totalShots} Sudut)
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold text-slate-800 tabular-nums">
              {mlRaw2d}
            </span>
            <span className="text-xs font-semibold text-slate-400">bbox kumulatif</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Kemunculan objek berulang dari keliling 360° sebelum penyatuan 3D
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] border-2 border-[#284B7A]/15">
          <span className="text-xs font-bold text-[#284B7A] block">
            Buah Unik Terverifikasi (3DGS)
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold text-[#284B7A] tabular-nums">
              {mlTotalFruits}
            </span>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Tanpa Duplikasi
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Eliminasi{' '}
            <strong className="text-slate-700">
              {Math.max(0, mlRaw2d - mlTotalFruits)} duplikasi
            </strong>{' '}
            &amp; memetakan buah di balik daun
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          <span className="text-xs font-semibold text-slate-500 block">
            Mean Confidence &amp; Inferensi
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold text-emerald-700 tabular-nums">
              {mlScope === 'selected'
                ? selectedPot.confidence
                : aggregateStats.avgConfidence}
              %
            </span>
            <span className="text-xs font-mono text-slate-400">
              {mlScope === 'selected' ? `${selectedPot.inferenceMs} ms` : '~402 ms/pot'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Instance Segmentation Buah &amp; Daun + Rekonstruksi Splatting
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          <span className="text-xs font-semibold text-slate-500 block">
            Indeks Daun Hijau Optimal
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold text-slate-800 tabular-nums">
              {mlLeafDist.hijau}%
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${mlLeafDiagnosis.badgeClass}`}
            >
              {mlLeafDiagnosis.badge}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Klorosis Kuning: {mlLeafDist.kuning}% • Nekrosis Coklat: {mlLeafDist.coklat}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white rounded-3xl p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Klasifikasi Buah Cabai (3 Kelas Kematangan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Segmentasi objek buah &amp; ekstraksi ruang warna HSV / RGB
              </p>
            </div>
            <span className="text-xs font-extrabold text-[#284B7A] bg-sky-50 px-3 py-1 rounded-full tabular-nums">
              Total: {mlTotalFruits} Buah
            </span>
          </div>

          <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex">
            {mlTotalFruits > 0 ? (
              FRUIT_CATEGORIES.map((cat) => {
                const val = mlFruitCounts[cat.key] || 0;
                const pct = (val / mlTotalFruits) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={cat.key}
                    style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    title={`${cat.label}: ${val} buah (${pct.toFixed(1)}%)`}
                    className="h-full transition-all duration-500"
                  />
                );
              })
            ) : (
              <div className="w-full h-full bg-slate-200" />
            )}
          </div>

          <div className="space-y-3">
            {FRUIT_CATEGORIES.map((cat) => {
              const count = mlFruitCounts[cat.key] || 0;
              const pct =
                mlTotalFruits > 0 ? Math.round((count / mlTotalFruits) * 100) : 0;
              return (
                <div
                  key={cat.key}
                  className="p-3.5 rounded-2xl border border-slate-100 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 mt-0.5 shadow-sm"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {cat.label}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({cat.sublabel})
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-400 mt-1">
                        {cat.hsvRange} • {cat.rgbSample}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-xs font-mono font-semibold text-slate-500">
                      {pct}%
                    </span>
                    <span
                      className="px-3 py-1 rounded-xl text-xs font-extrabold min-w-[64px] text-center"
                      style={{
                        backgroundColor: cat.bgLight,
                        color: cat.textDark,
                      }}
                    >
                      {count} buah
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white rounded-3xl p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Klasifikasi Kondisi Daun Cabai (4 Kelas Kesehatan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Deteksi dini gejala kekurangan hara / fluktuasi EC-pH, klorosis &amp; nekrosis
              </p>
            </div>
            <Leaf className="w-5 h-5 text-emerald-600" />
          </div>

          <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex">
            {LEAF_CATEGORIES.map((leaf) => {
              const pct = mlLeafDist[leaf.key] || 0;
              if (pct <= 0) return null;
              return (
                <div
                  key={leaf.key}
                  style={{ width: `${pct}%`, backgroundColor: leaf.color }}
                  title={`Daun ${leaf.label}: ${pct}%`}
                  className="h-full transition-all duration-500"
                />
              );
            })}
          </div>

          <div className="space-y-2.5">
            {LEAF_CATEGORIES.map((leaf) => {
              const pct = mlLeafDist[leaf.key] || 0;
              return (
                <div
                  key={leaf.key}
                  className="p-3 rounded-2xl border border-slate-100 bg-[#F8FAFC] flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: leaf.color }}
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800">
                        Daun {leaf.label}
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        {leaf.sublabel}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {leaf.hsvRange}
                      </span>
                    </div>
                  </div>

                  <span
                    className="px-3 py-1 rounded-xl text-xs font-extrabold tabular-nums min-w-[56px] text-center"
                    style={{
                      backgroundColor: leaf.bgLight,
                      color: leaf.textDark,
                    }}
                  >
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-100 flex items-start gap-3 text-xs">
            <AlertCircle className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-sky-300 block">
                Rekomendasi Monitoring Nutrisi (
                {mlScope === 'selected' ? selectedPot.name : 'Rata-rata Rig'}):
              </span>
              <p className="text-slate-300 mt-0.5 leading-relaxed">
                {mlLeafDiagnosis.summary}
              </p>
            </div>
          </div>
        </section>
      </div>

      <section className="bg-white rounded-3xl p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Matriks Inspeksi Citra Multi-Sudut 360° — {selectedPot.name} (
              {angleInspectionList.length} Sudut)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik salah satu sudut pengambilan gambar untuk meninjau jumlah deteksi buah per frame &amp; tingkat oklusi daun
            </p>
          </div>

          {inspectedFrame && (
            <div className="flex flex-wrap items-center gap-2 text-xs bg-[#F8FAFC] px-3.5 py-2 rounded-2xl border border-slate-200/80 tabular-nums">
              <span className="font-bold text-[#284B7A]">
                Frame #{inspectedFrame.shotIndex} ({inspectedFrame.angle}°)
              </span>
              <span className="text-slate-300">|</span>
              <span>
                Terlihat: <strong>{inspectedFrame.detectedFruitsInView} buah</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span>
                Oklusi Kanopi: <strong>{inspectedFrame.occlusionPct}%</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-mono">
                Hue Dominan: {inspectedFrame.dominantHue}°
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-[repeat(15,minmax(0,1fr))] gap-2">
          {angleInspectionList.slice(0, 15).map((frame, idx) => {
            const isPicked = idx === selectedFrameInspectIdx;
            return (
              <button
                key={frame.shotIndex}
                type="button"
                onClick={() => setSelectedFrameInspectIdx(idx)}
                className={`p-2 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-between min-h-[88px] ${
                  isPicked
                    ? 'bg-[#284B7A] text-white border-[#284B7A] shadow-md'
                    : 'bg-[#F8FAFC] hover:bg-slate-100 text-slate-700 border-slate-200/80'
                }`}
              >
                <span className="text-[10px] font-mono font-bold">
                  {frame.angle}°
                </span>
                {frame.image ? (
                  <img
                    src={frame.image}
                    alt={`Pot ${frame.potId} sudut ${frame.angle} derajat`}
                    className="w-full h-10 object-cover rounded-lg my-1"
                  />
                ) : (
                  <div
                    className={`my-1 w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold tabular-nums ${
                      isPicked
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {frame.detectedFruitsInView}
                  </div>
                )}
                <span
                  className={`text-[9px] ${
                    isPicked ? 'text-sky-200' : 'text-slate-400'
                  }`}
                >
                  #{frame.shotIndex}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-white rounded-3xl p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Komparasi Distribusi Kematangan Buah 3DGS Seluruh Pot (P01 – P10)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik batang pot untuk memfokuskan analisis Machine Learning pada tanaman tersebut
            </p>
          </div>
          <BarChart3 className="w-5 h-5 text-[#284B7A]" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3 pt-2">
          {pots.map((p) => {
            const total = getTotalFruits(p.counts);
            const isSelected = p.id === selectedPot.id;
            const hHijau = total > 0 ? (p.counts.hijau / 32) * 100 : 0;
            const hTransisi = total > 0 ? (p.counts.hijauKemerahan / 32) * 100 : 0;
            const hMerah = total > 0 ? (p.counts.merah / 32) * 100 : 0;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPot(p.id);
                  setMlScope('selected');
                }}
                className={`p-3 rounded-2xl border transition-all flex flex-col items-center cursor-pointer ${
                  isSelected
                    ? 'bg-[#284B7A]/[0.06] border-[#284B7A]'
                    : 'bg-[#F8FAFC] border-slate-200/70 hover:bg-slate-100/70'
                }`}
              >
                <span className="text-xs font-extrabold text-slate-800 tabular-nums">
                  {total}
                </span>
                <div className="w-5 h-28 bg-slate-200/70 rounded-full overflow-hidden flex flex-col justify-end my-2">
                  <div
                    style={{ height: `${hMerah}%`, backgroundColor: '#DC2626' }}
                    title={`Merah: ${p.counts.merah}`}
                  />
                  <div
                    style={{ height: `${hTransisi}%`, backgroundColor: '#F97316' }}
                    title={`Hijau Kemerahan: ${p.counts.hijauKemerahan}`}
                  />
                  <div
                    style={{ height: `${hHijau}%`, backgroundColor: '#16A34A' }}
                    title={`Hijau: ${p.counts.hijau}`}
                  />
                </div>
                <span
                  className={`text-xs font-bold ${
                    isSelected ? 'text-[#284B7A]' : 'text-slate-600'
                  }`}
                >
                  {p.id}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
                  Daun {p.leafDist.hijau}%
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
