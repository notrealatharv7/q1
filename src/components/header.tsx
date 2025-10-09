
'use client';

import { Link, Award } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getUserPoints } from '@/app/actions';

export function Header() {
  const [points, setPoints] = useState(0);
  const [userName, setUserName] = useState('');
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const name = sessionStorage.getItem('userName');
    if (name) {
        setUserName(name);
        const fetchPoints = async () => {
            const { points } = await getUserPoints(name);
            setPoints(points);
        }
        fetchPoints();

        const interval = setInterval(fetchPoints, 5000); // Poll for points every 5 seconds
        return () => clearInterval(interval);
    }
  }, []);

  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
            <Link className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Collab Notes
            </h1>
        </div>
        {isClient && userName && (
            <div className="flex items-center gap-4">
                 <span className="text-sm font-medium text-muted-foreground">{userName}</span>
                 <div className="flex items-center gap-2 text-amber-500 font-bold">
                    <Award className="h-5 w-5"/>
                    <span>{points}</span>
                 </div>
            </div>
        )}
      </div>
    </header>
  );
}
