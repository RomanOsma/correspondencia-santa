import { SnowEffect } from '@/components/SnowEffect';
import { SantaApp } from '@/components/SantaApp';

export default function Home() {
  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#0B1D3A] via-[#0D2346] to-[#081326] text-white overflow-x-hidden">
      <SnowEffect />
      <SantaApp />
    </div>
  );
}
