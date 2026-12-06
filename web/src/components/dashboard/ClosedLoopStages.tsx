'use client';

import React from 'react';
import { CheckCircle2, Radio, RotateCw } from 'lucide-react';
import { ScanStage } from '@/types/chigrow';

interface ClosedLoopStagesProps {
  scanStage: ScanStage;
  scanShot: number;
  totalShots: number;
  angleStepDeg: number;
  settlingMs: number;
  potName: string;
}

export function ClosedLoopStages({
  scanStage,
  scanShot,
  totalShots,
  angleStepDeg,
  settlingMs,
  potName,
}: ClosedLoopStagesProps) {
  const steps = [
    {
      num: 1,
      title: 'Inisialisasi START_SCAN',
      desc: 'Stream kamera aktif & kirim JSON ke ESP32',
      active: scanStage === 'INIT_START_SCAN',
      done: scanStage !== 'IDLE' && scanStage !== 'INIT_START_SCAN',
    },
    {
      num: 2,
      title: 'Kunci Posisi 0° (ENABLE)',
      desc: 'Torsi motor aktif -> READY_TO_CAPTURE -> Frame #1',
      active:
        scanStage === 'LOCK_ZERO_READY' ||
        (scanStage === 'CAPTURE_FRAME' && scanShot === 1),
      done:
        scanShot > 1 ||
        scanStage === 'PROCESSING_3DGS_ML' ||
        scanStage === 'COMPLETED',
    },
    {
      num: 3,
      title: `Step-and-Shoot (${totalShots}x)`,
      desc: `NEXT_ANGLE -> Step ${angleStepDeg}° -> Stabilisasi ${settlingMs}ms`,
      active:
        (scanStage === 'CAPTURE_FRAME' && scanShot > 1) ||
        scanStage === 'ROTATING_STEPPER' ||
        scanStage === 'SETTLING_PAUSE',
      done: scanStage === 'PROCESSING_3DGS_ML' || scanStage === 'COMPLETED',
    },
    {
      num: 4,
      title: '3DGS & Segmentasi HSV',
      desc: 'Klasifikasi 3 kelas buah & 4 kelas daun',
      active: scanStage === 'PROCESSING_3DGS_ML',
      done: scanStage === 'COMPLETED',
    },
    {
      num: 5,
      title: 'Update Real-Time',
      desc: 'Perbarui metrik pot & kirim notifikasi',
      active: false,
      done: scanStage === 'COMPLETED',
    },
  ];

  return (
    <section className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#284B7A]" />
          <h3 className="text-sm font-bold text-slate-800">
            Status Siklus Scanning Closed-Loop (Berhenti – Potret – Putar)
          </h3>
        </div>
        <span className="text-[11px] font-mono font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
          Target Aktif: {potName} • {totalShots} Sudut ({angleStepDeg}°/step)
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {steps.map((st) => (
          <div
            key={st.num}
            className={`rounded-2xl p-3.5 border transition-all ${
              st.active
                ? 'bg-[#284B7A] text-white border-[#284B7A] shadow-md shadow-[#284B7A]/20'
                : st.done
                ? 'bg-emerald-50/70 text-slate-800 border-emerald-200'
                : 'bg-[#F8FAFC] text-slate-600 border-slate-200/70'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                  st.active
                    ? 'bg-white/20 text-white'
                    : st.done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                TAHAP {st.num}
              </span>
              {st.done && !st.active && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              {st.active && (
                <RotateCw className="w-4 h-4 text-sky-300 animate-spin" />
              )}
            </div>
            <p className="text-xs font-bold leading-snug">{st.title}</p>
            <p
              className={`text-[11px] mt-1 leading-relaxed ${
                st.active ? 'text-sky-100' : 'text-slate-500'
              }`}
            >
              {st.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
