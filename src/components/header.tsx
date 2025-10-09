import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

export function Header() {
  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center gap-3">
        <Image
          src={placeholderImages.logo.src}
          alt="Collab Notes Logo"
          width={placeholderImages.logo.width}
          height={placeholderImages.logo.height}
          className="h-7 w-7 rounded-full"
          data-ai-hint={placeholderImages.logo['data-ai-hint']}
        />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Collab Notes
        </h1>
      </div>
    </header>
  );
}
