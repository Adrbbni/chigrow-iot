'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Box,
  Camera,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  Layers,
  LayoutDashboard,
  Lock,
  Play,
  RefreshCw,
  RotateCw,
  Settings,
  Sprout,
  Square,
  Sun,
  Video,
  VideoOff,
  Wifi,
  X,
} from 'lucide-react';
import {
  FRUIT_CATEGORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_POTS_DATA,
  LEAF_CATEGORIES,
  SCAN_PRESETS,
} from '@/constants/chigrowData';
import {
  getLeafDiagnosis,
  getTotalFruits,
  segmentRgbImageData,
} from '@/lib/colorVision';
import {
  CapturedFrameItem,
  FruitCounts,
  LeafDistribution,
  NavTab,
  PotData,
  ProtocolPacket,
  ScanNotification,
  ScanStage,
} from '@/types/chigrow';
import { ChiliScannerViewport } from '@/components/dashboard/ChiliScannerViewport';
import { ClosedLoopStages } from '@/components/dashboard/ClosedLoopStages';
import { EspProtocolMonitor } from '@/components/dashboard/EspProtocolMonitor';
import { PotDirectorySection } from '@/components/dashboard/PotDirectorySection';
import { MlResultsTab } from '@/components/ml/MlResultsTab';
import { SettingsTab } from '@/components/settings/SettingsTab';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

export function ChiGrowApp() {
  const [activeNav, setActiveNav] = useState<NavTab>('dashboard');
  const [now, setNow] = useState<Date | null>(null);

  const [pots, setPots] = useState<PotData[]>(INITIAL_POTS_DATA);
  const [selectedPotId, setSelectedPotId] = useState<string>('P01');

  const [selectedPresetId, setSelectedPresetId] = useState<string>('15_shots');
  const activePreset = useMemo(
    () => SCAN_PRESETS.find((p) => p.id === selectedPresetId) || SCAN_PRESETS[0],
    [selectedPresetId]
  );
  const totalShots = activePreset.totalShots;
  const angleStepDeg = activePreset.angleStep;

  const [settlingMs, setSettlingMs] = useState<number>(250);
  const [espConnectionMode, setEspConnectionMode] = useState<
    'simulasi_closed_loop' | 'http_esp32'
  >('simulasi_closed_loop');
  const [espEndpoint, setEspEndpoint] = useState<string>('http://192.168.4.1/api/scan');

  const [scanStage, setScanStage] = useState<ScanStage>('IDLE');
  const [angle, setAngle] = useState<number>(0);
  const [scanShot, setScanShot] = useState<number>(0);
  const [isBatchScanning, setIsBatchScanning] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'rgb' | '3dgs'>('rgb');
  const [motorEnablePinLocked, setMotorEnablePinLocked] = useState<boolean>(true);
  const [protocolPackets, setProtocolPackets] = useState<ProtocolPacket[]>([
    {
      id: 'init-0',
      direction: 'RX',
      timestamp: '09:40:00',
      payload: '{"device":"ESP32-CHIGROW","driver":"TMC2209_GT2","status":"STANDBY"}',
      note: 'ESP32 siap menerima perintah START_SCAN',
    },
  ]);

  const [capturedQueue, setCapturedQueue] = useState<CapturedFrameItem[]>([]);

  const [cameraSourceMode, setCameraSourceMode] = useState<'simulasi' | 'real'>('simulasi');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string>('');
  const [cameraActive, setCameraActive] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortScanRef = useRef<boolean>(false);

  const [notifications, setNotifications] = useState<ScanNotification[]>(
    INITIAL_NOTIFICATIONS
  );
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [bellAnimating, setBellAnimating] = useState<boolean>(false);
  const [toastBanner, setToastBanner] = useState<{
    potName: string;
    summary: string;
  } | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const [ledRingOn, setLedRingOn] = useState<boolean>(true);
  const [mlOverlayOn, setMlOverlayOn] = useState<boolean>(true);
  const [auto3dgsReconstruct, setAuto3dgsReconstruct] = useState<boolean>(true);
  const [autoNextPot, setAutoNextPot] = useState<boolean>(false);

  const [confThreshold, setConfThreshold] = useState<number>(85);
  const [iouThreshold, setIouThreshold] = useState<number>(45);

  const isScanningBusy = scanStage !== 'IDLE' && scanStage !== 'COMPLETED';

  const selectedPot = useMemo(
    () => pots.find((p) => p.id === selectedPotId) || pots[0],
    [pots, selectedPotId]
  );

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!toastBanner) return;
    const t = setTimeout(() => setToastBanner(null), 5000);
    return () => clearTimeout(t);
  }, [toastBanner]);

  const appendPacket = useCallback(
    (direction: 'TX' | 'RX' | 'AI', payload: string, note: string) => {
      const ts = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setProtocolPackets((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          direction,
          timestamp: ts,
          payload,
          note,
        },
        ...prev.slice(0, 17),
      ]);
    },
    []
  );

  const stopRealCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startRealCamera = useCallback(
    async (deviceIdOverride = '') => {
      setCameraError('');
      stopRealCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Browser tidak mendukung akses kamera eksternal (getUserMedia).');
        return false;
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: deviceIdOverride
            ? {
                deviceId: { exact: deviceIdOverride },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }
            : { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setCameraActive(true);

        if (navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setVideoDevices(videoInputs);
          if (!deviceIdOverride && videoInputs.length > 0) {
            const activeTrack = stream.getVideoTracks()[0];
            const currentId =
              activeTrack?.getSettings()?.deviceId || videoInputs[0].deviceId;
            setSelectedDeviceId(currentId);
          }
        }
        return true;
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Izin kamera ditolak atau kamera eksternal belum terhubung.';
        setCameraError(msg);
        setCameraActive(false);
        return false;
      }
    },
    [stopRealCamera]
  );

  useEffect(() => {
    if (cameraSourceMode === 'real') {
      startRealCamera(selectedDeviceId);
    } else {
      stopRealCamera();
    }
    return () => {
      stopRealCamera();
    };
  }, [cameraSourceMode, selectedDeviceId, startRealCamera, stopRealCamera]);

  const extractFrameFromCamera = (shotIdx: number, potObj: PotData) => {
    if (
      cameraSourceMode === 'real' &&
      videoRef.current &&
      hiddenCanvasRef.current &&
      cameraActive
    ) {
      const video = videoRef.current;
      const canvas = hiddenCanvasRef.current;
      const width = video.videoWidth || 640;
      const height = video.videoHeight || 480;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, width, height);
        const sampleSize = Math.floor(Math.min(width, height) * 0.55);
        const startX = Math.floor((width - sampleSize) / 2);
        const startY = Math.floor((height - sampleSize) / 2);
        const imgData = ctx.getImageData(startX, startY, sampleSize, sampleSize).data;

        const seg = segmentRgbImageData(imgData);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        return {
          image: dataUrl,
          countsEst: seg.countsEst,
          leafEst: seg.leafEst,
          inView: seg.inView,
          dominantHue: seg.dominantHue,
        };
      }
    }

    const angleIdx = (shotIdx - 1) % potObj.angleDetections.length;
    const inView = potObj.angleDetections[angleIdx] ?? 5;
    return {
      image: null,
      countsEst: potObj.counts,
      leafEst: potObj.leafDist,
      inView,
      dominantHue: potObj.meanHsv.h,
    };
  };

  const waitMs = (ms: number) =>
    new Promise<boolean>((resolve) => {
      setTimeout(() => {
        resolve(!abortScanRef.current);
      }, ms);
    });

  const sendCommandToEsp32 = async (
    cmdPayload: Record<string, unknown>,
    note: string
  ) => {
    const jsonStr = JSON.stringify(cmdPayload);
    appendPacket('TX', jsonStr, note);

    if (espConnectionMode === 'http_esp32') {
      try {
        const res = await fetch('/api/esp32', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetEndpoint: espEndpoint.trim(),
            payload: cmdPayload,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          appendPacket(
            'RX',
            JSON.stringify(data.response),
            `Respons (${data.source}) diterima`
          );
        }
      } catch {
        appendPacket(
          'RX',
          '{"status":"READY_TO_CAPTURE","mode":"fallback_sim"}',
          'Melanjutkan handshake closed-loop internal'
        );
      }
    }
  };

  const runClosedLoopScan = async (targetPotId: string, continueBatch = false) => {
    if (isScanningBusy) return;
    abortScanRef.current = false;

    const targetPot = pots.find((p) => p.id === targetPotId) || pots[0];
    setSelectedPotId(targetPotId);
    setViewMode('rgb');
    setCapturedQueue([]);
    setScanShot(0);
    setAngle(0);

    // Tahap 1: START_SCAN
    setScanStage('INIT_START_SCAN');
    if (cameraSourceMode === 'real' && !cameraActive) {
      await startRealCamera(selectedDeviceId);
    }

    await sendCommandToEsp32(
      {
        cmd: 'START_SCAN',
        pot_id: targetPotId,
        steps_per_shot: activePreset.stepsPerShot,
        angle_per_shot: angleStepDeg,
        total_shots: totalShots,
      },
      `Inisialisasi scan 360° untuk ${targetPot.name}`
    );
    if (!(await waitMs(180))) return;

    // Tahap 2: Kunci Sudut Awal 0° (ENABLE LOW)
    setScanStage('LOCK_ZERO_READY');
    setMotorEnablePinLocked(true);
    appendPacket(
      'RX',
      JSON.stringify({
        status: 'READY_TO_CAPTURE',
        pin_enable: 'LOCKED_LOW',
        angle: 0,
        shot: 1,
      }),
      'Piringan pot terkunci stabil di 0°'
    );
    if (!(await waitMs(160))) return;

    const sessionFrames: CapturedFrameItem[] = [];
    const multiViewFruitSamples: FruitCounts[] = [];
    let latestLeafDist = targetPot.leafDist;

    // Tahap 2 & 3: Loop Berhenti – Potret – Putar – Stabilisasi hingga 360°
    for (let shot = 1; shot <= totalShots; shot++) {
      if (abortScanRef.current) break;

      const currentAngle = (shot - 1) * angleStepDeg;
      setAngle(currentAngle);
      setScanShot(shot);

      setScanStage('CAPTURE_FRAME');
      const extracted = extractFrameFromCamera(shot, targetPot);
      multiViewFruitSamples.push(extracted.countsEst);
      latestLeafDist = extracted.leafEst;

      const totalPotFruits = Math.max(1, getTotalFruits(extracted.countsEst));
      const occlusionPct = targetPot.isFruiting
        ? Math.max(
            12,
            Math.min(68, 100 - Math.round((extracted.inView / totalPotFruits) * 100))
          )
        : 0;

      const frameRecord: CapturedFrameItem = {
        shotIndex: shot,
        potId: targetPotId,
        angle: currentAngle,
        image: extracted.image,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        detectedFruitsInView: extracted.inView,
        occlusionPct,
        dominantHue: extracted.dominantHue,
      };

      sessionFrames.push(frameRecord);
      setCapturedQueue([...sessionFrames]);

      if (!(await waitMs(140))) return;

      const nextAngleDeg = shot * angleStepDeg;
      setScanStage('ROTATING_STEPPER');
      await sendCommandToEsp32(
        {
          cmd: 'NEXT_ANGLE',
          from_angle: currentAngle,
          target_angle: nextAngleDeg,
          pulses: activePreset.stepsPerShot,
        },
        shot < totalShots
          ? `Putar stepper +${angleStepDeg}° menuju ${nextAngleDeg}°`
          : 'Putar penutup kembali ke titik awal 360° (0°)'
      );

      if (!(await waitMs(130))) return;
      setAngle(nextAngleDeg === 360 ? 360 : nextAngleDeg);

      if (shot < totalShots) {
        setScanStage('SETTLING_PAUSE');
        if (!(await waitMs(settlingMs))) return;
        appendPacket(
          'RX',
          JSON.stringify({
            status: 'READY_TO_CAPTURE',
            angle: nextAngleDeg,
            settled_ms: settlingMs,
            shot: shot + 1,
          }),
          `Getaran daun stabil (${settlingMs} ms) • Siap jepret sudut ${nextAngleDeg}°`
        );
      }
    }

    if (abortScanRef.current) {
      setScanStage('IDLE');
      return;
    }

    // Tahap 4: Pipeline AI, 3DGS & Segmentasi HSV/RGB
    setScanStage('PROCESSING_3DGS_ML');
    appendPacket(
      'AI',
      JSON.stringify({
        pipeline: '3DGS_MultiView_Seg_HSV',
        input_frames: sessionFrames.length,
        classes_fruit: 3,
        classes_leaf: 4,
      }),
      `Memproses ${sessionFrames.length} foto keliling dengan 3D Gaussian Splatting & segmentasi HSV`
    );

    if (!(await waitMs(520))) return;

    const finalCounts: FruitCounts =
      cameraSourceMode === 'real' && multiViewFruitSamples.length > 0
        ? {
            hijau: Math.max(...multiViewFruitSamples.map((s) => s.hijau), 0),
            hijauKemerahan: Math.max(
              ...multiViewFruitSamples.map((s) => s.hijauKemerahan),
              0
            ),
            merah: Math.max(...multiViewFruitSamples.map((s) => s.merah), 0),
          }
        : targetPot.counts;

    const raw2dSum = sessionFrames.reduce((acc, f) => acc + f.detectedFruitsInView, 0);
    const totalUniqueFruits = getTotalFruits(finalCounts);
    const updatedConf = Number(
      Math.min(
        99.1,
        Math.max(94.2, targetPot.confidence + (Math.random() * 0.8 - 0.25))
      ).toFixed(1)
    );
    const timeStr =
      new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB';

    // Tahap 5: Update Real-Time Dashboard & Notifikasi
    setPots((prev) =>
      prev.map((p) => {
        if (p.id !== targetPotId) return p;
        return {
          ...p,
          scanned: true,
          lastScanned: timeStr,
          confidence: updatedConf,
          raw2dDetections: raw2dSum,
          isFruiting: totalUniqueFruits > 0,
          fruitingStatus:
            totalUniqueFruits === 0
              ? 'Belum Berbuah (Berbunga)'
              : finalCounts.merah >= 8
              ? 'Siap Panen Optimal'
              : 'Sedang Berbuah',
          counts: finalCounts,
          leafDist: latestLeafDist,
          angleDetections: sessionFrames.map((f) => f.detectedFruitsInView),
        };
      })
    );

    if (auto3dgsReconstruct && cameraSourceMode === 'simulasi') {
      setViewMode('3dgs');
    }

    setScanStage('COMPLETED');
    appendPacket(
      'AI',
      JSON.stringify({
        pot: targetPotId,
        unique_fruits_3dgs: totalUniqueFruits,
        fruit_classes: finalCounts,
        leaf_classes_pct: latestLeafDist,
      }),
      `Hasil dikirim ke dashboard: ${totalUniqueFruits} buah unik & daun sehat ${latestLeafDist.hijau}%`
    );

    const summaryMsg = `${totalUniqueFruits} buah (${finalCounts.merah} Merah, ${finalCounts.hijauKemerahan} H. Kemerahan, ${finalCounts.hijau} Hijau) • Daun Sehat ${latestLeafDist.hijau}%`;

    setBellAnimating(false);
    requestAnimationFrame(() => setBellAnimating(true));
    setToastBanner({
      potName: targetPot.name,
      summary: summaryMsg,
    });

    setNotifications((prev) => [
      {
        id: Date.now(),
        pot: targetPotId,
        title: `Pemindaian 360° ${targetPot.name} Selesai (${sessionFrames.length} Sudut)`,
        detail: summaryMsg,
        time: 'Baru saja',
        dotColor: totalUniqueFruits > 0 ? '#16A34A' : '#EAB308',
        unread: true,
      },
      ...prev.slice(0, 9),
    ]);

    const currentIndex = pots.findIndex((p) => p.id === targetPotId);
    if (
      (continueBatch || autoNextPot) &&
      currentIndex < pots.length - 1 &&
      !abortScanRef.current
    ) {
      const nextPot = pots[currentIndex + 1];
      setTimeout(() => {
        if (!abortScanRef.current) {
          setScanStage('IDLE');
          runClosedLoopScan(nextPot.id, continueBatch);
        }
      }, 650);
    } else {
      setIsBatchScanning(false);
    }
  };

  const handleStopScan = () => {
    abortScanRef.current = true;
    setIsBatchScanning(false);
    setScanStage('IDLE');
    sendCommandToEsp32({ cmd: 'ABORT_SCAN' }, 'Pemindaian dihentikan oleh pengguna');
  };

  const handleScanAllPots = () => {
    if (isScanningBusy) return;
    setIsBatchScanning(true);
    runClosedLoopScan('P01', true);
  };

  const aggregateStats = useMemo(() => {
    const totals: FruitCounts = { hijau: 0, hijauKemerahan: 0, merah: 0 };
    const leafSum: LeafDistribution = {
      hijau: 0,
      hijauKekuningan: 0,
      kuning: 0,
      coklat: 0,
    };
    let fruitingPotsCount = 0;
    let scannedPotsCount = 0;
    let raw2dTotal = 0;
    let confSum = 0;

    pots.forEach((p) => {
      if (p.isFruiting) fruitingPotsCount++;
      if (p.scanned) scannedPotsCount++;
      raw2dTotal += p.raw2dDetections;
      confSum += p.confidence;

      totals.hijau += p.counts.hijau;
      totals.hijauKemerahan += p.counts.hijauKemerahan;
      totals.merah += p.counts.merah;

      leafSum.hijau += p.leafDist.hijau;
      leafSum.hijauKekuningan += p.leafDist.hijauKekuningan;
      leafSum.kuning += p.leafDist.kuning;
      leafSum.coklat += p.leafDist.coklat;
    });

    const grandTotal = getTotalFruits(totals);
    const harvestReady = totals.merah + totals.hijauKemerahan;
    const hAvg = Math.round(leafSum.hijau / pots.length);
    const hkAvg = Math.round(leafSum.hijauKekuningan / pots.length);
    const kAvg = Math.round(leafSum.kuning / pots.length);
    const avgLeafDist: LeafDistribution = {
      hijau: hAvg,
      hijauKekuningan: hkAvg,
      kuning: kAvg,
      coklat: Math.max(0, 100 - (hAvg + hkAvg + kAvg)),
    };

    return {
      totals,
      grandTotal,
      fruitingPotsCount,
      scannedPotsCount,
      harvestReady,
      avgLeafDist,
      raw2dTotal,
      avgConfidence: (confSum / pots.length).toFixed(1),
    };
  }, [pots]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const formattedTime = now
    ? now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '--:--:--';

  const formattedDate = now
    ? now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const navItems: Array<{
    id: NavTab;
    label: string;
    sublabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard Pindai',
      sublabel: 'Kontrol 360° & Daftar Pot',
      icon: LayoutDashboard,
    },
    {
      id: 'ml_results',
      label: 'Hasil Machine Learning',
      sublabel: '3DGS • Segmentasi HSV/RGB',
      icon: Cpu,
    },
    {
      id: 'settings',
      label: 'Pengaturan Sistem',
      sublabel: 'ESP32 Closed-Loop & Threshold',
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-[#EDF1F5] text-[#1E293B] font-sans flex flex-col lg:flex-row selection:bg-[#284B7A] selection:text-white">
      <canvas ref={hiddenCanvasRef} className="hidden" />

      {toastBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white rounded-2xl p-4 shadow-xl border border-slate-700 flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs flex-1">
            <p className="font-bold text-white">
              Pemindaian {toastBanner.potName} Selesai!
            </p>
            <p className="text-slate-300 mt-0.5 leading-relaxed">
              {toastBanner.summary}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveNav('ml_results');
                setToastBanner(null);
              }}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
            >
              <span>Buka Detail Hasil ML</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToastBanner(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <aside className="w-full lg:w-[272px] bg-[#F4F7FA] border-b lg:border-b-0 lg:border-r border-slate-200/80 flex flex-col justify-between shrink-0">
        <div>
          <div className="px-6 pt-6 pb-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#284B7A] flex items-center justify-center text-white shadow-md shadow-[#284B7A]/20">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#1E293B] leading-none">
                CHIGROW
              </h1>
              <p className="text-[11px] font-medium text-slate-500 mt-1">
                Hydroponic 360° 3DGS Scanner
              </p>
            </div>
          </div>

          <nav
            aria-label="Navigasi Utama"
            className="mt-2 pr-4 space-y-1.5 flex lg:block overflow-x-auto pb-2 lg:pb-0"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`flex items-center gap-3.5 px-6 py-3 text-left transition-all duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#284B7A] ${
                    isActive
                      ? 'bg-[#284B7A] text-white rounded-r-full shadow-md shadow-[#284B7A]/20 w-full'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-r-full w-full'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                  />
                  <div>
                    <span className="text-sm font-semibold block leading-tight">
                      {item.label}
                    </span>
                    <span
                      className={`text-[10px] hidden lg:block mt-0.5 ${
                        isActive ? 'text-sky-200' : 'text-slate-400'
                      }`}
                    >
                      {item.sublabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-5 space-y-3">
          <div className="bg-white rounded-2xl p-4 shadow-[0_6px_20px_rgba(15,23,42,0.04)] border border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">ESP32 Stepper Rig</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                CLOSED-LOOP
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Mode Berhenti–Potret–Putar • {totalShots} foto / 360° (step {angleStepDeg}°) • Stabilisasi {settlingMs} ms
            </p>
            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Pot Terpindai</span>
                <span className="font-bold tabular-nums text-[#284B7A]">
                  {aggregateStats.scannedPotsCount} / {pots.length} Pot
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Total Buah 3DGS</span>
                <span className="font-bold tabular-nums text-emerald-700">
                  {aggregateStats.grandTotal} Buah
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/85 backdrop-blur-md border-b border-slate-200/70 px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Clock className="w-4 h-4 text-[#284B7A]" />
              <span className="font-mono tabular-nums">{formattedTime} WIB</span>
            </div>
            <span className="text-xs sm:text-sm text-slate-500 font-medium hidden sm:inline">
              {formattedDate}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-3 py-1 rounded-full">
              <Wifi className="w-3.5 h-3.5" />
              ESP32 + Kamera • Siap
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isScanningBusy ? (
              <button
                type="button"
                onClick={handleStopScan}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Hentikan Scan ({selectedPot.id})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleScanAllPots}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#284B7A] hover:bg-[#1E3A60] text-white transition-all shadow-sm shadow-[#284B7A]/20 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isBatchScanning ? 'animate-spin' : ''}`}
                />
                <span>Scan Otomatis P01–P10</span>
              </button>
            )}

            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => {
                  setBellAnimating(false);
                  requestAnimationFrame(() => setBellAnimating(true));
                  setNotifOpen((prev) => !prev);
                }}
                aria-label="Notifikasi Pemindaian"
                className={`relative p-2.5 rounded-2xl border transition-all duration-200 cursor-pointer ${
                  notifOpen
                    ? 'bg-[#284B7A] text-white border-[#284B7A] shadow-md'
                    : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200/90'
                }`}
              >
                <Bell className={`w-4 h-4 ${bellAnimating ? 'animate-bell-ring' : ''}`} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white rounded-3xl shadow-[0_18px_45px_rgba(15,23,42,0.16)] border border-slate-100 z-50 overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Notifikasi Hasil Scan
                      </span>
                      {unreadCount > 0 && (
                        <span className="text-[10px] font-bold bg-[#284B7A]/10 text-[#284B7A] px-2 py-0.5 rounded-full">
                          {unreadCount} Baru
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNotifications((prev) =>
                              prev.map((n) => ({ ...n, unread: false }))
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#284B7A] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Tandai dibaca</span>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Tutup panel notifikasi"
                        onClick={() => setNotifOpen(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedPotId(item.pot);
                          setNotifications((prev) =>
                            prev.map((n) =>
                              n.id === item.id ? { ...n, unread: false } : n
                            )
                          );
                          setActiveNav('ml_results');
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                          item.unread
                            ? 'bg-sky-50/50 hover:bg-sky-50/90'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: item.dotColor }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#284B7A]">
                              {item.pot}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {item.time}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-800 mt-0.5">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                            {item.detail}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-7 space-y-6 max-w-[1600px] w-full mx-auto">
          {activeNav !== 'settings' && (
            <section
              aria-label="Pemilih Nomor Pot"
              className="bg-white rounded-3xl p-4 sm:px-6 shadow-[0_8px_24px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#284B7A]/10 text-[#284B7A] flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800">
                    Pilih Pot Tanaman Cabai (P01 – P10)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Pilih nomor pot untuk memulai Scan 360° atau meninjau hasil ekstraksi ML &amp; 3DGS
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {pots.map((pot) => {
                  const isSelected = pot.id === selectedPotId;
                  const total = getTotalFruits(pot.counts);
                  return (
                    <button
                      key={pot.id}
                      type="button"
                      disabled={isScanningBusy}
                      onClick={() => setSelectedPotId(pot.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer disabled:opacity-60 ${
                        isSelected
                          ? 'bg-[#284B7A] text-white border-[#284B7A] shadow-sm shadow-[#284B7A]/20'
                          : 'bg-[#F8FAFC] text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <span>{pot.id}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : !pot.scanned
                            ? 'bg-slate-200 text-slate-600'
                            : pot.isFruiting
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {total}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeNav === 'dashboard' && (
            <div className="space-y-6">
              <ClosedLoopStages
                scanStage={scanStage}
                scanShot={scanShot}
                totalShots={totalShots}
                angleStepDeg={angleStepDeg}
                settlingMs={settlingMs}
                potName={selectedPot.name}
              />

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-800">
                          Viewport Pemindaian 360° ({selectedPot.name})
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            selectedPot.scanned
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {selectedPot.scanned
                            ? `Terpindai (${selectedPot.lastScanned})`
                            : 'Menunggu Pindai'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {cameraSourceMode === 'real'
                          ? `Stream Kamera Eksternal Aktif • Pengambilan otomatis ${totalShots} sudut tanpa blur`
                          : `Simulasi Turntable Stepper GT2 & Rekonstruksi 3DGS (${totalShots} gambar @ ${angleStepDeg}°)`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="flex items-center bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setCameraSourceMode('simulasi')}
                          className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                            cameraSourceMode === 'simulasi'
                              ? 'bg-white text-slate-800 shadow-sm'
                              : 'text-slate-500 hover:text-slate-700'
                          }`}
                        >
                          Simulasi 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => setCameraSourceMode('real')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                            cameraSourceMode === 'real'
                              ? 'bg-[#284B7A] text-white shadow-sm'
                              : 'text-slate-500 hover:text-slate-700'
                          }`}
                        >
                          <Video className="w-3 h-3" />
                          <span>Kamera Eksternal</span>
                        </button>
                      </div>

                      {cameraSourceMode === 'simulasi' && (
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setViewMode('rgb')}
                            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                              viewMode === 'rgb'
                                ? 'bg-white text-slate-800 shadow-sm'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            RGB
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('3dgs')}
                            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                              viewMode === '3dgs'
                                ? 'bg-[#284B7A] text-white shadow-sm'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            3DGS
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {cameraSourceMode === 'real' ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200/80">
                        <Camera className="w-4 h-4 text-[#284B7A] shrink-0 ml-1" />
                        <label htmlFor="camera-select" className="sr-only">
                          Pilih Perangkat Kamera Eksternal
                        </label>
                        <select
                          id="camera-select"
                          value={selectedDeviceId}
                          onChange={(e) => setSelectedDeviceId(e.target.value)}
                          className="flex-1 bg-transparent text-xs font-semibold text-slate-700 focus:outline-none truncate cursor-pointer"
                        >
                          {videoDevices.length === 0 ? (
                            <option value="">Mendeteksi kamera USB / webcam...</option>
                          ) : (
                            videoDevices.map((dev, idx) => (
                              <option key={dev.deviceId || idx} value={dev.deviceId}>
                                {dev.label || `Kamera Eksternal #${idx + 1}`}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={() => startRealCamera(selectedDeviceId)}
                          title="Muat Ulang Stream Kamera"
                          aria-label="Muat Ulang Stream Kamera"
                          className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-[#284B7A] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="relative w-full h-[270px] sm:h-[290px] rounded-2xl overflow-hidden bg-slate-900 border border-slate-700 flex items-center justify-center">
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          className={`w-full h-full object-cover ${
                            cameraActive ? 'block' : 'hidden'
                          }`}
                        />

                        {cameraActive && (
                          <>
                            <div className="absolute top-3 left-3 flex items-center gap-2 bg-slate-900/85 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-xs font-semibold">
                              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                              <span>
                                {isScanningBusy
                                  ? `CLOSED-LOOP (${scanShot}/${totalShots}) • ${selectedPot.id}`
                                  : `STREAM KAMERA EKSTERNAL • ${selectedPot.id}`}
                              </span>
                            </div>

                            <div className="absolute top-3 right-3 bg-white/95 text-slate-800 px-2.5 py-1 rounded-xl text-[11px] font-mono tabular-nums font-bold">
                              Sudut {Math.round(angle)}°
                            </div>

                            <div className="w-48 h-48 border-2 border-dashed border-sky-400/90 rounded-2xl pointer-events-none flex flex-col items-center justify-between p-2.5 bg-sky-400/5">
                              <span className="text-[10px] font-bold text-sky-200 bg-slate-900/75 px-2 py-0.5 rounded-md">
                                {scanStage === 'SETTLING_PAUSE'
                                  ? `Stabilisasi Getaran (${settlingMs} ms)...`
                                  : scanStage === 'CAPTURE_FRAME'
                                  ? `READY_TO_CAPTURE • Jepret ${angle}°`
                                  : 'Area Fokus Tanaman Cabai'}
                              </span>
                              <span className="text-[10px] text-sky-200/90 bg-slate-900/60 px-2 py-0.5 rounded-md">
                                ROI Segmentasi HSV Buah &amp; Daun
                              </span>
                            </div>
                          </>
                        )}

                        {!cameraActive && (
                          <div className="p-5 text-center space-y-2.5 max-w-xs">
                            <div className="w-11 h-11 rounded-2xl bg-slate-800 text-amber-400 flex items-center justify-center mx-auto">
                              <VideoOff className="w-5 h-5" />
                            </div>
                            <p className="text-xs font-semibold text-white">
                              {cameraError || 'Menghubungkan ke kamera eksternal...'}
                            </p>
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => startRealCamera(selectedDeviceId)}
                                className="px-3.5 py-1.5 rounded-xl bg-[#284B7A] text-white text-xs font-semibold hover:bg-sky-600 cursor-pointer"
                              >
                                Coba Lagi
                              </button>
                              <button
                                type="button"
                                onClick={() => setCameraSourceMode('simulasi')}
                                className="px-3.5 py-1.5 rounded-xl bg-slate-700 text-slate-200 text-xs font-semibold hover:bg-slate-600 cursor-pointer"
                              >
                                Gunakan Simulasi
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <ChiliScannerViewport
                      pot={selectedPot}
                      angle={angle}
                      scanStage={scanStage}
                      scanShot={scanShot}
                      totalShots={totalShots}
                      ledOn={ledRingOn}
                      motorLocked={motorEnablePinLocked}
                      showMlOverlay={mlOverlayOn}
                      viewMode={viewMode}
                    />
                  )}

                  <div className="space-y-3 pt-1">
                    <div className="flex items-center gap-3">
                      <label
                        htmlFor="stepper-angle-range"
                        className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                      >
                        Posisi Piringan:
                      </label>
                      <input
                        id="stepper-angle-range"
                        type="range"
                        min="0"
                        max="360"
                        step={angleStepDeg}
                        disabled={isScanningBusy}
                        value={angle}
                        onChange={(e) => setAngle(Number(e.target.value))}
                        className="w-full accent-[#284B7A] cursor-pointer disabled:opacity-50"
                      />
                      <span className="text-xs font-mono tabular-nums font-bold text-slate-700 w-12 text-right">
                        {Math.round(angle)}°
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => runClosedLoopScan(selectedPot.id, false)}
                        disabled={
                          isScanningBusy || (cameraSourceMode === 'real' && !cameraActive)
                        }
                        className={`flex-1 py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          isScanningBusy
                            ? 'bg-sky-100 text-[#284B7A] cursor-wait'
                            : cameraSourceMode === 'real' && !cameraActive
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-[#284B7A] hover:bg-[#1E3A60] text-white shadow-md shadow-[#284B7A]/20'
                        }`}
                      >
                        {isScanningBusy ? (
                          <>
                            <RotateCw className="w-4 h-4 animate-spin" />
                            <span>
                              Memproses Closed-Loop ({scanShot}/{totalShots} •{' '}
                              {Math.round(angle)}°)...
                            </span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>
                              Mulai Scan 360° — {selectedPot.name} ({totalShots} Gambar)
                            </span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveNav('ml_results')}
                        className="px-4 py-3 rounded-2xl text-xs font-bold border border-[#284B7A]/25 bg-sky-50/70 hover:bg-sky-100/80 text-[#284B7A] transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Cpu className="w-4 h-4" />
                        <span>Hasil ML</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-[11px] mb-2">
                      <span className="font-bold text-slate-700">
                        Antrean Frame Keliling ({capturedQueue.length}/{totalShots} Tersimpan)
                      </span>
                      <span className="text-slate-400 font-mono">
                        0° → {360 - angleStepDeg}° (Step {angleStepDeg}°)
                      </span>
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-[repeat(15,minmax(0,1fr))] gap-1.5">
                      {Array.from({ length: Math.min(totalShots, 15) }, (_, idx) => {
                        const deg = idx * angleStepDeg;
                        const captured = capturedQueue.find(
                          (f) => f.shotIndex === idx + 1
                        );
                        return (
                          <div
                            key={idx}
                            title={`Frame #${idx + 1} (${deg}°)`}
                            className={`h-10 rounded-lg border flex flex-col items-center justify-center text-[9px] font-mono tabular-nums overflow-hidden relative ${
                              captured
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                                : scanShot === idx + 1 && isScanningBusy
                                ? 'bg-sky-100 border-sky-400 text-[#284B7A] animate-pulse font-bold'
                                : 'bg-slate-50 border-slate-200/80 text-slate-400'
                            }`}
                          >
                            {captured?.image ? (
                              <img
                                src={captured.image}
                                alt={`Sudut ${deg} derajat`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <>
                                <span>#{idx + 1}</span>
                                <span>{deg}°</span>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="xl:col-span-5 space-y-6">
                  <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">
                          Ringkasan Fenotipe {selectedPot.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Umur {selectedPot.hst} HST • Tinggi {selectedPot.heightCm} cm • Akurasi 3DGS{' '}
                          <strong className="text-slate-700">
                            {selectedPot.confidence}%
                          </strong>
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                          selectedPot.isFruiting
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {selectedPot.fruitingStatus}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 mt-4">
                      {FRUIT_CATEGORIES.map((cat) => (
                        <div
                          key={cat.key}
                          className="rounded-2xl p-3 border border-slate-100"
                          style={{ backgroundColor: `${cat.bgLight}75` }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-[11px] font-bold text-slate-700 truncate">
                              {cat.label}
                            </span>
                          </div>
                          <p
                            className="text-xl font-extrabold tabular-nums mt-1"
                            style={{ color: cat.textDark }}
                          >
                            {selectedPot.counts[cat.key]}{' '}
                            <span className="text-[10px] font-semibold">buah</span>
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-slate-700">
                          Kondisi Daun Cabai (4 Kelas)
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            getLeafDiagnosis(selectedPot.leafDist).badgeClass
                          }`}
                        >
                          {getLeafDiagnosis(selectedPot.leafDist).badge}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                        {LEAF_CATEGORIES.map((leaf) => {
                          const pct = selectedPot.leafDist[leaf.key] || 0;
                          if (pct <= 0) return null;
                          return (
                            <div
                              key={leaf.key}
                              style={{ width: `${pct}%`, backgroundColor: leaf.color }}
                              title={`Daun ${leaf.label}: ${pct}%`}
                              className="h-full"
                            />
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 mt-2 text-[10px] tabular-nums">
                        {LEAF_CATEGORIES.map((leaf) => (
                          <div key={leaf.key} className="text-slate-600">
                            <span
                              className="inline-block w-2 h-2 rounded-full mr-1"
                              style={{ backgroundColor: leaf.color }}
                            />
                            <span className="font-semibold">
                              {selectedPot.leafDist[leaf.key]}%
                            </span>{' '}
                            <span className="text-slate-400">
                              {leaf.label.split(' ')[0]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <EspProtocolMonitor
                    packets={protocolPackets}
                    motorEnablePinLocked={motorEnablePinLocked}
                  />

                  <div className="bg-white rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between mb-3.5">
                      <h3 className="text-sm font-bold text-slate-800">
                        Kontrol Perangkat Scanning
                      </h3>
                      <span className="text-[11px] text-slate-400 font-medium">
                        ESP32 + Driver Stepper
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8FAFC]">
                        <div className="flex items-center gap-2.5">
                          <Lock className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-700">
                            Kunci Pin ENABLE
                          </span>
                        </div>
                        <ToggleSwitch
                          label="Kunci Pin ENABLE Driver Motor"
                          enabled={motorEnablePinLocked}
                          onChange={setMotorEnablePinLocked}
                        />
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8FAFC]">
                        <div className="flex items-center gap-2.5">
                          <Sun className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-700">
                            Lampu LED Ring
                          </span>
                        </div>
                        <ToggleSwitch
                          label="Nyalakan Lampu LED Ring"
                          enabled={ledRingOn}
                          onChange={setLedRingOn}
                        />
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8FAFC]">
                        <div className="flex items-center gap-2.5">
                          <Eye className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-700">
                            Bounding Box ML
                          </span>
                        </div>
                        <ToggleSwitch
                          label="Tampilkan Overlay Bounding Box ML"
                          enabled={mlOverlayOn}
                          onChange={setMlOverlayOn}
                        />
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8FAFC]">
                        <div className="flex items-center gap-2.5">
                          <Box className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-700">
                            Auto View 3DGS
                          </span>
                        </div>
                        <ToggleSwitch
                          label="Otomatis Tampilkan 3DGS Setelah Scan"
                          enabled={auto3dgsReconstruct}
                          onChange={setAuto3dgsReconstruct}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <PotDirectorySection
                pots={pots}
                selectedPotId={selectedPotId}
                isScanningBusy={isScanningBusy}
                onSelectPot={setSelectedPotId}
                onStartScan={(potId) => runClosedLoopScan(potId, false)}
                onOpenMlResults={(potId) => {
                  setSelectedPotId(potId);
                  setActiveNav('ml_results');
                }}
              />
            </div>
          )}

          {activeNav === 'ml_results' && (
            <MlResultsTab
              pots={pots}
              selectedPot={selectedPot}
              capturedQueue={capturedQueue}
              totalShots={totalShots}
              angleStepDeg={angleStepDeg}
              aggregateStats={aggregateStats}
              onSelectPot={setSelectedPotId}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsTab
              selectedPresetId={selectedPresetId}
              onSelectPreset={setSelectedPresetId}
              activePreset={activePreset}
              settlingMs={settlingMs}
              onChangeSettlingMs={setSettlingMs}
              espConnectionMode={espConnectionMode}
              onChangeEspMode={setEspConnectionMode}
              espEndpoint={espEndpoint}
              onChangeEspEndpoint={setEspEndpoint}
              confThreshold={confThreshold}
              onChangeConfThreshold={setConfThreshold}
              iouThreshold={iouThreshold}
              onChangeIouThreshold={setIouThreshold}
              autoNextPot={autoNextPot}
              onChangeAutoNextPot={setAutoNextPot}
            />
          )}
        </main>
      </div>
    </div>
  );
}
