import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAppStore } from '../store';
import { Play, Trophy, Users, Puzzle, Box, ArrowRight, Volume2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { cn } from '@/lib/utils';
import heroBoardImage from '@/assets/images/salon_chess_hero_1797161002936.jpg';

export function Home() {
  const { user, setUser } = useAppStore();
  const navigate = useNavigate();

  const handleGuestLogin = () => {
    setUser({
      username: `Guest_${uuidv4().substring(0, 5)}`,
      rating: 1200,
    });
    navigate('/play');
  };

  return (
    <div className="space-y-14 pb-16">
      {/* Grandmaster Salon Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pt-2 lg:pt-6">
        <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
          <div className="space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Grandmaster Salon · Live Arena &amp; Tactics
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-foreground">
              The Grandmaster Salon, Reimagined.
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
              Play live rated matches on sculpted 3D walnut and marble boards, sharpen your calculation with daily tactical puzzles, and track every opening and evaluation in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/play"
                className={cn(buttonVariants({ size: 'lg' }), 'h-12 px-7 font-semibold whitespace-nowrap')}
              >
                <Play className="mr-2 h-4 w-4" />
                Enter Arena
              </Link>
              <Link
                to="/puzzles"
                className={cn(
                  buttonVariants({ size: 'lg', variant: 'outline' }),
                  'h-12 px-6 font-medium whitespace-nowrap'
                )}
              >
                <Puzzle className="mr-2 h-4 w-4 text-primary" />
                Daily Puzzle
              </Link>
              {!user && (
                <Button
                  size="lg"
                  variant="ghost"
                  className="h-12 px-5 text-muted-foreground hover:text-foreground whitespace-nowrap"
                  onClick={handleGuestLogin}
                >
                  Play as Guest
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Unboxed Salon Capabilities Strip */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-border">
            <div>
              <div className="font-display text-2xl font-semibold text-foreground">3D &amp; 2D</div>
              <div className="text-xs text-muted-foreground mt-0.5">Sculpted Staunton &amp; Camera Presets</div>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-foreground">4 Packs</div>
              <div className="text-xs text-muted-foreground mt-0.5">Walnut, Marble &amp; Studio Audio</div>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-foreground">Live Eval</div>
              <div className="text-xs text-muted-foreground mt-0.5">ECO Openings &amp; Engine Bar</div>
            </div>
          </div>
        </div>

        {/* Right Hero Visual */}
        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] sm:min-h-[380px] lg:min-h-[440px] rounded-xl overflow-hidden border border-border bg-card shadow-lg">
            <img
              src={heroBoardImage}
              alt="Handcrafted walnut and ivory Staunton chess board in warm brass light"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex items-end justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-amber-300/90 font-medium">
                  Walnut Salon Edition
                </div>
                <div className="font-display text-lg sm:text-xl text-stone-100 font-medium mt-0.5">
                  Sculpted pieces, smooth motion &amp; tactile acoustics
                </div>
              </div>
              <Link
                to="/play"
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors"
              >
                Play 3D
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Salon Feature Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Crafted For Serious Play
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-foreground mt-1">
              Everything inside the Salon
            </h2>
          </div>
          <Link
            to="/leaderboard"
            className="text-sm font-medium text-muted-foreground hover:text-primary inline-flex items-center gap-1 transition-colors"
          >
            View Club Standings
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Link
            to="/play"
            className="group rounded-xl border border-border bg-card p-6 hover:border-primary/50 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <Users className="w-5 h-5 text-primary" />
              <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                Live Multiplayer &amp; Voice
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Pair online, create private 6-digit rooms with friends, or challenge 5 computer levels with optional voice chat.
              </p>
            </div>
            <span className="text-xs font-medium text-primary inline-flex items-center gap-1">
              Start a match <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/puzzles"
            className="group rounded-xl border border-border bg-card p-6 hover:border-primary/50 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <Puzzle className="w-5 h-5 text-primary" />
              <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                Daily Tactical Puzzles
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Curated mates, forks, pins, and sacrifices with persistent streaks, rating tracker, and two-stage hints.
              </p>
            </div>
            <span className="text-xs font-medium text-primary inline-flex items-center gap-1">
              Solve today&apos;s puzzle <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/play"
            className="group rounded-xl border border-border bg-card p-6 hover:border-primary/50 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <Box className="w-5 h-5 text-primary" />
              <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                Sculpted 3D &amp; Acoustics
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Switch seamlessly between 2D and Lathe-sculpted 3D boards with four camera presets and handcrafted sound packs.
              </p>
            </div>
            <span className="text-xs font-medium text-primary inline-flex items-center gap-1">
              Explore themes <Volume2 className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/tournaments"
            className="group rounded-xl border border-border bg-card p-6 hover:border-primary/50 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <Trophy className="w-5 h-5 text-primary" />
              <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                Tournaments &amp; Replays
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Enter scheduled events, climb the global ELO ladder, and study completed matches move-by-move.
              </p>
            </div>
            <span className="text-xs font-medium text-primary inline-flex items-center gap-1">
              Browse events <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
