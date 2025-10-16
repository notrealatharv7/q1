
'use client';

import { Award, Link as LinkIcon, LogOut, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getUserPoints } from '@/app/actions';
import { useAuth, useUser } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';

export function Header() {
  const [points, setPoints] = useState(0);
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [isClient, setIsClient] = useState(false);
  const { user: firebaseUser, loading } = useUser();
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    setIsClient(true);
    let name: string | null = null;
    let uId: string | null = null;
    
    if (firebaseUser) {
        // For logged-in teachers
        name = firebaseUser.displayName;
        uId = firebaseUser.uid;
    } else {
        // For students using sessionStorage
        name = sessionStorage.getItem('userName');
        uId = sessionStorage.getItem('userId');
    }

    if (name) setUserName(name);
    if (uId) setUserId(uId);

  }, [firebaseUser]);

  useEffect(() => {
    if (!userId) return;

    const fetchPoints = async () => {
        const { points: userPoints } = await getUserPoints(userId);
        setPoints(userPoints);
    }
    
    fetchPoints();
    const interval = setInterval(fetchPoints, 5000); // Poll for points every 5 seconds
    return () => clearInterval(interval);

  }, [userId]);


  const handleSignOut = async () => {
    try {
        if (firebaseUser && auth) {
            await signOut(auth);
        }
        sessionStorage.clear();
        router.push('/');
    } catch (error) {
        console.error("Failed to sign out:", error);
    }
  };

  return (
    <header className="py-4 border-b">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
            <LinkIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Collab Notes
            </h1>
        </Link>
        {isClient && (userName || firebaseUser) && (
            <div className="flex items-center gap-4">
                 <Link href="/leaderboard" className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary">
                    <Trophy className="h-5 w-5" />
                    <span>Leaderboard</span>
                 </Link>
                 <span className="text-sm font-medium text-muted-foreground">{userName}</span>
                 <div className="flex items-center gap-2 text-amber-500 font-bold">
                    <Award className="h-5 w-5"/>
                    <span>{points}</span>
                 </div>
                 <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign Out">
                    <LogOut className="h-5 w-5" />
                 </Button>
            </div>
        )}
      </div>
    </header>
  );
}

    