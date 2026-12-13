import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Trophy, Clock, Users, Calendar, Plus, Loader2, Bell } from 'lucide-react';
import { useAppStore } from '@/store';
import { toast } from 'sonner';

export function Tournaments() {
  const { user } = useAppStore();
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);
  const [notifying, setNotifying] = useState<string | null>(null);
  const [notifiedTournaments, setNotifiedTournaments] = useState<Set<string>>(new Set());

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('Blitz 3+2');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const fetchTournaments = async () => {
      try {
        const res = await fetch('/api/tournaments');
        if (res.ok) {
          const data = await res.json();
          setTournaments(data.tournaments || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchTournaments();
  }, []);

  const handleNotify = async (id: string) => {
    if (!user) return toast.error('You must be logged in to set alerts');
    setNotifying(id);
    try {
      const res = await fetch('/api/tournaments/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tournamentId: id, userId: user.uid, userEmail: user.email })
      });
      if (res.ok) {
        toast.success('We will notify you 10 minutes before the start.');
        setNotifiedTournaments(prev => new Set(prev).add(id));
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to set alert');
      }
    } catch (e) {
      toast.error('Error setting alert');
    } finally {
      setNotifying(null);
    }
  };

  const handleJoin = async (id: string) => {
    if (!user) return toast.error('You must be logged in to join');
    setJoining(id);
    try {
      const res = await fetch('/api/tournaments/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tournamentId: id, username: user.username })
      });
      if (res.ok) {
        toast.success('Joined tournament.');
        setTournaments(prev => prev.map(t => t.id === id ? { ...t, participants: [...(t.participants || []), user.username] } : t));
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to join');
      }
    } catch (e) {
      toast.error('Error joining tournament');
    } finally {
      setJoining(null);
    }
  };

  const handleCreate = async () => {
    if (!newTitle.trim() || !newType.trim()) {
      toast.error('Please enter both a tournament title and format.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/tournaments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle.trim(), type: newType.trim() })
      });
      if (res.ok) {
        const newT = await res.json();
        setTournaments(prev => [newT, ...prev]);
        toast.success('Tournament created.');
        setNewTitle('');
        setNewType('Blitz 3+2');
        setCreateOpen(false);
      } else {
        toast.error('Failed to create tournament');
      }
    } catch (e) {
      toast.error('Failed to create tournament');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Salon Championships
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground flex items-center gap-3">
            <Trophy className="w-7 h-7 text-primary" />
            Tournaments
          </h1>
          <p className="text-sm text-muted-foreground">
            Compete in scheduled brackets and earn salon honors.
          </p>
        </div>
        <Button className="font-semibold shrink-0" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Create Tournament
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tournaments.map(t => (
            <Card
              key={t.id}
              className={`flex flex-col justify-between bg-card border transition-colors ${
                t.status === 'active' ? 'border-primary/70' : 'border-border'
              }`}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold uppercase tracking-wider ${
                      t.status === 'active' ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {t.status}
                  </span>
                  <span className="font-mono text-muted-foreground">{t.type}</span>
                </div>
                <CardTitle className="font-display text-xl font-semibold text-foreground">
                  {t.title}
                </CardTitle>

                <div className="space-y-1.5 pt-2 border-t border-border text-xs">
                  <div className="flex items-center gap-1.5 text-primary font-semibold uppercase tracking-wider text-[11px]">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Prize Pool</span>
                  </div>
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">1st Place</span>
                      <span className="font-semibold text-foreground">{t.prizePool?.first || t.prize || 'Trophy'}</span>
                    </div>
                    {t.prizePool?.second && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">2nd Place</span>
                        <span className="text-foreground/85">{t.prizePool.second}</span>
                      </div>
                    )}
                    {t.prizePool?.third && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">3rd Place</span>
                        <span className="text-foreground/75">{t.prizePool.third}</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
                  <Users className="w-4 h-4 text-primary" />
                  <span>{(t.participants?.length || 0)} Players Registered</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {t.status === 'active' ? (
                    <Clock className="w-4 h-4 text-primary" />
                  ) : (
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className={t.status === 'active' ? 'text-primary font-medium' : ''}>
                    {t.status === 'active'
                      ? 'In Progress'
                      : t.startTime
                      ? new Date(t.startTime).toLocaleString()
                      : 'Schedule TBD'}
                  </span>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-2 pt-2">
                <Button
                  className="w-full font-semibold"
                  variant={t.status === 'active' ? 'secondary' : 'default'}
                  disabled={t.status === 'active' || joining === t.id || t.participants?.includes(user?.username)}
                  onClick={() => handleJoin(t.id)}
                >
                  {joining === t.id ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {t.status === 'active'
                    ? 'In Progress'
                    : t.participants?.includes(user?.username)
                    ? 'Registered'
                    : 'Join Tournament'}
                </Button>

                {(t.status === 'upcoming' || t.status === 'registering') && !t.participants?.includes(user?.username) && (
                  <Button
                    variant="outline"
                    className="w-full gap-2"
                    disabled={notifying === t.id || notifiedTournaments.has(t.id)}
                    onClick={() => handleNotify(t.id)}
                  >
                    {notifying === t.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
                    {notifiedTournaments.has(t.id) ? 'Reminder Set' : 'Notify Me'}
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
          {tournaments.length === 0 && (
            <div className="col-span-full text-center py-20 text-muted-foreground border border-dashed border-border rounded-xl">
              No tournaments scheduled yet. Create one to open registration.
            </div>
          )}
        </div>
      )}

      {/* Create Tournament Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">Create Salon Tournament</DialogTitle>
            <DialogDescription>
              Schedule a new rated bracket for players to join.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="tournament-title">Tournament Title</Label>
              <Input
                id="tournament-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Evening Walnut Blitz Open"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tournament-type">Format &amp; Time Control</Label>
              <Input
                id="tournament-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                placeholder="e.g. Blitz 3+2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
