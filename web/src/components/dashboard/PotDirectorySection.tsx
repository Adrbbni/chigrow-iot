'use client';

import React, { useMemo, useState } from 'react';
import { Camera, Cpu } from 'lucide-react';
import { FRUIT_CATEGORIES, LEAF_CATEGORIES } from '@/constants/chigrowData';
import { getLeafDiagnosis, getTotalFruits } from '@/lib/colorVision';
import { PotData } from '@/types/chigrow';

interface PotDirectorySectionProps {
  pots: PotData[];
  selectedPotId: string;
  isScanningBusy: boolean;
  onSelectPot: (potId: string) => void;
  onStartScan: (potId: string) => void;
  onOpenMlResults: (potId: string) => void;
}

export function PotDirectorySection({
  pots,
  selectedPotId,
  isScanningBusy,
  onSelectPot,
  onStartScan,
  onOpenMlResults,
}: PotDirectorySectionProps) {
  const [potFilter, setPotFilter] = useState<'all' | 'harvest' | 'leaf_alert' | 'unscanned'>('all');
  const [potListView, setPotListView] = useState<'table' | 'grid'>('table');

  const filteredPots = useMemo(() => {
    return pots.filter((p) => {
      if (potFilter === 'harvest') return p.counts.merah + p.counts.hijauKemerahan >= 10;
      if (potFilter === 'leaf_alert')
        return p.leafDist.hijauKekuningan + p.leafDist.kuning + p.leafDist.coklat >= 25;
      if (potFilter === 'unscanned') return !p.scanned;
      return true;
    });
  }, [pots, potFilter]);

  return (
    <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-800">
            Daftar Pot Tanaman Cabai Hidroponik (P01 – P10)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Terintegrasi langsung dengan stasiun pindai: pilih pot untuk memantau atau tekan Scan 360°
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            {[
              { id: 'all', label: `Semua (${pots.length})` },
              { id: 'harvest', label: 'Siap Panen' },
              { id: 'leaf_alert', label: 'Indikasi Daun' },
              { id: 'unscanned', label: 'Belum Dipindai' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setPotFilter(tab.id as 'all' | 'harvest' | 'leaf_alert' | 'unscanned')
                }
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  potFilter === tab.id
                    ? 'bg-white text-[#284B7A] shadow-sm font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPotListView('table')}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                potListView === 'table'
                  ? 'bg-[#284B7A] text-white'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tabel
            </button>
            <button
              type="button"
              onClick={() => setPotListView('grid')}
              className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${
                potListView === 'grid'
                  ? 'bg-[#284B7A] text-white'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Kartu Grid
            </button>
          </div>
        </div>
      </div>

      {potListView === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-3">Pot</th>
                <th className="py-3 px-3">Status Pindai</th>
                <th className="py-3 px-3 text-center">Total Buah (3DGS)</th>
                {FRUIT_CATEGORIES.map((cat) => (
                  <th key={cat.key} className="py-3 px-2 text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.label}
                    </span>
                  </th>
                ))}
                <th className="py-3 px-3">Kesehatan Daun (4 Kelas)</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPots.map((pot) => {
                const total = getTotalFruits(pot.counts);
                const isSelected = pot.id === selectedPotId;
                const diag = getLeafDiagnosis(pot.leafDist);
                return (
                  <tr
                    key={pot.id}
                    onClick={() => !isScanningBusy && onSelectPot(pot.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#284B7A]/[0.05]' : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <td className="py-3.5 px-3 font-bold text-slate-800">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-[#284B7A]' : 'bg-transparent'
                          }`}
                        />
                        <div>
                          <span className="block">{pot.name}</span>
                          <span className="text-[10px] font-normal text-slate-400">
                            {pot.heightCm} cm • {pot.hst} HST
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          pot.scanned
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            pot.scanned ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {pot.lastScanned}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center font-extrabold text-slate-800 text-sm tabular-nums">
                      {total}
                    </td>
                    {FRUIT_CATEGORIES.map((cat) => (
                      <td
                        key={cat.key}
                        className="py-3.5 px-2 text-center font-semibold tabular-nums"
                      >
                        <span
                          className="inline-block min-w-[30px] py-0.5 px-2 rounded-lg"
                          style={{
                            backgroundColor:
                              pot.counts[cat.key] > 0 ? cat.bgLight : '#F8FAFC',
                            color: pot.counts[cat.key] > 0 ? cat.textDark : '#94A3B8',
                          }}
                        >
                          {pot.counts[cat.key]}
                        </span>
                      </td>
                    ))}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden flex shrink-0">
                          {LEAF_CATEGORIES.map((lf) => (
                            <div
                              key={lf.key}
                              style={{
                                width: `${pot.leafDist[lf.key]}%`,
                                backgroundColor: lf.color,
                              }}
                            />
                          ))}
                        </div>
                        <span className="font-bold text-slate-700 tabular-nums">
                          {pot.leafDist.hijau}%
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${diag.badgeClass}`}
                        >
                          {diag.badge}
                        </span>
                      </div>
                    </td>
                    <td
                      className="py-3.5 px-3 text-right space-x-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onStartScan(pot.id)}
                        disabled={isScanningBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#284B7A] hover:bg-[#1E3A60] text-white font-semibold text-[11px] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Camera className="w-3 h-3" />
                        <span>Scan 360°</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMlResults(pot.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition-colors cursor-pointer"
                      >
                        <Cpu className="w-3 h-3" />
                        <span>ML</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {filteredPots.map((pot) => {
            const total = getTotalFruits(pot.counts);
            const isSelected = pot.id === selectedPotId;
            return (
              <div
                key={pot.id}
                onClick={() => !isScanningBusy && onSelectPot(pot.id)}
                className={`rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#284B7A]/[0.04] border-[#284B7A] shadow-sm'
                    : 'bg-[#F8FAFC] border-slate-200/80 hover:bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-800">
                      {pot.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        pot.scanned
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {pot.scanned ? 'Terpindai' : 'Antre'}
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-[#284B7A] tabular-nums mt-2">
                    {total}{' '}
                    <span className="text-xs font-semibold text-slate-500">buah</span>
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 text-[11px] tabular-nums">
                    <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-800 font-semibold">
                      H:{pot.counts.hijau}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 font-semibold">
                      HK:{pot.counts.hijauKemerahan}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-semibold">
                      M:{pot.counts.merah}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Daun Sehat:{' '}
                    <strong className="text-emerald-700">{pot.leafDist.hijau}%</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartScan(pot.id);
                  }}
                  disabled={isScanningBusy}
                  className="mt-3 w-full py-2 rounded-xl bg-[#284B7A] hover:bg-[#1E3A60] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Mulai Scan 360°
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
