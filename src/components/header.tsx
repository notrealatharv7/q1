import Image from 'next/image';
import logos from '@/lib/placeholder-images.json';


export function Header() {
  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center gap-3">
        <Image src={logos.dyp.src} alt={logos.dyp.alt} width={32} height={32} className="h-8 w-auto" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Collab Notes
        </h1>
      </div>
    </header>
  );
}
