import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Trophy, Medal } from 'lucide-react';
import { db, collection, query, orderBy, limit, getDocs } from '@/lib/firebase';
import { Link } from 'react-router-dom';

export function Leaderboard() {
  const [leaders, setLeaders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaders = async () => {
      try {
        const res = await fetch('/api/leaderboard');
        if (res.ok) {
          const json = await res.json();
          if (json.users && json.users.length > 0) {
            setLeaders(json.users);
            setLoading(false);
            return;
          }
        }

        const q = query(collection(db, 'users'), orderBy('rating', 'desc'), limit(50));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        if (data.length > 0) {
          setLeaders(data);
        } else {
          setLeaders([
            { username: 'GrandMaster', rating: 2800 },
            { username: 'ChessKing', rating: 2650 },
            { username: 'TacticsNinja', rating: 2500 },
            { username: 'PawnPusher', rating: 2100 },
            { username: 'KnightRider', rating: 1950 },
          ]);
        }
      } catch (err) {
        console.warn("Error fetching leaderboard, using defaults:", err);
        setLeaders([
          { username: 'GrandMaster', rating: 2800 },
          { username: 'ChessKing', rating: 2650 },
          { username: 'TacticsNinja', rating: 2500 },
          { username: 'PawnPusher', rating: 2100 },
          { username: 'KnightRider', rating: 1950 },
        ]);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaders();
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="space-y-1.5 border-b border-border pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Club Standings
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground flex items-center gap-3">
          <Trophy className="w-7 h-7 text-primary" />
          Global Leaderboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Highest-rated players across the Grandmaster Salon ladder.
        </p>
      </div>

      <Card className="border-border bg-card overflow-hidden">
        <CardHeader className="border-b border-border py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="font-display text-lg font-semibold">Rankings</CardTitle>
            <span className="text-xs font-mono tabular-nums text-muted-foreground">
              {leaders.length} Players
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12 text-sm text-muted-foreground">Loading rankings...</div>
          ) : (
            <div className="divide-y divide-border">
              {leaders.map((player, index) => (
                <Link
                  to={`/profile/${player.username}`}
                  key={player.username || index}
                  className="flex items-center justify-between px-5 py-4 hover:bg-muted/40 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-8 font-mono tabular-nums font-semibold text-sm text-muted-foreground text-center shrink-0">
                      {index === 0 ? (
                        <Medal className="w-5 h-5 text-amber-500 mx-auto" />
                      ) : index === 1 ? (
                        <Medal className="w-5 h-5 text-stone-400 mx-auto" />
                      ) : index === 2 ? (
                        <Medal className="w-5 h-5 text-amber-700 mx-auto" />
                      ) : (
                        `#${index + 1}`
                      )}
                    </div>
                    <Avatar className="w-10 h-10 border border-border shrink-0">
                      <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${player.username}`} />
                      <AvatarFallback>{player.username?.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate flex items-center gap-2">
                        {player.username}
                        {player.title && (
                          <span className="font-mono text-[11px] font-bold uppercase text-primary">
                            {player.title}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono tabular-nums flex items-center gap-2 mt-0.5">
                        <span>{player.gamesPlayed || 0} games</span>
                        <span>·</span>
                        <span>{player.wins || 0}W</span>
                        <span>{player.losses || 0}L</span>
                        <span>{player.draws || 0}D</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-4">
                    <div className="font-mono tabular-nums text-lg font-bold text-primary">
                      {player.rating}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      ELO
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
