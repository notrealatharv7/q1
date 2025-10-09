

import { Link } from 'lucide-react';

export function Header() {
  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center gap-3">
        <Link className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Collab Notes
        </h1>
      </div>
    </header>
  );
}
