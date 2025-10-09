

import Image from 'next/image';
import images from '@/lib/placeholder-images.json';

export function Header() {
  const { dypLogo } = images;
  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center gap-3">
        <Image
          src={dypLogo.url}
          width={dypLogo.width}
          height={dypLogo.height}
          alt="DY Patil College of Engineering & Technology Logo"
          data-ai-hint={dypLogo.hint}
        />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Collab Notes
        </h1>
      </div>
    </header>
  );
}
