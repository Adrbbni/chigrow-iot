'use client';

import React, { useMemo } from 'react';
import { Lock } from 'lucide-react';
import { FruitCounts, PotData, ScanStage } from '@/types/chigrow';
import { getTotalFruits } from '@/lib/colorVision';

interface ChiliScannerViewportProps {
  pot: PotData;
  angle: number;
  scanStage: ScanStage;
  scanShot: number;
  totalShots: number;
  ledOn: boolean;
  motorLocked: boolean;
  showMlOverlay: boolean;
  viewMode: 'rgb' | '3dgs';
}

export function ChiliScannerViewport({
  pot,
  angle,
  scanStage,
  scanShot,
  totalShots,
  ledOn,
  motorLocked,
  showMlOverlay,
  viewMode,
}: ChiliScannerViewportProps) {
  const rad = (angle * Math.PI) / 180;
  const totalFruits = getTotalFruits(pot.counts);
  const isScanning = scanStage !== 'IDLE' && scanStage !== 'COMPLETED';
  const isSettling = scanStage === 'SETTLING_PAUSE';
  const isCapturing = scanStage === 'CAPTURE_FRAME';

  const simulatedFruits = useMemo(() => {
    const list: Array<{
      id: string;
      category: string;
      color: string;
      theta: number;
      radius: number;
      yPos: number;
      tilt: number;
      conf: string;
    }> = [];
    const categoriesOrder: Array<{
      key: keyof FruitCounts;
      color: string;
      label: string;
    }> = [
      { key: 'merah', color: '#DC2626', label: 'Merah' },
      { key: 'hijauKemerahan', color: '#F97316', label: 'Hijau Kemerahan' },
      { key: 'hijau', color: '#16A34A', label: 'Hijau' },
    ];

    let index = 0;
    categoriesOrder.forEach((cat) => {
      const count = pot.counts[cat.key] || 0;
      for (let i = 0; i < count; i++) {
        const seedChar = pot.id.charCodeAt(pot.id.length - 1);
        const theta = index * 2.39996 + seedChar * 0.4;
        const radius = 26 + ((index * 17) % 38);
        const yPos = -18 - ((index * 23) % 82);
        const tilt = ((index % 5) - 2) * 14;
        list.push({
          id: `${cat.key}-${i}`,
          category: cat.label,
          color: cat.color,
          theta,
          radius,
          yPos,
          tilt,
          conf: (92 + ((index * 7) % 8)).toFixed(0),
        });
        index++;
      }
    });
    return list;
  }, [pot]);

  const projectedFruits = useMemo(() => {
    return simulatedFruits
      .map((fruit) => {
        const currentTheta = fruit.theta + rad;
        const x = Math.sin(currentTheta) * fruit.radius;
        const z = Math.cos(currentTheta) * fruit.radius;
        const scale = 0.78 + ((z + 65) / 130) * 0.42;
        const isOccluded = z < -18;
        return {
          ...fruit,
          screenX: 160 + x,
          screenY: 162 + fruit.yPos,
          z,
          scale,
          isOccluded,
        };
      })
      .sort((a, b) => a.z - b.z);
  }, [simulatedFruits, rad]);

  const visibleCount = projectedFruits.filter((f) => !f.isOccluded).length;

  const stageBannerText = () => {
    switch (scanStage) {
      case 'INIT_START_SCAN':
        return 'Mengirim JSON START_SCAN ke ESP32...';
      case 'LOCK_ZERO_READY':
        return 'Pin ENABLE Aktif (Piringan 0° Terkunci) • Menunggu READY_TO_CAPTURE';
      case 'CAPTURE_FRAME':
        return `READY_TO_CAPTURE diterima • Memotret Frame #${scanShot}/${totalShots} (${Math.round(angle)}°)`;
      case 'ROTATING_STEPPER':
        return `NEXT_ANGLE dikirim • Memutar Stepper ke ${Math.round(angle)}°...`;
      case 'SETTLING_PAUSE':
        return 'Jeda Stabilisasi Getaran agar daun berhenti bergoyang...';
      case 'PROCESSING_3DGS_ML':
        return 'Pipeline AI: Rekonstruksi 3DGS & Segmentasi HSV/RGB (Buah + Daun)...';
      case 'COMPLETED':
        return `Pemindaian Selesai • ${totalShots} Sudut Direkonstruksi ke 3DGS`;
      default:
        return `Siap Pindai • ${totalShots} Sudut Keliling (Interval ${Math.round(360 / totalShots)}°)`;
    }
  };

  return (
    <div
      className={`relative w-full h-[280px] sm:h-[300px] rounded-2xl overflow-hidden border transition-colors duration-300 ${
        viewMode === '3dgs'
          ? 'bg-[#0F172A] border-slate-700'
          : ledOn
          ? 'bg-gradient-to-b from-[#E6ECF3] via-[#F4F7FA] to-[#DCE4EE] border-slate-200/80'
          : 'bg-gradient-to-b from-[#CBD5E1] via-[#DCE3EC] to-[#B8C4D4] border-slate-300'
      }`}
    >
      {isCapturing && (
        <div className="absolute inset-0 bg-white/45 pointer-events-none z-30 transition-opacity duration-150" />
      )}

      {ledOn && viewMode === 'rgb' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.15) 55%, rgba(40,75,122,0.06) 100%)',
          }}
        />
      )}

      {viewMode === '3dgs' && (
        <div
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #38BDF8 1px, transparent 1px), linear-gradient(to bottom, #38BDF8 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      )}

      <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-20 pointer-events-none">
        <div className="flex items-center gap-2 bg-slate-900/85 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-xs font-medium shadow-sm">
          <span
            className={`w-2 h-2 rounded-full ${
              isCapturing
                ? 'bg-emerald-400 animate-ping'
                : isScanning
                ? 'bg-amber-400 animate-pulse'
                : 'bg-emerald-400'
            }`}
          />
          <span>{pot.name}</span>
          <span className="text-slate-400">|</span>
          <span className="font-mono tabular-nums text-sky-300">{Math.round(angle)}°</span>
          {motorLocked && (
            <>
              <span className="text-slate-400">|</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-semibold">
                <Lock className="w-2.5 h-2.5" />
                ENABLE LOCK
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-md text-slate-700 px-2.5 py-1 rounded-xl text-[11px] font-semibold shadow-sm border border-slate-200/70 tabular-nums">
          <span>
            {viewMode === '3dgs'
              ? `3DGS Unik: ${totalFruits} Buah`
              : `Sudut Ini: ${visibleCount}/${totalFruits} Terlihat`}
          </span>
        </div>
      </div>

      {scanStage === 'PROCESSING_3DGS_ML' && (
        <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_14px_#38BDF8] z-20 animate-pulse" />
      )}

      <svg
        viewBox="0 0 320 260"
        className="w-full h-full select-none"
        preserveAspectRatio="xMidYMid meet"
        aria-label={`Visualisasi tanaman cabai ${pot.name} pada sudut ${Math.round(angle)} derajat`}
      >
        <defs>
          <radialGradient id="turntableGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="80%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
          <filter id="glowPoint">
            <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          x="10"
          y="222"
          width="300"
          height="16"
          rx="4"
          fill={viewMode === '3dgs' ? '#1E293B' : '#CBD5E1'}
        />
        <line
          x1="10"
          y1="222"
          x2="310"
          y2="222"
          stroke={viewMode === '3dgs' ? '#38BDF8' : '#94A3B8'}
          strokeWidth="1.5"
        />

        <g transform="translate(160, 214)">
          <ellipse cx="0" cy="4" rx="58" ry="12" fill="url(#turntableGrad)" />
          <ellipse
            cx="0"
            cy="2"
            rx="54"
            ry="10"
            fill="none"
            stroke={isSettling ? '#F59E0B' : '#38BDF8'}
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.7"
          />
          <circle
            cx={Math.sin(rad) * 44}
            cy={2 + Math.cos(rad) * 7}
            r="3.5"
            fill={isCapturing ? '#22C55E' : '#38BDF8'}
          />
          <path
            d="M -22 -24 L 22 -24 L 17 2 L -17 2 Z"
            fill={viewMode === '3dgs' ? '#0EA5E9' : '#1E293B'}
            opacity={viewMode === '3dgs' ? '0.45' : '1'}
          />
          <ellipse
            cx="0"
            cy="-24"
            rx="22"
            ry="5"
            fill={viewMode === '3dgs' ? '#38BDF8' : '#334155'}
          />
        </g>

        <g
          opacity={viewMode === '3dgs' ? 0.38 : 1}
          stroke={viewMode === '3dgs' ? '#34D399' : '#15803D'}
          strokeLinecap="round"
          fill="none"
        >
          <path d="M 160 190 Q 158 140 160 72" strokeWidth="4.5" />
          <path
            d={`M 160 158 Q ${160 - 38 * Math.cos(rad * 0.7)} 135 ${
              160 - 54 * Math.cos(rad * 0.7)
            } 108`}
            strokeWidth="2.8"
          />
          <path
            d={`M 160 144 Q ${160 + 42 * Math.cos(rad * 0.7)} 122 ${
              160 + 56 * Math.cos(rad * 0.7)
            } 92`}
            strokeWidth="2.8"
          />
          <path
            d={`M 160 118 Q ${160 - 32 * Math.sin(rad * 0.8)} 95 ${
              160 - 44 * Math.sin(rad * 0.8)
            } 74`}
            strokeWidth="2.4"
          />
          <path
            d={`M 160 105 Q ${160 + 34 * Math.sin(rad * 0.8)} 84 ${
              160 + 46 * Math.sin(rad * 0.8)
            } 66`}
            strokeWidth="2.4"
          />
        </g>

        {[
          { dx: -44, dy: -55, rx: 22, ry: 11, rot: -22 },
          { dx: 45, dy: -62, rx: 23, ry: 11, rot: 24 },
          { dx: -32, dy: -92, rx: 20, ry: 10, rot: -30 },
          { dx: 34, dy: -96, rx: 21, ry: 10, rot: 28 },
          { dx: 0, dy: -115, rx: 22, ry: 11, rot: 5 },
          { dx: -52, dy: -75, rx: 19, ry: 9, rot: -15 },
          { dx: 52, dy: -80, rx: 19, ry: 9, rot: 18 },
        ].map((leaf, idx) => {
          const rotOffset = Math.cos(rad + idx) * 14;
          const cx = 160 + leaf.dx * Math.cos(rad * 0.45) + rotOffset;
          const cy = 165 + leaf.dy;
          const hasChlorosis =
            (pot.leafDist.kuning || 0) + (pot.leafDist.hijauKekuningan || 0) >= 28;
          const leafFill =
            hasChlorosis && idx === 5
              ? '#EAB308'
              : hasChlorosis && idx === 1
              ? '#84CC16'
              : idx % 2 === 0
              ? '#22C55E'
              : '#16A34A';

          return viewMode === '3dgs' ? (
            <g key={idx} opacity="0.6">
              <circle cx={cx - 6} cy={cy} r="2.2" fill="#10B981" />
              <circle cx={cx + 5} cy={cy - 3} r="2.5" fill={leafFill} />
              <circle cx={cx} cy={cy + 4} r="2" fill="#059669" />
            </g>
          ) : (
            <ellipse
              key={idx}
              cx={cx}
              cy={cy}
              rx={leaf.rx}
              ry={leaf.ry}
              transform={`rotate(${leaf.rot} ${cx} ${cy})`}
              fill={leafFill}
              opacity="0.88"
            />
          );
        })}

        {!pot.isFruiting &&
          [-25, 0, 24, -14, 18].map((bx, i) => (
            <g
              key={i}
              transform={`translate(${160 + bx * Math.cos(rad + i)}, ${90 + i * 14})`}
            >
              <circle cx="0" cy="0" r="4.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
              <circle cx="0" cy="0" r="1.5" fill="#FACC15" />
            </g>
          ))}

        {projectedFruits.map((fruit) => {
          if (viewMode === 'rgb' && fruit.isOccluded) return null;

          return (
            <g
              key={fruit.id}
              transform={`translate(${fruit.screenX}, ${fruit.screenY}) scale(${fruit.scale})`}
            >
              {viewMode === '3dgs' ? (
                <g filter="url(#glowPoint)">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="4.2"
                    ry="9.5"
                    transform={`rotate(${fruit.tilt})`}
                    fill={fruit.color}
                    opacity="0.92"
                  />
                  <circle cx="0" cy="-2" r="2" fill="#FFFFFF" opacity="0.7" />
                </g>
              ) : (
                <g transform={`rotate(${fruit.tilt})`}>
                  <path d="M -2 -8 L 2 -8 L 0 -12 Z" fill="#15803D" />
                  <path
                    d="M -3.2 -7 C -3.8 0, -2.2 7, 0 11 C 2.2 7, 3.8 0, 3.2 -7 Z"
                    fill={fruit.color}
                    stroke="rgba(15,23,42,0.22)"
                    strokeWidth="0.6"
                  />
                  <ellipse cx="-1" cy="-2" rx="0.8" ry="3.2" fill="rgba(255,255,255,0.45)" />
                </g>
              )}

              {showMlOverlay && (
                <rect
                  x="-7"
                  y="-12"
                  width="14"
                  height="24"
                  rx="2"
                  fill="none"
                  stroke={fruit.color}
                  strokeWidth="1.2"
                  strokeDasharray={viewMode === '3dgs' ? '2 1' : 'none'}
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] z-20">
        <div
          className={`px-2.5 py-1 rounded-lg font-medium backdrop-blur-md truncate ${
            viewMode === '3dgs'
              ? 'bg-slate-800/90 text-sky-300 border border-slate-700'
              : 'bg-white/95 text-slate-700 border border-slate-200/80'
          }`}
        >
          {stageBannerText()}
        </div>

        <div
          className={`px-2.5 py-1 rounded-lg font-mono tabular-nums font-semibold backdrop-blur-md shrink-0 ${
            viewMode === '3dgs'
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
              : 'bg-[#284B7A]/10 text-[#284B7A]'
          }`}
        >
          Frame {isScanning ? scanShot : totalShots}/{totalShots}
        </div>
      </div>
    </div>
  );
}
