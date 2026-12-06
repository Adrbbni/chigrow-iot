import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CHIGROW — IoT Hydroponic 360° 3DGS Chili Scanner',
  description:
    'Dashboard monitoring dan kontrol pemindaian 360 derajat tanaman cabai hidroponik berbasis ESP32 Closed-Loop Stepper, 3D Gaussian Splatting, dan segmentasi warna HSV/RGB.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
