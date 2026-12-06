'use client';

import React from 'react';
import { Terminal } from 'lucide-react';
import { ProtocolPacket } from '@/types/chigrow';

interface EspProtocolMonitorProps {
  packets: ProtocolPacket[];
  motorEnablePinLocked: boolean;
}

export function EspProtocolMonitor({
  packets,
  motorEnablePinLocked,
}: EspProtocolMonitorProps) {
  return (
    <div className="bg-[#0F172A] text-slate-100 rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-bold tracking-wide uppercase text-sky-300">
            Monitor Handshake JSON ESP32
          </h3>
        </div>
        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
          ENABLE={motorEnablePinLocked ? 'LOW (LOCK)' : 'HIGH (FREE)'}
        </span>
      </div>

      <div className="max-h-36 overflow-y-auto space-y-2 font-mono text-[11px] pr-1">
        {packets.slice(0, 6).map((pkt) => (
          <div
            key={pkt.id}
            className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-2.5"
          >
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
              <span
                className={`font-bold px-1.5 py-0.5 rounded ${
                  pkt.direction === 'TX'
                    ? 'bg-sky-500/20 text-sky-300'
                    : pkt.direction === 'RX'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {pkt.direction === 'TX'
                  ? 'WEB → ESP32'
                  : pkt.direction === 'RX'
                  ? 'ESP32 → WEB'
                  : 'AI PIPELINE'}
              </span>
              <span>{pkt.timestamp}</span>
            </div>
            <p className="text-slate-200 break-all leading-snug">{pkt.payload}</p>
            <p className="text-[10px] text-slate-400 font-sans mt-1">{pkt.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
