import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from './components/Icon';
import { PlayerIdBadge } from './components/PlayerIdBadge';
import { STARTER_FRIEND_IDS } from './game/demoData';
import { generatePlayerId } from './game/id';
import {
  applyTimeDecay,
  createAdoptedPet,
  executeOwnerAction,
  executeVisitorAction,
  OWNER_ACTIONS,
  VISITOR_ACTIONS,
} from './game/rules';
import {
  getLocalMigrationCandidate,
  loadStore,
  markLocalDemoMigrated,
  resetStore,
  saveStore,
} from './game/storage';
import type {
  OwnerActionId,
  PawpularityStore,
  PetSpecies,
  PlayerProfile,
  VisitorActionId,
} from './game/types';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { AuthScreen } from './screens/AuthScreen';
import { ActivitiesScreen } from './screens/ActivitiesScreen';
import { FriendsScreen } from './screens/FriendsScreen';
import { MyPetScreen } from './screens/MyPetScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { VisitPetScreen } from './screens/VisitPetScreen';
import {
  addOnlineFriend,
  createOnlinePlayerAndPet,
  fetchMyDashboard,
  fetchOnlineFriends,
  fetchOnlineVisitProfile,
  lookupOnlinePlayer,
  performOnlineOwnerAction,
  performOnlineVisitorAction,
  removeOnlineFriend,
  signOutOnline,
  updateOnlineSettings,
  type FriendSummary,
} from './services/pawpularityApi';

type ScreenView =
  | { name: 'home' }
  | { name: 'activities' }
  | { name: 'friends' }
  | { name: 'visit'; targetPlayerId: string }
  | { name: 'settings' };

interface FeedbackBannerState {
  type: 'success' | 'info' | 'error';
  text: string;
}

type ThemeMode = 'day' | 'night';

function getInitialTheme(): ThemeMode {
  const saved = window.localStorage.getItem('pawpularity-theme');
  if (saved === 'day' || saved === 'night') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}

export function App() {
  const [store, setStore] = useState<PawpularityStore>(() => loadStore());
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [view, setView] = useState<ScreenView>({ name: 'home' });
  const [now, setNow] = useState<number>(() => Date.now());
  const [ownerFeedback, setOwnerFeedback] = useState<FeedbackBannerState | null>(null);
  const [visitFeedback, setVisitFeedback] = useState<FeedbackBannerState | null>(null);

  // Supabase Auth & Online State
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [useLocalDemo, setUseLocalDemo] = useState<boolean>(!isSupabaseConfigured);
  const [onlineLoading, setOnlineLoading] = useState<boolean>(false);
  const [onlinePlayer, setOnlinePlayer] = useState<PlayerProfile | null>(null);
  const [onlineFriends, setOnlineFriends] = useState<FriendSummary[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onboardingSubmitting, setOnboardingSubmitting] = useState<boolean>(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [onlineVisitState, setOnlineVisitState] = useState<{
    status: 'loading' | 'not_found' | 'private' | 'found';
    profile: PlayerProfile | null;
    privatePlayerId?: string;
  }>({ status: 'loading', profile: null });

  const mode: 'online' | 'local' =
    isSupabaseConfigured && session && !useLocalDemo ? 'online' : 'local';

  // Persist local store
  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme === 'night' ? 'dark' : 'light';
    window.localStorage.setItem('pawpularity-theme', theme);
  }, [theme]);

  // Listen for Supabase Auth session changes
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) {
        setUseLocalDemo(false);
      } else {
        setOnlinePlayer(null);
        setOnlineFriends([]);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const refreshOnlineState = useCallback(async () => {
    if (mode !== 'online') return;
    setOnlineLoading(true);
    setOnlineError(null);
    try {
      const dashboard = await fetchMyDashboard();
      if (dashboard.exists && dashboard.profile) {
        setOnlinePlayer(dashboard.profile);
        const friends = await fetchOnlineFriends();
        setOnlineFriends(friends);
      } else {
        setOnlinePlayer(null);
        setOnlineFriends([]);
      }
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Failed to load online profile.');
    } finally {
      setOnlineLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'online') {
      void refreshOnlineState();
    }
  }, [mode, session?.user.id, refreshOnlineState]);

  // 1-second timer for live cooldown countdowns and local passive decay
  useEffect(() => {
    const interval = window.setInterval(() => {
      const tickNow = Date.now();
      setNow(tickNow);

      if (mode === 'local') {
        setStore((prev) => {
          if (!prev.currentPlayerId) return prev;
          const current = prev.players[prev.currentPlayerId];
          if (!current) return prev;
          const decayed = applyTimeDecay(current.pet, tickNow);
          if (decayed === current.pet) return prev;
          return {
            ...prev,
            players: {
              ...prev.players,
              [current.id]: {
                ...current,
                pet: decayed,
              },
            },
          };
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [mode]);

  const localPlayer: PlayerProfile | null =
    store.currentPlayerId && store.players[store.currentPlayerId]
      ? store.players[store.currentPlayerId]
      : null;

  const activePlayer = mode === 'online' ? onlinePlayer : localPlayer;

  const localFriendSummaries: FriendSummary[] = localPlayer
    ? localPlayer.friendIds
        .map((id) => store.players[id])
        .filter((p): p is PlayerProfile => Boolean(p))
        .map((friend) => ({
          id: friend.id,
          isPublic: friend.isPublic,
          displayName: friend.isPublic ? friend.displayName : undefined,
          pet: friend.isPublic
            ? {
                name: friend.pet.name,
                species: friend.pet.species,
                hunger: friend.pet.hunger,
                happiness: friend.pet.happiness,
                xp: friend.pet.xp,
                adoptedAt: friend.pet.adoptedAt,
                lastUpdatedAt: friend.pet.lastUpdatedAt,
              }
            : undefined,
        }))
    : [];

  const activeFriends = mode === 'online' ? onlineFriends : localFriendSummaries;

  async function handleOnboardingComplete(
    displayName: string,
    petName: string,
    species: PetSpecies,
    importLocalPet: boolean,
  ) {
    if (mode === 'online') {
      const candidate = importLocalPet ? getLocalMigrationCandidate() : null;
      setOnboardingSubmitting(true);
      setOnboardingError(null);
      try {
        const created = await createOnlinePlayerAndPet({
          displayName,
          petName,
          species,
          isPublic: candidate ? candidate.isPublic : true,
          seedXp: candidate ? candidate.pet.xp : 0,
          seedHunger: candidate ? candidate.pet.hunger : 82,
          seedHappiness: candidate ? candidate.pet.happiness : 84,
        });
        if (candidate) {
          markLocalDemoMigrated();
        }
        await refreshOnlineState();
        setOwnerFeedback({
          type: 'success',
          text: `Welcome online, ${displayName}! Your verified Player ID is ${created.player_id}.`,
        });
        setView({ name: 'home' });
      } catch (err) {
        setOnboardingError(
          err instanceof Error ? err.message : 'Unable to create your online profile.',
        );
      } finally {
        setOnboardingSubmitting(false);
      }
      return;
    }

    const actionNow = Date.now();
    const newId = generatePlayerId(Object.keys(store.players));
    const starterFriends = STARTER_FRIEND_IDS.filter((id) => Boolean(store.players[id]));

    const newProfile: PlayerProfile = {
      id: newId,
      displayName,
      isPublic: true,
      friendIds: starterFriends,
      pet: createAdoptedPet(displayName, newId, petName, species, actionNow),
    };

    setStore((prev) => ({
      ...prev,
      currentPlayerId: newId,
      players: {
        ...prev.players,
        [newId]: newProfile,
      },
    }));
    setNow(actionNow);
    setOwnerFeedback({
      type: 'success',
      text: `Welcome, ${displayName}! Your Player ID is ${newId}.`,
    });
    setView({ name: 'home' });
  }

  async function handleOwnerAction(actionId: OwnerActionId) {
    if (!activePlayer) return false;

    if (mode === 'online') {
      const def = OWNER_ACTIONS[actionId];
      try {
        const res = await performOnlineOwnerAction(actionId);
        if (!res.ok) {
          setOwnerFeedback({
            type: 'info',
            text: res.reason ?? `${def.label} is resting.`,
          });
          return false;
        }
        const dashboard = await fetchMyDashboard();
        if (dashboard.exists && dashboard.profile) {
          setOnlinePlayer(dashboard.profile);
        }
        const parts = [`${def.label} complete! +${def.xpGain} XP.`];
        if (res.leveled_up_to) {
          parts.push(`🎉 Level ${res.leveled_up_to} reached!`);
        }
        if (res.unlocked_milestones && res.unlocked_milestones.length > 0) {
          parts.push(
            `Unlocked ${res.unlocked_milestones.map((m) => `${m.badge} ${m.title}`).join(', ')}!`,
          );
        }
        setNow(Date.now());
        setOwnerFeedback({ type: 'success', text: parts.join(' ') });
        return true;
      } catch (err) {
        setOwnerFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Care action failed.',
        });
        return false;
      }
    }

    const actionNow = Date.now();
    const outcome = executeOwnerAction(activePlayer, actionId, actionNow);

    if (!outcome.ok) {
      setOwnerFeedback({ type: 'info', text: outcome.reason ?? 'Action is resting.' });
      return false;
    }

    setStore((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [activePlayer.id]: {
          ...activePlayer,
          pet: outcome.updatedPet,
        },
      },
    }));

    const def = OWNER_ACTIONS[actionId];
    const parts = [`${def.label} complete! +${def.xpGain} XP.`];
    if (outcome.leveledUpTo) {
      parts.push(`🎉 Level ${outcome.leveledUpTo} reached!`);
    }
    if (outcome.unlockedMilestones.length > 0) {
      parts.push(
        `Unlocked ${outcome.unlockedMilestones.map((m) => `${m.badge} ${m.title}`).join(', ')}!`,
      );
    }

    setNow(actionNow);
    setOwnerFeedback({ type: 'success', text: parts.join(' ') });
    return true;
  }

  async function openVisit(targetId: string) {
    setVisitFeedback(null);
    setView({ name: 'visit', targetPlayerId: targetId });

    if (mode === 'online') {
      setOnlineVisitState({ status: 'loading', profile: null });
      try {
        const res = await fetchOnlineVisitProfile(targetId);
        if (res.status === 'found') {
          setOnlineVisitState({ status: 'found', profile: res.profile });
        } else if (res.status === 'private') {
          setOnlineVisitState({
            status: 'private',
            profile: null,
            privatePlayerId: res.playerId,
          });
        } else {
          setOnlineVisitState({ status: 'not_found', profile: null });
        }
      } catch {
        setOnlineVisitState({ status: 'not_found', profile: null });
      }
    }
  }

  async function handleVisitorAction(targetId: string, actionId: VisitorActionId) {
    if (!activePlayer) return;

    if (mode === 'online') {
      const def = VISITOR_ACTIONS[actionId];
      try {
        const res = await performOnlineVisitorAction(targetId, actionId);
        if (!res.ok) {
          setVisitFeedback({ type: 'info', text: res.reason ?? 'Please wait a moment.' });
          return;
        }
        const refreshed = await fetchOnlineVisitProfile(targetId);
        if (refreshed.status === 'found') {
          setOnlineVisitState({ status: 'found', profile: refreshed.profile });
          const parts = [
            `You sent ${def.label.toLowerCase()} to ${refreshed.profile.pet.name}! (+${def.xpGain} XP)`,
          ];
          if (res.leveled_up_to) {
            parts.push(`🎉 ${refreshed.profile.pet.name} reached Level ${res.leveled_up_to}!`);
          }
          setVisitFeedback({ type: 'success', text: parts.join(' ') });
        }
        setNow(Date.now());
      } catch (err) {
        setVisitFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Visitor action failed.',
        });
      }
      return;
    }

    const target = store.players[targetId];
    if (!target) return;

    const actionNow = Date.now();
    const outcome = executeVisitorAction(target, activePlayer, actionId, actionNow);

    if (!outcome.ok) {
      setVisitFeedback({ type: 'info', text: outcome.reason ?? 'Please wait a moment.' });
      return;
    }

    setStore((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [targetId]: {
          ...target,
          pet: outcome.updatedPet,
        },
      },
    }));

    const def = VISITOR_ACTIONS[actionId];
    const parts = [`You sent ${def.label.toLowerCase()} to ${target.pet.name}! (+${def.xpGain} XP)`];
    if (outcome.leveledUpTo) {
      parts.push(`🎉 ${target.pet.name} reached Level ${outcome.leveledUpTo}!`);
    }

    setNow(actionNow);
    setVisitFeedback({ type: 'success', text: parts.join(' ') });
  }

  async function handleAddFriend(friendId: string) {
    if (!activePlayer || friendId === activePlayer.id) return;

    if (mode === 'online') {
      await addOnlineFriend(friendId);
      const [friends, dashboard] = await Promise.all([
        fetchOnlineFriends(),
        fetchMyDashboard(),
      ]);
      setOnlineFriends(friends);
      if (dashboard.exists && dashboard.profile) {
        setOnlinePlayer(dashboard.profile);
      }
      return;
    }

    if (!store.players[friendId] || activePlayer.friendIds.includes(friendId)) return;
    setStore((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [activePlayer.id]: {
          ...activePlayer,
          friendIds: [friendId, ...activePlayer.friendIds],
        },
      },
    }));
  }

  async function handleRemoveFriend(friendId: string) {
    if (!activePlayer) return;

    if (mode === 'online') {
      await removeOnlineFriend(friendId);
      const [friends, dashboard] = await Promise.all([
        fetchOnlineFriends(),
        fetchMyDashboard(),
      ]);
      setOnlineFriends(friends);
      if (dashboard.exists && dashboard.profile) {
        setOnlinePlayer(dashboard.profile);
      }
      return;
    }

    setStore((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [activePlayer.id]: {
          ...activePlayer,
          friendIds: activePlayer.friendIds.filter((id) => id !== friendId),
        },
      },
    }));
  }

  async function handleSaveSettings(updates: {
    displayName: string;
    petName: string;
    isPublic: boolean;
  }) {
    if (!activePlayer) return;

    if (mode === 'online') {
      await updateOnlineSettings(updates);
      const dashboard = await fetchMyDashboard();
      if (dashboard.exists && dashboard.profile) {
        setOnlinePlayer(dashboard.profile);
      }
      return;
    }

    setStore((prev) => {
      const nextPlayers: Record<string, PlayerProfile> = {};
      for (const [id, profile] of Object.entries(prev.players)) {
        if (id === activePlayer.id) {
          nextPlayers[id] = {
            ...profile,
            displayName: updates.displayName,
            isPublic: updates.isPublic,
            pet: {
              ...profile.pet,
              name: updates.petName,
            },
          };
        } else if (!updates.isPublic) {
          nextPlayers[id] = {
            ...profile,
            pet: {
              ...profile.pet,
              activityHistory: profile.pet.activityHistory.map((entry) => {
                if (!entry.isVisitor || entry.actorId !== activePlayer.id) {
                  return entry;
                }
                return {
                  ...entry,
                  actorId: 'PRIVATE',
                  actorName: 'Private visitor',
                  summary:
                    entry.action === 'visit_pat'
                      ? `A private visitor gave ${profile.pet.name} a friendly headpat`
                      : entry.action === 'visit_treat'
                        ? `A private visitor left ${profile.pet.name} a pocket treat`
                        : `A private visitor interacted with ${profile.pet.name}`,
                };
              }),
            },
          };
        } else {
          nextPlayers[id] = profile;
        }
      }

      return {
        ...prev,
        players: nextPlayers,
      };
    });
  }

  function handleResetGame() {
    const fresh = resetStore(Date.now());
    setStore(fresh);
    setOwnerFeedback(null);
    setVisitFeedback(null);
    setView({ name: 'home' });
  }

  async function handleSignOut() {
    const { error } = await signOutOnline();
    if (error) {
      throw new Error(error.message);
    }
    setSession(null);
    setUseLocalDemo(false);
    setOnlinePlayer(null);
    setOnlineFriends([]);
    setOwnerFeedback(null);
    setVisitFeedback(null);
    setView({ name: 'home' });
  }

  function navigateTo(next: ScreenView) {
    if (next.name !== 'visit') {
      setVisitFeedback(null);
    }
    setView(next);
  }

  const localMigrationCandidate = mode === 'online' ? getLocalMigrationCandidate(now) : null;
  const authLocalCandidate =
    isSupabaseConfigured && !session ? getLocalMigrationCandidate(now) : null;

  const showAuthGate = isSupabaseConfigured && !session && !useLocalDemo;

  const localVisitTarget =
    view.name === 'visit' && mode === 'local'
      ? store.players[view.targetPlayerId] ?? null
      : null;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => activePlayer && navigateTo({ name: 'home' })}
            aria-label="Pawpularity home"
          >
            <span className="brand-mark"><Icon name="paw" size={21} /></span>
            <span className="brand-copy">Pawpularity<small>Life is better with paws</small></span>
          </button>

          {!showAuthGate && activePlayer && (
            <>
              <nav className="desktop-nav" aria-label="Main navigation">
                <button
                  type="button"
                  className="nav-pill"
                  aria-current={view.name === 'home' ? 'page' : undefined}
                  onClick={() => navigateTo({ name: 'home' })}
                >
                  <Icon name="home" /> My Pet
                </button>
                <button
                  type="button"
                  className="nav-pill"
                  aria-current={view.name === 'activities' ? 'page' : undefined}
                  onClick={() => navigateTo({ name: 'activities' })}
                >
                  <Icon name="rooms" /> Rooms &amp; Games
                </button>
                <button
                  type="button"
                  className="nav-pill"
                  aria-current={
                    view.name === 'friends' || view.name === 'visit' ? 'page' : undefined
                  }
                  onClick={() => navigateTo({ name: 'friends' })}
                >
                  <Icon name="friends" /> Friends
                </button>
                <button
                  type="button"
                  className="nav-pill"
                  aria-current={view.name === 'settings' ? 'page' : undefined}
                  onClick={() => navigateTo({ name: 'settings' })}
                >
                  <Icon name="settings" /> Settings
                </button>
              </nav>

              <div className="header-id-wrap">
                <PlayerIdBadge playerId={activePlayer.id} label="Share ID" />
              </div>
            </>
          )}
        </div>
      </header>

      <main className="app-main">
        {!authReady ? (
          <section className="card" style={{ maxWidth: '480px', margin: '24px auto', textAlign: 'center' }}>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-secondary)' }}>
              Connecting to Pawpularity...
            </p>
          </section>
        ) : showAuthGate ? (
          <AuthScreen
            localCandidate={authLocalCandidate}
            onUseLocalDemo={() => setUseLocalDemo(true)}
          />
        ) : mode === 'online' && onlineLoading && !onlinePlayer ? (
          <section className="card" style={{ maxWidth: '480px', margin: '24px auto', textAlign: 'center' }}>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-secondary)' }}>
              Loading your companion...
            </p>
          </section>
        ) : mode === 'online' && onlineError && !onlinePlayer ? (
          <section className="card" style={{ maxWidth: '520px', margin: '24px auto', textAlign: 'center' }}>
            <h1 style={{ margin: '0 0 8px' }}>Unable to load profile</h1>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>{onlineError}</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => void refreshOnlineState()}>
                Try Again
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void handleSignOut()}>
                Sign Out
              </button>
            </div>
          </section>
        ) : !activePlayer ? (
          <OnboardingScreen
            onComplete={handleOnboardingComplete}
            isOnline={mode === 'online'}
            migrationCandidate={localMigrationCandidate}
            isSubmitting={onboardingSubmitting}
            submitError={onboardingError}
            onSignOut={mode === 'online' ? () => void handleSignOut() : undefined}
          />
        ) : view.name === 'home' ? (
          <MyPetScreen
            player={activePlayer}
            now={now}
            feedback={ownerFeedback}
            onOwnerAction={(actionId) => void handleOwnerAction(actionId)}
          />
        ) : view.name === 'friends' ? (
          <FriendsScreen
            mode={mode}
            currentPlayer={activePlayer}
            friends={activeFriends}
            localPlayers={store.players}
            now={now}
            onLookupOnline={mode === 'online' ? lookupOnlinePlayer : undefined}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onVisitPet={(playerId) => void openVisit(playerId)}
          />
        ) : view.name === 'visit' ? (
          <VisitPetScreen
            visitStatus={
              mode === 'online'
                ? onlineVisitState.status
                : !localVisitTarget
                  ? 'not_found'
                  : !localVisitTarget.isPublic && localVisitTarget.id !== activePlayer.id
                    ? 'private'
                    : 'found'
            }
            targetPlayer={mode === 'online' ? onlineVisitState.profile : localVisitTarget}
            privatePlayerId={
              mode === 'online' ? onlineVisitState.privatePlayerId : localVisitTarget?.id
            }
            currentPlayer={activePlayer}
            isFriend={activeFriends.some((f) => f.id === view.targetPlayerId)}
            now={now}
            feedback={visitFeedback}
            onBack={() => navigateTo({ name: 'friends' })}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onVisitorAction={handleVisitorAction}
          />
        ) : view.name === 'activities' ? (
          <ActivitiesScreen
            player={activePlayer}
            mode={mode}
            now={now}
            onCareAction={handleOwnerAction}
          />
        ) : (
          <SettingsScreen
            mode={mode}
            theme={theme}
            onThemeChange={setTheme}
            isSupabaseConfigured={isSupabaseConfigured}
            userEmail={session?.user.email ?? null}
            player={activePlayer}
            onSaveSettings={handleSaveSettings}
            onResetGame={handleResetGame}
            onSignOut={mode === 'online' ? handleSignOut : undefined}
            onSwitchToOnline={
              isSupabaseConfigured && mode === 'local'
                ? () => {
                    setUseLocalDemo(false);
                    setView({ name: 'home' });
                  }
                : undefined
            }
          />
        )}
      </main>

      {!showAuthGate && activePlayer && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <button
            type="button"
            className="nav-pill"
            aria-current={view.name === 'home' ? 'page' : undefined}
            onClick={() => navigateTo({ name: 'home' })}
          >
            <Icon name="home" /> <span>My Pet</span>
          </button>
          <button
            type="button"
            className="nav-pill"
            aria-current={view.name === 'activities' ? 'page' : undefined}
            onClick={() => navigateTo({ name: 'activities' })}
          >
            <Icon name="rooms" /> <span>Explore</span>
          </button>
          <button
            type="button"
            className="nav-pill"
            aria-current={view.name === 'friends' || view.name === 'visit' ? 'page' : undefined}
            onClick={() => navigateTo({ name: 'friends' })}
          >
            <Icon name="friends" /> <span>Friends</span>
          </button>
          <button
            type="button"
            className="nav-pill"
            aria-current={view.name === 'settings' ? 'page' : undefined}
            onClick={() => navigateTo({ name: 'settings' })}
          >
            <Icon name="settings" /> <span>Settings</span>
          </button>
        </nav>
      )}
    </div>
  );
}

export default App;
