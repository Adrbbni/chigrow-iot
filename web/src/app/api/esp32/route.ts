import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { targetEndpoint, payload } = body as {
      targetEndpoint?: string;
      payload?: Record<string, unknown>;
    };

    if (targetEndpoint && targetEndpoint.startsWith('http')) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1500);
        const espRes = await fetch(targetEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload ?? {}),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (espRes.ok) {
          const data = await espRes.json().catch(() => ({ status: 'READY_TO_CAPTURE' }));
          return NextResponse.json({
            ok: true,
            source: 'esp32_hardware',
            response: data,
          });
        }
      } catch {
        // Fallback ke respons simulator closed-loop lokal bila ESP32 belum terhubung di jaringan
      }
    }

    const cmd = payload?.cmd ?? 'UNKNOWN';
    return NextResponse.json({
      ok: true,
      source: 'closed_loop_simulator',
      response: {
        status: cmd === 'ABORT_SCAN' ? 'ABORTED' : 'READY_TO_CAPTURE',
        pin_enable: cmd === 'ABORT_SCAN' ? 'RELEASED_HIGH' : 'LOCKED_LOW',
        angle: payload?.target_angle ?? 0,
        echo_cmd: cmd,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Payload JSON tidak valid' },
      { status: 400 }
    );
  }
}
