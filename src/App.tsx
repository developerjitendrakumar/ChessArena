import { BanModal } from '@/components/BanModal';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Home } from './pages/Home';
import { Play } from './pages/Play';
import { Puzzles } from './pages/Puzzles';
import { Dashboard } from './pages/Dashboard';
import { AuthPage } from './pages/Auth';
import { Admin } from './pages/Admin';
import { Tournaments } from './pages/Tournaments';
import { Profile } from './pages/Profile';
import { Leaderboard } from './pages/Leaderboard';
import { ReplayPage } from './pages/Replay';
import { NotificationManager } from './components/NotificationManager';
import { useEffect, useState } from 'react';
import { useAppStore } from './store';
import { LogIn, LogOut, ShieldAlert, Sun, Moon, Crown, Menu, X } from 'lucide-react';
import { auth, signOut } from './lib/firebase';

const THEME_LABELS: Record<'dark' | 'light' | 'premium', string> = {
  dark: 'Salon',
  light: 'Ivory',
  premium: 'Obsidian',
};

function Navigation() {
  const { user, setUser, theme, setTheme } = useAppStore();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
  };

  const cycleTheme = () => {
    if (theme === 'dark') setTheme('light');
    else if (theme === 'light') setTheme('premium');
    else setTheme('dark');
  };

  const navItems = [
    { to: '/play', label: 'Play' },
    { to: '/puzzles', label: 'Puzzles' },
    { to: '/tournaments', label: 'Tournaments' },
    { to: '/leaderboard', label: 'Leaderboard' },
    { to: '/replay', label: 'Replay' },
    ...(user ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
  ];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <nav className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
          >
            <div className="w-9 h-9 rounded-lg border border-border bg-background flex items-center justify-center p-1 group-hover:border-primary/50 transition-colors">
              <img src="/logo.png" alt="ChessArena" className="w-full h-full object-contain" />
            </div>
            <span className="font-display font-semibold text-xl tracking-tight text-foreground">
              Chess<span className="text-primary">Arena</span>
            </span>
          </Link>

          {/* Primary Navigation */}
          <div className="hidden lg:flex items-center gap-1 h-16">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center h-full px-3 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user?.isAdmin && (
              <Link
                to="/admin"
                className={`inline-flex items-center gap-1.5 h-full px-3 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive('/admin')
                    ? 'border-destructive text-destructive'
                    : 'border-transparent text-destructive/80 hover:text-destructive'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={cycleTheme}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-md border border-border bg-background text-xs font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors whitespace-nowrap shrink-0"
              title="Switch Salon theme (Salon / Ivory / Obsidian)"
            >
              {theme === 'light' ? (
                <Sun className="w-3.5 h-3.5 text-primary" />
              ) : theme === 'premium' ? (
                <Crown className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-primary" />
              )}
              <span className="hidden sm:inline">{THEME_LABELS[theme]}</span>
            </button>

            {user ? (
              <div className="hidden md:flex items-center gap-3 pl-3 border-l border-border">
                <Link
                  to={`/profile/${user.username}`}
                  className="flex items-center gap-2 text-sm text-foreground hover:text-primary transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="font-medium max-w-[120px] truncate">{user.username}</span>
                  <span className="font-mono tabular-nums text-xs text-muted-foreground">
                    {user.rating}
                  </span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 text-sm font-semibold text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-border text-muted-foreground hover:text-foreground"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-border bg-card">
          <div className="px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? 'bg-primary/12 text-primary'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user?.isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-md text-sm font-medium text-destructive hover:bg-destructive/10"
              >
                Admin
              </Link>
            )}
          </div>
          <div className="px-4 py-3 border-t border-border">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <Link
                  to={`/profile/${user.username}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-w-0"
                >
                  <div className="text-sm font-semibold text-foreground truncate">{user.username}</div>
                  <div className="text-xs font-mono tabular-nums text-muted-foreground">
                    Rating {user.rating}
                  </div>
                </Link>
                <button
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-muted-foreground bg-secondary rounded-md hover:text-foreground"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary rounded-md hover:bg-primary/90"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default function App() {
  const { connect, setUser, theme, user, setAuthLoading, backgroundTheme } = useAppStore();

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark', 'premium');
    root.classList.add(theme);

    if (backgroundTheme === 'space') {
      document.body.style.backgroundImage = 'radial-gradient(circle at top, #1f1712 0%, #0b0806 100%)';
    } else if (backgroundTheme === 'abstract') {
      document.body.style.backgroundImage = 'radial-gradient(circle at 20% 20%, rgba(201,154,73,0.06) 0%, transparent 50%)';
    } else {
      document.body.style.backgroundImage = 'none';
    }
    document.body.style.color = '';
  }, [theme, backgroundTheme]);

  useEffect(() => {
    connect();
    
    // Listen for firebase auth state changes
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        let userData: any = null;
        try {
          const { db, doc, getDoc } = await import('@/lib/firebase');
          // Timeout after 3.5s so we don't stall for 10s if client Firestore is offline
          const fetchPromise = getDoc(doc(db, 'users', firebaseUser.uid));
          const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Firestore client timeout")), 3500));
          const userDoc = await Promise.race([fetchPromise, timeoutPromise]) as any;
          if (userDoc?.exists()) {
            userData = userDoc.data();
          }
        } catch (err) {
          console.warn("Firestore client fetch failed or timed out, checking server API:", err);
        }

        // Fallback to server API if client Firestore timed out or failed
        if (!userData) {
          try {
            const res = await fetch(`/api/user/profile?uid=${encodeURIComponent(firebaseUser.uid)}&email=${encodeURIComponent(firebaseUser.email || '')}`);
            if (res.ok) {
              const data = await res.json();
              if (data.user) {
                userData = data.user;
              }
            }
          } catch (serverErr) {
            console.warn("Server profile API fetch failed:", serverErr);
          }
        }

        // Final fallback to firebase auth object so user is never stuck logged out
        if (!userData) {
          userData = {
            username: firebaseUser.displayName?.replace(/\s+/g, '') || (firebaseUser.email ? firebaseUser.email.split('@')[0] : `User_${firebaseUser.uid.substring(0, 5)}`),
            email: firebaseUser.email || '',
            rating: 1200,
            isAdmin: firebaseUser.email === 'priyanshushaurya0@gmail.com' || firebaseUser.email === 'jitendramth@gmail.com',
            achievements: [
              { id: 'first_login', title: 'First Steps', icon: '♟️', description: 'Joined the platform', dateEarned: new Date().toISOString() }
            ]
          };
        }

        try {
          if (userData.banned) {
            if (userData.banExpiresAt && new Date(userData.banExpiresAt).getTime() < Date.now()) {
              try {
                const { updateDoc, doc, db } = await import('@/lib/firebase');
                await updateDoc(doc(db, 'users', firebaseUser.uid), { banned: false, banExpiresAt: null, status: 'active', bannedReason: null, bannedBy: null });
              } catch (e) {
                console.warn("Could not unban in firestore client:", e);
              }
              setUser({
                username: userData.username,
                rating: userData.rating || 1200,
                email: userData.email || firebaseUser.email || '',
                isAdmin: userData.isAdmin || userData.email === 'priyanshushaurya0@gmail.com' || userData.email === 'jitendramth@gmail.com' || firebaseUser.email === 'jitendramth@gmail.com',
                achievements: userData.achievements || []
              });
            } else {
              useAppStore.getState().setBannedStatus({
                isBanned: true,
                reason: userData.bannedReason || 'Terms of service violation',
                username: userData.username,
                email: userData.email,
                // @ts-ignore
                banExpiresAt: userData.banExpiresAt
              });
              import('@/lib/firebase').then(m => m.signOut(m.auth)).catch(console.error);
            }
          } else {
            setUser({
              uid: firebaseUser.uid,
              username: userData.username,
              rating: userData.rating || 1200,
              email: userData.email || firebaseUser.email || '',
              isAdmin: userData.isAdmin || userData.email === 'priyanshushaurya0@gmail.com' || userData.email === 'jitendramth@gmail.com' || firebaseUser.email === 'jitendramth@gmail.com',
              achievements: userData.achievements || []
            });

            // Capture location and report login
            if (firebaseUser.email) {
              navigator.geolocation.getCurrentPosition(
                async (pos) => {
                  const { latitude, longitude } = pos.coords;
                  await fetch('/api/user/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      email: firebaseUser.email,
                      uid: firebaseUser.uid,
                      location: { lat: latitude, lng: longitude }
                    })
                  });
                },
                async (err) => {
                  console.warn("Location permission denied or failed:", err);
                  await fetch('/api/user/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      email: firebaseUser.email,
                      uid: firebaseUser.uid
                    })
                  });
                }
              );
            }
          }
        } catch (err) {
          console.error("Error setting user data:", err);
        }
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });
    
    return unsubscribe;
  }, [connect]);

  useEffect(() => {
    if (user && user.email && 'serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker.register('/sw.js').then(async (registration) => {
        try {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            const subscription = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: 'BI61SnhN40gyLAUGFUPeViTjlWQxdeGWz6Tekexfcr-zZlSW8e5l7bQpW0Wrk5clwrUD9gjvfkdRMrPlaYdGXvk'
            });
            await fetch('/api/push/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: user.email, subscription })
            });
          }
        } catch (err) {
          console.error('Push registration error:', err);
        }
      });
    }
  }, [user]);

  return (
    <Router>
      <NotificationManager />
      <BanModal />
      <div className="min-h-screen bg-background font-sans text-foreground">
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/play" element={<Play />} />
            <Route path="/puzzles" element={<Puzzles />} />
            <Route path="/tournaments" element={<Tournaments />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/replay" element={<ReplayPage />} />
            <Route path="/replay/:gameId" element={<ReplayPage />} />
            <Route path="/profile/:username" element={<Profile />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}


