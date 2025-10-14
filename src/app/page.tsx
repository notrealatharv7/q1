
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { authenticateWithCode } from './actions';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useFirebaseApp, useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';

function GoogleSignInButton() {
  const app = useFirebaseApp();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSignIn = () => {
    setError(null);
    startTransition(async () => {
      try {
        const auth = getAuth(app);
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        // After successful sign-in, store the user info before redirecting
        sessionStorage.setItem('isAuthenticated', 'true');
        sessionStorage.setItem('userName', result.user.displayName || 'Teacher');
        sessionStorage.setItem('userRole', 'teacher');
        router.push('/collab');
      } catch (e: any) {
        console.error(e);
        setError(e.message || 'Failed to sign in with Google.');
      }
    });
  };

  return (
    <div className="space-y-4">
      <Button onClick={handleSignIn} size="lg" className="w-full" disabled={isPending}>
        {isPending ? (
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        ) : (
          <>
            <svg className="mr-2" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25C22.56 11.45 22.49 10.68 22.36 9.92H12V14.49H18.02C17.73 16.03 16.87 17.31 15.61 18.11V20.65H19.33C21.45 18.73 22.56 15.77 22.56 12.25Z" fill="#4285F4"/>
                <path d="M12 23C14.97 23 17.45 22.04 19.33 20.65L15.61 18.11C14.56 18.79 13.38 19.18 12 19.18C9.11 19.18 6.64 17.33 5.75 14.88H1.94V17.42C3.83 20.73 7.59 23 12 23Z" fill="#34A853"/>
                <path d="M5.75 14.88C5.56 14.34 5.45 13.77 5.45 13.2C5.45 12.63 5.56 12.06 5.75 11.52V8.98H1.94C1.24 10.26 0.8 11.68 0.8 13.2C0.8 14.72 1.24 16.14 1.94 17.42L5.75 14.88Z" fill="#FBBC05"/>
                <path d="M12 7.22C13.43 7.22 14.65 7.7 15.54 8.52L19.41 4.64C17.45 2.86 14.97 1.8 12 1.8C7.59 1.8 3.83 5.27 1.94 8.98L5.75 11.52C6.64 9.07 9.11 7.22 12 7.22Z" fill="#EA4335"/>
            </svg>
            Sign in with Google
          </>
        )}
      </Button>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Authentication Failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}


export default function LoginPage() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [role, setRole] = useState<'teacher' | 'student'>('student');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { user, loading } = useUser();
  const firestore = useFirestore();

   useEffect(() => {
    // This effect now handles redirection for already logged-in users.
    if (loading) return; // Wait until loading is complete
    
    const isAuthenticated = sessionStorage.getItem('isAuthenticated');
    const userRole = sessionStorage.getItem('userRole');

    if (isAuthenticated) {
        if (userRole === 'teacher') {
            router.replace('/collab');
        } else if (userRole === 'student') {
            router.replace('/join');
        }
    }

    // Point 1: Verify Firestore Connectivity
    const checkConnection = async () => {
      try {
        const ref = doc(firestore, "test", "ping");
        await getDoc(ref);
        console.log("Firestore connected ✅: Successfully attempted a document read.");
      } catch (e: any) {
        if (e.code === 'permission-denied') {
           console.log("Firestore connected ✅: Received 'permission-denied' as expected for a test read.");
        } else {
           console.error("Firestore connection failed ⚠️", e);
        }
      }
    };
    checkConnection();

  }, [user, loading, router, firestore]);


  const handleStudentSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
        setError('Please enter your name.');
        return;
    }
    setError(null);
    startTransition(async () => {
      const result = await authenticateWithCode(code, name);
      if (result.success) {
        // For students, we still use sessionStorage for simplicity
        sessionStorage.setItem('isAuthenticated', 'true');
        sessionStorage.setItem('userName', name);
        sessionStorage.setItem('userRole', 'student');
        router.push('/join');
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
    });
  };
  
  if (loading || sessionStorage.getItem('isAuthenticated')) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-secondary p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-secondary p-4">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center gap-3 mb-6">
             <h1 className="text-3xl font-bold tracking-tight">Collab Notes</h1>
          </div>
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Join Collaboration</CardTitle>
              <CardDescription>Select your role to continue.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                 <div className="space-y-3">
                    <Label>I am a...</Label>
                    <RadioGroup
                        defaultValue="student"
                        className="grid grid-cols-2 gap-4"
                        value={role}
                        onValueChange={(value: 'teacher' | 'student') => setRole(value)}
                        disabled={isPending}
                    >
                        <div>
                            <RadioGroupItem value="student" id="student" className="peer sr-only" />
                            <Label
                                htmlFor="student"
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                                Student
                            </Label>
                        </div>
                         <div>
                            <RadioGroupItem value="teacher" id="teacher" className="peer sr-only" />
                            <Label
                                htmlFor="teacher"
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                                Teacher
                            </Label>
                        </div>
                    </RadioGroup>
                 </div>
                
                 {role === 'teacher' ? (
                    <GoogleSignInButton />
                 ) : (
                    <form onSubmit={handleStudentSubmit} className="space-y-4">
                        <div className="space-y-2">
                        <Label htmlFor="name">Your Name</Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="Enter your name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={isPending}
                            required
                        />
                        </div>
                        <div className="space-y-2">
                        <Label htmlFor="code">Access Code</Label>
                        <Input
                            id="code"
                            name="code"
                            placeholder="Enter access code"
                            className="font-mono"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            disabled={isPending}
                            required
                        />
                        </div>
                        {error && (
                        <Alert variant="destructive">
                            <AlertTitle>Authentication Failed</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                        )}
                        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                        {isPending ? (
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        ) : (
                            'Continue'
                        )}
                        </Button>
                    </form>
                 )}
              </div>
            </CardContent>
          </Card>
          <footer className="py-4 mt-4 text-center text-sm text-muted-foreground">
            <p>MADE BY S1 BATCH FOR CEP.</p>
          </footer>
        </div>
    </main>
  );
}

    