'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SCAN_PRESETS } from '@/constants/chigrowData';
import { ScanPreset } from '@/types/chigrow';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

interface SettingsTabProps {
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  activePreset: ScanPreset;
  settlingMs: number;
  onChangeSettlingMs: (ms: number) => void;
  espConnectionMode: 'simulasi_closed_loop' | 'http_esp32';
  onChangeEspMode: (mode: 'simulasi_closed_loop' | 'http_esp32') => void;
  espEndpoint: string;
  onChangeEspEndpoint: (url: string) => void;
  confThreshold: number;
  onChangeConfThreshold: (val: number) => void;
  iouThreshold: number;
  onChangeIouThreshold: (val: number) => void;
  autoNextPot: boolean;
  onChangeAutoNextPot: (val: boolean) => void;
}

export function SettingsTab({
  selectedPresetId,
  onSelectPreset,
  activePreset,
  settlingMs,
  onChangeSettlingMs,
  espConnectionMode,
  onChangeEspMode,
  espEndpoint,
  onChangeEspEndpoint,
  confThreshold,
  onChangeConfThreshold,
  iouThreshold,
  onChangeIouThreshold,
  autoNextPot,
  onChangeAutoNextPot,
}: SettingsTabProps) {
  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl p-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Konfigurasi Sistem Scanning Closed-Loop ESP32 &amp; Parameter 3DGS
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur jumlah sudut pemindaian keliling, jeda stabilisasi getaran tanaman, dan koneksi komunikasi ESP32
            </p>
          </div>
          <span className="text-xs font-semibold bg-sky-50 text-[#284B7A] px-3 py-1 rounded-full">
            Closed-Loop Step-and-Shoot
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100 space-y-3">
            <span className="text-xs font-bold text-slate-800 block">
              Jumlah Gambar &amp; Interval Sudut Stepper (360°)
            </span>
            <div className="space-y-2">
              {SCAN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-semibold border text-left flex items-center justify-between transition-all cursor-pointer ${
                    selectedPresetId === preset.id
                      ? 'bg-[#284B7A] text-white border-[#284B7A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>{preset.label}</span>
                  <span className="font-mono text-[11px] opacity-85">
                    steps_per_shot: {preset.stepsPerShot}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Contoh payload JSON saat klik Mulai Scan:{' '}
              <code className="bg-slate-200/70 px-1.5 py-0.5 rounded text-slate-800">
                {`{"cmd":"START_SCAN","steps_per_shot":${activePreset.stepsPerShot},"total_shots":${activePreset.totalShots}}`}
              </code>
            </p>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100 space-y-2.5">
              <div className="flex justify-between items-center">
                <label
                  htmlFor="settling-slider"
                  className="text-xs font-bold text-slate-800"
                >
                  Jeda Stabilisasi Getaran Tanaman (Settling Time)
                </label>
                <span className="text-xs font-mono font-bold text-[#284B7A] tabular-nums">
                  {settlingMs} ms
                </span>
              </div>
              <input
                id="settling-slider"
                type="range"
                min="200"
                max="350"
                step="10"
                value={settlingMs}
                onChange={(e) => onChangeSettlingMs(Number(e.target.value))}
                className="w-full accent-[#284B7A] cursor-pointer"
              />
              <p className="text-[11px] text-slate-500">
                Rekomendasi 200–300 ms setelah pulsa STEP agar daun &amp; buah cabai berhenti bergetar sebelum jepret.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100 space-y-2.5">
              <span className="text-xs font-bold text-slate-800 block">
                Mode Komunikasi Perangkat ESP32
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeEspMode('simulasi_closed_loop')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    espConnectionMode === 'simulasi_closed_loop'
                      ? 'bg-[#284B7A] text-white border-[#284B7A]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  Simulasi Handshake
                </button>
                <button
                  type="button"
                  onClick={() => onChangeEspMode('http_esp32')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    espConnectionMode === 'http_esp32'
                      ? 'bg-[#284B7A] text-white border-[#284B7A]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  HTTP Endpoint ESP32
                </button>
              </div>
              {espConnectionMode === 'http_esp32' && (
                <div>
                  <label
                    htmlFor="esp-endpoint-input"
                    className="text-[11px] font-semibold text-slate-600 block mb-1"
                  >
                    URL Endpoint ESP32 (Diproksikan via /api/esp32):
                  </label>
                  <input
                    id="esp-endpoint-input"
                    type="text"
                    value={espEndpoint}
                    onChange={(e) => onChangeEspEndpoint(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#284B7A]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100 space-y-2.5">
            <div className="flex justify-between items-center">
              <label
                htmlFor="conf-threshold-slider"
                className="text-xs font-bold text-slate-800"
              >
                Confidence Threshold Segmentasi Objek
              </label>
              <span className="text-xs font-mono font-bold text-[#284B7A] tabular-nums">
                {confThreshold}%
              </span>
            </div>
            <input
              id="conf-threshold-slider"
              type="range"
              min="60"
              max="98"
              value={confThreshold}
              onChange={(e) => onChangeConfThreshold(Number(e.target.value))}
              className="w-full accent-[#284B7A] cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              Batas minimum keyakinan model dalam memisahkan objek Buah Cabai dan Daun Cabai dari latar belakang.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100 space-y-2.5">
            <div className="flex justify-between items-center">
              <label
                htmlFor="iou-threshold-slider"
                className="text-xs font-bold text-slate-800"
              >
                Ambang Spatial Merging 3DGS (Anti-Duplikasi)
              </label>
              <span className="text-xs font-mono font-bold text-[#284B7A] tabular-nums">
                0.{iouThreshold}
              </span>
            </div>
            <input
              id="iou-threshold-slider"
              type="range"
              min="25"
              max="75"
              value={iouThreshold}
              onChange={(e) => onChangeIouThreshold(Number(e.target.value))}
              className="w-full accent-[#284B7A] cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              Menggabungkan proyeksi buah yang sama dari {activePreset.totalShots} sudut berbeda agar tidak dihitung ganda.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <ArrowRight className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-semibold text-slate-700">
              Otomatis lanjut pindai ke pot berikutnya (Auto-Next P01–P10)
            </span>
          </div>
          <ToggleSwitch
            label="Otomatis lanjut pindai ke pot berikutnya"
            enabled={autoNextPot}
            onChange={onChangeAutoNextPot}
          />
        </div>
      </section>
    </div>
  );
}
