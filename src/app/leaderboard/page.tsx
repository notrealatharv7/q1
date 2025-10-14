
'use client';

import { useEffect, useState } from 'react';
import { getLeaderboard, type LeaderboardUser } from '../actions';
import { Header } from '@/components/header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Award, Crown, Loader2, User } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function LeaderboardTable({ users, title }: { users: LeaderboardUser[]; title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title === 'Teachers' ? <Crown className="text-amber-500" /> : <User />}
          {title} Leaderboard
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">Rank</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="text-right">Points</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user, index) => (
              <TableRow key={user.name}>
                <TableCell className="font-bold">{index + 1}</TableCell>
                <TableCell>{user.name}</TableCell>
                <TableCell className="text-right flex items-center justify-end gap-2">
                  <span className="font-bold">{user.points}</span>
                  <Award className="h-4 w-4 text-amber-500" />
                </TableCell>
              </TableRow>
            ))}
             {users.length === 0 && (
                <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No {title.toLowerCase()} on the leaderboard yet.
                    </TableCell>
                </TableRow>
             )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function LeaderboardPage() {
  const [teachers, setTeachers] = useState<LeaderboardUser[]>([]);
  const [students, setStudents] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLeaderboard() {
      setLoading(true);
      const { teachers, students } = await getLeaderboard();
      setTeachers(teachers);
      setStudents(students);
      setLoading(false);
    }
    fetchLeaderboard();
  }, []);

  return (
    <div className="flex flex-col min-h-dvh bg-background font-body">
      <Header />
      <main className="flex-1 w-full container mx-auto px-4 py-8">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
          <p className="text-muted-foreground">See who's at the top of their game.</p>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs defaultValue="students" className="w-full">
            <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto">
              <TabsTrigger value="students">Students</TabsTrigger>
              <TabsTrigger value="teachers">Teachers</TabsTrigger>
            </TabsList>
            <TabsContent value="students" className="pt-6">
               <LeaderboardTable users={students} title="Students" />
            </TabsContent>
            <TabsContent value="teachers" className="pt-6">
               <LeaderboardTable users={teachers} title="Teachers" />
            </TabsContent>
          </Tabs>
        )}
      </main>
      <footer className="py-4 text-center text-sm text-muted-foreground">
        <p>MADE BY S1 BATCH FOR CEP.</p>
      </footer>
    </div>
  );
}
