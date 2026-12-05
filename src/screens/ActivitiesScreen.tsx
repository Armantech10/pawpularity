import { useEffect, useState, type CSSProperties } from 'react';
import kitchenRoom from '../assets/rooms/kitchen.webp';
import bathroomRoom from '../assets/rooms/bathroom.webp';
import clinicRoom from '../assets/rooms/clinic.webp';
import bedroomRoom from '../assets/rooms/bedroom.webp';
import { Icon } from '../components/Icon';
import { MiniGames } from '../components/MiniGames';
import { PetAvatar } from '../components/PetAvatar';
import { WellnessMeters } from '../components/WellnessMeters';
import { loadActivityExtras, saveActivityExtras, type ActivityExtras } from '../game/activityStorage';
import { getMoodDisplay } from '../game/rules';
import type { OwnerActionId, PlayerProfile } from '../game/types';

interface ActivitiesScreenProps {
  player: PlayerProfile;
  mode: 'local' | 'online';
  now: number;
  onCareAction: (action: OwnerActionId) => Promise<boolean | void>;
}

type RoomId = 'kitchen' | 'bathroom' | 'clinic' | 'bedroom';

const ROOMS: Array<{ id: RoomId; name: string; detail: string }> = [
  { id: 'kitchen', name: 'Kitchen', detail: 'Fresh bites & warm bowls' },
  { id: 'bathroom', name: 'Bathroom', detail: 'Bubbles, brushes & fluff' },
  { id: 'clinic', name: 'Clinic', detail: 'Gentle wellness care' },
  { id: 'bedroom', name: 'Bedroom', detail: 'Quiet naps & soft light' },
];

const ROOM_IMAGES: Record<RoomId, string> = {
  kitchen: kitchenRoom,
  bathroom: bathroomRoom,
  clinic: clinicRoom,
  bedroom: bedroomRoom,
};

const UNLOCKS = [
  { id: 'coral-scarf', name: 'Coral scarf', price: 18 },
  { id: 'moon-charm', name: 'Moon charm', price: 24 },
  { id: 'garden-crown', name: 'Garden crown', price: 30 },
];

export function ActivitiesScreen({ player, mode, now, onCareAction }: ActivitiesScreenProps) {
  const [room, setRoom] = useState<RoomId>('kitchen');
  const [extras, setExtras] = useState<ActivityExtras>(() => loadActivityExtras(player.id));
  const [feedback, setFeedback] = useState<string | null>(null);
  const mood = getMoodDisplay(player.pet, now).mood;
  const roomIndex = ROOMS.findIndex((item) => item.id === room);

  useEffect(() => {
    setExtras(loadActivityExtras(player.id));
  }, [player.id]);

  useEffect(() => {
    saveActivityExtras(player.id, extras);
  }, [extras, player.id]);

  function updateExtras(patch: Partial<ActivityExtras>, journal?: string) {
    setExtras((current) => ({
      ...current,
      ...patch,
      localJournal: journal
        ? [{ id: `${Date.now()}-${journal}`, text: journal, at: Date.now() }, ...current.localJournal].slice(0, 8)
        : current.localJournal,
    }));
  }

  async function runCare(action: OwnerActionId, message: string, energyDelta = 0, healthDelta = 0) {
    const ok = await onCareAction(action);
    if (!ok) {
      setFeedback('That care moment is resting. Try another room while the cooldown finishes.');
      return;
    }
    setExtras((current) => ({
      ...current,
      coins: current.coins + 4,
      energy: Math.max(0, Math.min(100, current.energy + energyDelta)),
      health: Math.max(0, Math.min(100, current.health + healthDelta)),
    }));
    setFeedback(`${message} You earned 4 local coins.`);
  }

  function localMoment(message: string, energyDelta: number, healthDelta: number, coins = 2) {
    updateExtras(
      {
        energy: Math.max(0, Math.min(100, extras.energy + energyDelta)),
        health: Math.max(0, Math.min(100, extras.health + healthDelta)),
        coins: extras.coins + coins,
      },
      message,
    );
    setFeedback(`${message} You earned ${coins} local coins.`);
  }

  function rewardGame(gameName: string, coins: number) {
    setExtras((current) => ({
      ...current,
      coins: current.coins + coins,
      energy: Math.max(0, current.energy - 3),
      gamesPlayed: current.gamesPlayed + 1,
      localJournal: [{ id: `${Date.now()}-${gameName}`, text: `Played ${gameName}`, at: Date.now() }, ...current.localJournal].slice(0, 8),
    }));
  }

  function unlock(item: (typeof UNLOCKS)[number]) {
    if (extras.unlocked.includes(item.id)) {
      updateExtras({ equipped: extras.equipped === item.id ? null : item.id });
      return;
    }
    if (extras.coins < item.price) {
      setFeedback(`You need ${item.price - extras.coins} more coins for ${item.name}.`);
      return;
    }
    updateExtras({
      coins: extras.coins - item.price,
      unlocked: [...extras.unlocked, item.id],
      equipped: item.id,
    }, `Unlocked ${item.name}`);
    setFeedback(`${item.name} unlocked and equipped.`);
  }

  function moveRoom(direction: -1 | 1) {
    const nextIndex = (roomIndex + direction + ROOMS.length) % ROOMS.length;
    setRoom(ROOMS[nextIndex].id);
    setFeedback(null);
  }

  return (
    <div className="activities-page immersive-activities">
      <section
        className={`immersive-room room-${room}`}
        aria-labelledby="room-heading"
        style={{ '--room-image': `url(${ROOM_IMAGES[room]})` } as CSSProperties}
      >
        <div className="room-lighting" aria-hidden="true" />
        <header className="room-topbar">
          <div className="room-scene-hud">
            <div className="room-title">
              <span>{player.pet.name}’s home</span>
              <h1 id="room-heading">{ROOMS[roomIndex].name}</h1>
              <small>{ROOMS[roomIndex].detail}</small>
            </div>
            <div className="scene-hud">
              <WellnessMeters food={player.pet.hunger} energy={extras.energy} health={extras.health} happiness={player.pet.happiness} />
            </div>
          </div>
          <div className="room-topbar-right">
            <span className="device-save-tag">Device-local extras</span>
            <div className="coin-pouch" aria-label={`${extras.coins} local coins`}>
              <span className="coin-mark">P</span>
              <span><strong>{extras.coins}</strong><small>coins</small></span>
            </div>
          </div>
        </header>

        <div className="scene-content-layout">
          <div className="scene-pet-area">
            <div className="room-stage-nav">
              <button type="button" className="room-arrow room-arrow-prev" aria-label="Previous room" onClick={() => moveRoom(-1)}><Icon name="chevron-left" /></button>
              <div className="immersive-pet">
                <PetAvatar species={player.pet.species} mood={mood} name={player.pet.name} size={330} accessory={extras.equipped} />
                <div className="room-speech">{roomSpeech(room, player.pet.name)}</div>
              </div>
              <button type="button" className="room-arrow room-arrow-next" aria-label="Next room" onClick={() => moveRoom(1)}><Icon name="chevron-right" /></button>
            </div>
            <div className="room-switcher" role="tablist" aria-label="Pet rooms">
              {ROOMS.map((item) => (
                <button key={item.id} type="button" role="tab" aria-label={item.name} aria-selected={room === item.id} onClick={() => { setRoom(item.id); setFeedback(null); }}>
                  <span />
                </button>
              ))}
            </div>
            {feedback && <div className="scene-feedback" role="status">{feedback}</div>}
          </div>

          <div className="scene-action-dock">
            <div className="dock-copy">
              <strong>{ROOMS[roomIndex].name} time</strong>
              <span>{roomDescription(room, player.pet.name)}</span>
            </div>
            <RoomActions room={room} petName={player.pet.name} onCare={runCare} onLocal={localMoment} />
          </div>
        </div>
      </section>

      <div className="play-local-note">
        <strong>{mode === 'online' ? 'Online care + local play' : 'Saved on this device'}</strong>
        <span>{mode === 'online' ? 'Care uses your online pet. Energy, Health, coins, games, and styles remain on this device.' : 'Energy, Health, coins, games, and styles are kept in this browser.'}</span>
      </div>

      <section className="style-closet" aria-labelledby="unlock-heading">
        <div>
          <span className="eyebrow">Free unlocks</span>
          <h2 id="unlock-heading">Style closet</h2>
          <p>Earned through care and play. Always free.</p>
        </div>
        <div className="unlock-grid">
          {UNLOCKS.map((item) => {
            const owned = extras.unlocked.includes(item.id);
            const equipped = extras.equipped === item.id;
            return (
              <button key={item.id} type="button" className="unlock-item" aria-pressed={equipped} onClick={() => unlock(item)}>
                <span className={`unlock-preview ${item.id}`} />
                <span><strong>{item.name}</strong><small>{owned ? (equipped ? 'Equipped' : 'Owned · tap to equip') : `${item.price} coins`}</small></span>
              </button>
            );
          })}
        </div>
      </section>

      <MiniGames petName={player.pet.name} species={player.pet.species} onReward={rewardGame} />
    </div>
  );
}

function roomSpeech(room: RoomId, name: string): string {
  if (room === 'kitchen') return `What smells so good? ${name} is ready for a bite.`;
  if (room === 'bathroom') return 'A little brush, then maximum fluff.';
  if (room === 'clinic') return 'Gentle checkups help me feel my best.';
  return 'Could you tuck me in for a cozy rest?';
}

function roomDescription(room: RoomId, name: string): string {
  if (room === 'kitchen') return `Choose a wholesome favorite for ${name}. Feeding uses Pawpularity’s existing care action and cooldown.`;
  if (room === 'bathroom') return 'Freshen up with the existing groom action, then admire that polished coat.';
  if (room === 'clinic') return 'Review every wellness meter and offer supported comfort care.';
  return 'Rest restores the device-local Energy meter without changing online pet data.';
}

function RoomActions({
  room,
  petName,
  onCare,
  onLocal,
}: {
  room: RoomId;
  petName: string;
  onCare: (action: OwnerActionId, message: string, energy?: number, health?: number) => void;
  onLocal: (message: string, energy: number, health: number, coins?: number) => void;
}) {
  if (room === 'kitchen') {
    return <div className="room-actions">
      <button type="button" className="room-action" onClick={() => onCare('feed', `${petName} enjoyed a harvest bowl.`, 4, 2)}><span className="room-action-icon"><Icon name="bowl" /></span><span><strong>Harvest bowl</strong><small>Food + existing feed rewards</small></span></button>
      <button type="button" className="room-action" onClick={() => onCare('feed', `${petName} crunched a garden snack.`, 2, 1)}><span className="room-action-icon"><Icon name="bowl" /></span><span><strong>Garden crunch</strong><small>Light and cheerful</small></span></button>
      <button type="button" className="room-action" onClick={() => onCare('feed', `${petName} finished a cozy supper.`, 6, 2)}><span className="room-action-icon"><Icon name="bowl" /></span><span><strong>Cozy supper</strong><small>Warm evening favorite</small></span></button>
    </div>;
  }
  if (room === 'bathroom') {
    return <div className="room-actions">
      <button type="button" className="room-action" onClick={() => onCare('groom', `${petName} had a gentle wash.`, -2, 3)}><span className="room-action-icon"><Icon name="brush" /></span><span><strong>Gentle wash</strong><small>Uses the groom action</small></span></button>
      <button type="button" className="room-action" onClick={() => onCare('groom', `${petName} was brushed until silky.`, 0, 2)}><span className="room-action-icon"><Icon name="brush" /></span><span><strong>Soft brush</strong><small>Fluff and shine</small></span></button>
      <button type="button" className="room-action" onClick={() => onCare('groom', `${petName} is fresh and polished.`, -1, 3)}><span className="room-action-icon"><Icon name="brush" /></span><span><strong>Finishing touch</strong><small>Neat from nose to tail</small></span></button>
    </div>;
  }
  if (room === 'clinic') {
    return <div className="room-actions">
      <button type="button" className="room-action" onClick={() => onCare('pet', `${petName} received calm comfort care.`, 0, 2)}><span className="room-action-icon"><Icon name="heart" /></span><span><strong>Comfort care</strong><small>Uses the pet action</small></span></button>
      <button type="button" className="room-action" onClick={() => onCare('feed', `${petName} enjoyed a healthy snack.`, 3, 2)}><span className="room-action-icon"><Icon name="bowl" /></span><span><strong>Healthy snack</strong><small>Uses the feed action</small></span></button>
      <button type="button" className="room-action" onClick={() => onLocal('Completed a local wellness check', 0, 8, 2)}><span className="room-action-icon"><Icon name="health" /></span><span><strong>Wellness check</strong><small>Local Health +8</small></span></button>
    </div>;
  }
  return <div className="room-actions">
    <button type="button" className="room-action" onClick={() => onLocal(`${petName} took a power nap`, 24, 2, 2)}><span className="room-action-icon"><Icon name="sleep" /></span><span><strong>Power nap</strong><small>Energy +24</small></span></button>
    <button type="button" className="room-action" onClick={() => onLocal(`${petName} settled in for a deep rest`, 100, 4, 2)}><span className="room-action-icon"><Icon name="sleep" /></span><span><strong>Deep rest</strong><small>Restore Energy</small></span></button>
    <button type="button" className="room-action" onClick={() => onCare('pet', `${petName} got a cozy goodnight cuddle.`, 6, 1)}><span className="room-action-icon"><Icon name="heart" /></span><span><strong>Goodnight cuddle</strong><small>Uses the pet action</small></span></button>
  </div>;
}
