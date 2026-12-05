import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { PetAvatar } from '../components/PetAvatar';
import { NEIGHBOR_DIRECTORY_HINTS } from '../game/demoData';
import { isValidPlayerIdFormat, normalizePlayerId } from '../game/id';
import { getLevelInfo, getMoodDisplay, SPECIES_CATALOG } from '../game/rules';
import type { PetState, PlayerProfile } from '../game/types';
import type { FriendSummary, OnlineLookupResponse } from '../services/pawpularityApi';

interface FriendsScreenProps {
  mode: 'local' | 'online';
  currentPlayer: PlayerProfile;
  friends: FriendSummary[];
  localPlayers?: Record<string, PlayerProfile>;
  now: number;
  onLookupOnline?: (normalizedId: string) => Promise<OnlineLookupResponse>;
  onAddFriend: (friendId: string) => void | Promise<void>;
  onRemoveFriend: (friendId: string) => void | Promise<void>;
  onVisitPet: (playerId: string) => void;
}

type LookupResult =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'not_found'; queryId: string }
  | { kind: 'self' }
  | { kind: 'private'; playerId: string; displayName?: string }
  | { kind: 'found'; profile: FriendSummary };

export function FriendsScreen({
  mode,
  currentPlayer,
  friends,
  localPlayers = {},
  now,
  onLookupOnline,
  onAddFriend,
  onRemoveFriend,
  onVisitPet,
}: FriendsScreenProps) {
  const [query, setQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<LookupResult>({ kind: 'idle' });
  const [busyId, setBusyId] = useState<string | null>(null);

  async function runLookup(rawInput: string) {
    const normalized = normalizePlayerId(rawInput);
    if (!normalized) {
      setLookupResult({ kind: 'error', message: 'Enter a Player ID such as PAW-5V6K.' });
      return;
    }
    if (!isValidPlayerIdFormat(normalized)) {
      setLookupResult({
        kind: 'error',
        message: 'Player IDs look like PAW-7K4Q (or the 4-character code).',
      });
      return;
    }
    if (normalized === currentPlayer.id) {
      setLookupResult({ kind: 'self' });
      return;
    }

    if (mode === 'online' && onLookupOnline) {
      setLookupResult({ kind: 'loading' });
      try {
        const res = await onLookupOnline(normalized);
        if (res.status === 'not_found') {
          setLookupResult({ kind: 'not_found', queryId: normalized });
        } else if (res.status === 'self') {
          setLookupResult({ kind: 'self' });
        } else if (res.status === 'private') {
          setLookupResult({ kind: 'private', playerId: res.player_id });
        } else {
          setLookupResult({ kind: 'found', profile: res.profile });
        }
      } catch (err) {
        setLookupResult({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to look up player right now.',
        });
      }
      return;
    }

    const found = localPlayers[normalized];
    if (!found) {
      setLookupResult({ kind: 'not_found', queryId: normalized });
      return;
    }
    if (!found.isPublic) {
      setLookupResult({
        kind: 'private',
        playerId: found.id,
      });
      return;
    }
    setLookupResult({
      kind: 'found',
      profile: {
        id: found.id,
        displayName: found.displayName,
        isPublic: found.isPublic,
        pet: {
          name: found.pet.name,
          species: found.pet.species,
          hunger: found.pet.hunger,
          happiness: found.pet.happiness,
          xp: found.pet.xp,
          adoptedAt: found.pet.adoptedAt,
          lastUpdatedAt: found.pet.lastUpdatedAt,
        },
      },
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runLookup(query);
  }

  async function handleFriendToggle(friendId: string, isCurrentlyFriend: boolean) {
    setBusyId(friendId);
    try {
      if (isCurrentlyFriend) {
        await onRemoveFriend(friendId);
      } else {
        await onAddFriend(friendId);
      }
    } finally {
      setBusyId(null);
    }
  }

  const friendIdSet = new Set(friends.map((f) => f.id));

  return (
    <div className="stack-col">
      <div className="page-intro">
        <span className="eyebrow">Your neighborhood</span>
        <h1>Friends &amp; visits</h1>
        <p>Find familiar faces and make a companion’s day.</p>
      </div>
      <section className="card" aria-labelledby="lookup-heading">
        <h2 id="lookup-heading" className="section-heading" style={{ fontSize: '1.35rem' }}>
          <Icon name="search" size={18} /> Find a player by ID
        </h2>
        <p style={{ margin: '6px 0 14px', color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          {mode === 'online'
            ? 'Enter any player’s PAW-XXXX ID to add them and visit their public pet profile.'
            : 'Search a friend’s Player ID to add them and visit their pet’s profile.'}
        </p>

        <form onSubmit={handleSubmit} className="lookup-form">
          <label htmlFor="player-id-search" className="sr-only">
            Player ID
          </label>
          <input
            id="player-id-search"
            type="text"
            className="text-input lookup-input"
            placeholder="Enter Player ID (e.g. PAW-5V6K)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary lookup-submit"
            disabled={lookupResult.kind === 'loading'}
          >
            {lookupResult.kind === 'loading' ? 'Searching...' : 'Search ID'}
          </button>
        </form>

        {mode === 'local' && (
          <div className="neighbor-hints-row">
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Try neighbors:
            </span>
            {NEIGHBOR_DIRECTORY_HINTS.map((hint) => (
              <button
                key={hint.id}
                type="button"
                className="btn btn-ghost btn-sm neighbor-hint-btn"
                onClick={() => {
                  setQuery(hint.id);
                  void runLookup(hint.id);
                }}
              >
                <code>{hint.id}</code> · {hint.label}
              </button>
            ))}
          </div>
        )}

        {lookupResult.kind === 'error' && (
          <div className="feedback-banner error" role="alert">
            <span>{lookupResult.message}</span>
          </div>
        )}

        {lookupResult.kind === 'not_found' && (
          <div className="feedback-banner info" role="status">
            <span>
              No player found with ID <code>{lookupResult.queryId}</code>. Check the code and try
              again.
            </span>
          </div>
        )}

        {lookupResult.kind === 'self' && (
          <div className="feedback-banner info" role="status">
            <span>That’s your own Player ID ({currentPlayer.id})!</span>
          </div>
        )}

        {lookupResult.kind === 'private' && (
          <div className="feedback-banner info" role="status">
            <span className="banner-with-icon">
              <Icon name="lock" size={16} />
              <span>
                {lookupResult.displayName ? `${lookupResult.displayName} (` : 'Player ('}
                <code>{lookupResult.playerId}</code>) has a private profile — visits are turned off.
              </span>
            </span>
          </div>
        )}

        {lookupResult.kind === 'found' && lookupResult.profile.pet && (
          <LookupProfileCard
            profile={lookupResult.profile}
            isFriend={friendIdSet.has(lookupResult.profile.id)}
            isBusy={busyId === lookupResult.profile.id}
            now={now}
            onToggleFriend={() =>
              void handleFriendToggle(
                lookupResult.profile.id,
                friendIdSet.has(lookupResult.profile.id),
              )
            }
            onVisitPet={onVisitPet}
          />
        )}
      </section>

      <section className="card" aria-labelledby="friends-list-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <h2 id="friends-list-heading" className="section-heading">
            Your friends <span className="count-badge">{friends.length}</span>
          </h2>
        </div>

        {friends.length === 0 ? (
          <div className="card-soft" style={{ marginTop: '14px', textAlign: 'center' }}>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Your friends list is empty. Look up a Player ID above to add friends and visit their pets!
            </p>
          </div>
        ) : (
          <div className="friends-grid">
            {friends.map((friend) => {
              if (!friend.isPublic || !friend.pet) {
                return (
                  <article key={friend.id} className="friend-card">
                    <div className="friend-card-top">
                      <div
                        className="friend-mini-avatar"
                        style={{ background: 'var(--surface-soft)' }}
                        aria-hidden="true"
                      >
                        <Icon name="lock" size={22} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                          <code>{friend.id}</code>
                        </div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          Private profile — visits turned off
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busyId === friend.id}
                        onClick={() => void handleFriendToggle(friend.id, true)}
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                );
              }

              const species = SPECIES_CATALOG[friend.pet.species];
              const level = getLevelInfo(friend.pet.xp).level;
              const moodPet: PetState = {
                ...friend.pet,
                ownerCooldowns: {},
                visitorCooldowns: {},
                activityHistory: [],
              };
              const moodDisplay = getMoodDisplay(moodPet, now);

              return (
                <article key={friend.id} className="friend-card">
                  <div className="friend-card-top">
                    <div className="friend-mini-avatar" style={{ background: species.softBg }}>
                      <PetAvatar
                        species={friend.pet.species}
                        mood={moodDisplay.mood}
                        name={friend.pet.name}
                        size={54}
                      />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{friend.pet.name}</div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                        {friend.displayName} • <code>{friend.id}</code>
                      </div>
                      <div
                        style={{
                          fontSize: '0.8rem',
                          marginTop: '3px',
                          color: 'var(--plum)',
                          fontWeight: 700,
                        }}
                      >
                        Lv {level} • {moodDisplay.label}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onVisitPet(friend.id)}
                    >
                      Visit Pet
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyId === friend.id}
                      onClick={() => void handleFriendToggle(friend.id, true)}
                      aria-label={`Remove ${friend.displayName ?? friend.id} from friends`}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface LookupProfileCardProps {
  profile: FriendSummary;
  isFriend: boolean;
  isBusy: boolean;
  now: number;
  onToggleFriend: () => void;
  onVisitPet: (id: string) => void;
}

function LookupProfileCard({
  profile,
  isFriend,
  isBusy,
  now,
  onToggleFriend,
  onVisitPet,
}: LookupProfileCardProps) {
  if (!profile.pet) return null;
  const species = SPECIES_CATALOG[profile.pet.species];
  const level = getLevelInfo(profile.pet.xp).level;
  const moodPet: PetState = {
    ...profile.pet,
    ownerCooldowns: {},
    visitorCooldowns: {},
    activityHistory: [],
  };
  const moodDisplay = getMoodDisplay(moodPet, now);

  return (
    <div className="card-soft lookup-result-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        <div className="friend-mini-avatar" style={{ background: species.softBg }}>
          <PetAvatar
            species={profile.pet.species}
            mood={moodDisplay.mood}
            name={profile.pet.name}
            size={54}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
            {profile.pet.name}{' '}
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              ({species.label})
            </span>
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Owner: <strong>{profile.displayName}</strong> • <code>{profile.id}</code> • Lv {level}
          </div>
        </div>
      </div>

      <div className="lookup-card-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onVisitPet(profile.id)}
        >
          Visit Pet
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={isBusy}
          onClick={onToggleFriend}
        >
          {isFriend ? '✓ Friends (Remove)' : '+ Add Friend'}
        </button>
      </div>
    </div>
  );
}
