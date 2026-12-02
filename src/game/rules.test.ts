import { describe, expect, it } from 'vitest';
import { generatePlayerId, isValidPlayerIdFormat, normalizePlayerId } from './id';
import {
  applyTimeDecay,
  createAdoptedPet,
  derivePetMood,
  executeOwnerAction,
  executeVisitorAction,
  getLevelInfo,
  getMilestoneProgress,
  MIN_HUNGER,
  OWNER_ACTIONS,
  VISITOR_ACTIONS,
} from './rules';
import type { PlayerProfile } from './types';

function makePlayer(id: string, displayName: string, petName: string, now = 1_000_000): PlayerProfile {
  return {
    id,
    displayName,
    isPublic: true,
    friendIds: [],
    pet: createAdoptedPet(displayName, id, petName, 'cat', now),
  };
}

describe('player ID helpers', () => {
  it('generates valid PAW-XXXX IDs avoiding collisions', () => {
    const id = generatePlayerId(['PAW-7K4Q']);
    expect(id).toMatch(/^PAW-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
    expect(id).not.toBe('PAW-7K4Q');
  });

  it('normalizes shorthand codes and validates format', () => {
    expect(normalizePlayerId(' 5v6k ')).toBe('PAW-5V6K');
    expect(normalizePlayerId('paw3m9b')).toBe('PAW-3M9B');
    expect(isValidPlayerIdFormat('5v6k')).toBe(true);
    expect(isValidPlayerIdFormat('BAD!')).toBe(false);
  });
});

describe('game rules and progression', () => {
  it('updates stats, XP, levels, milestones, and activity on owner actions', () => {
    let now = 1_000_000;
    let player = makePlayer('PAW-AAAA', 'Alex', 'Mochi', now);
    // Lower hunger first so Feed boost is visible
    player = { ...player, pet: { ...player.pet, hunger: 50, happiness: 60 } };

    const feedResult = executeOwnerAction(player, 'feed', now);
    expect(feedResult.ok).toBe(true);
    expect(feedResult.updatedPet.hunger).toBe(78);
    expect(feedResult.updatedPet.xp).toBe(OWNER_ACTIONS.feed.xpGain);
    expect(feedResult.updatedPet.activityHistory[0].summary).toContain('Alex served Mochi');

    // Cooldown prevents spamming the same action immediately
    const spamResult = executeOwnerAction({ ...player, pet: feedResult.updatedPet }, 'feed', now + 1000);
    expect(spamResult.ok).toBe(false);
    expect(spamResult.updatedPet.xp).toBe(feedResult.updatedPet.xp);

    // Perform remaining actions to cross Level 2 (40 XP)
    now += 35_000;
    const playResult = executeOwnerAction({ ...player, pet: feedResult.updatedPet }, 'play', now);
    expect(playResult.ok).toBe(true);
    const groomResult = executeOwnerAction({ ...player, pet: playResult.updatedPet }, 'groom', now + 100);
    expect(groomResult.ok).toBe(true);
    expect(groomResult.leveledUpTo).toBe(2);
    expect(groomResult.unlockedMilestones.some((m) => m.id === 'best-buds')).toBe(true);
    expect(getLevelInfo(groomResult.updatedPet.xp).level).toBe(2);
    expect(getMilestoneProgress(groomResult.updatedPet.xp).nextMilestone?.levelRequired).toBe(3);
  });

  it('decays hunger gradually over time without killing the pet or losing XP', () => {
    const start = 1_000_000;
    const player = makePlayer('PAW-BBBB', 'Sam', 'Pip', start);
    const leveledPet = { ...player.pet, xp: 140, hunger: 80 };

    // Simulate 24 hours away
    const later = applyTimeDecay(leveledPet, start + 24 * 60 * 60 * 1000);
    expect(later.hunger).toBe(MIN_HUNGER);
    expect(later.xp).toBe(140);
    expect(getLevelInfo(later.xp).level).toBe(3);
    expect(derivePetMood(later, start + 24 * 60 * 60 * 1000)).toBe('hungry');
  });

  it('enforces visitor permissions, longer cooldowns, and attributes actions', () => {
    const now = 2_000_000;
    const owner = makePlayer('PAW-OWN1', 'Maya', 'Boba', now);
    const visitor = makePlayer('PAW-VIS1', 'Alex', 'Mochi', now);

    // Visitor action succeeds on public profile and records visitor name + ID
    const visitOutcome = executeVisitorAction(owner, visitor, 'visit_pat', now);
    expect(visitOutcome.ok).toBe(true);
    expect(visitOutcome.updatedPet.xp).toBe(VISITOR_ACTIONS.visit_pat.xpGain);
    expect(visitOutcome.updatedPet.activityHistory[0].isVisitor).toBe(true);
    expect(visitOutcome.updatedPet.activityHistory[0].summary).toContain('Alex (PAW-VIS1)');

    // Visitor cooldown is longer than owner cooldown
    expect(VISITOR_ACTIONS.visit_pat.cooldownMs).toBeGreaterThan(OWNER_ACTIONS.pet.cooldownMs);

    const repeatVisit = executeVisitorAction(
      { ...owner, pet: visitOutcome.updatedPet },
      visitor,
      'visit_pat',
      now + 15_000,
    );
    expect(repeatVisit.ok).toBe(false);

    // Private profile rejects visitor actions
    const privateOwner: PlayerProfile = { ...owner, isPublic: false };
    const privateAttempt = executeVisitorAction(privateOwner, visitor, 'visit_treat', now + 100_000);
    expect(privateAttempt.ok).toBe(false);
    expect(privateAttempt.reason).toContain('private');

    // Private visitor interacting with a public pet uses generic attribution and enforces cooldown
    const privateVisitor: PlayerProfile = {
      ...makePlayer('PAW-SEC1', 'SecretName', 'Shadow', now),
      isPublic: false,
    };
    const anonVisit = executeVisitorAction(owner, privateVisitor, 'visit_pat', now + 100_000);
    expect(anonVisit.ok).toBe(true);
    const anonEntry = anonVisit.updatedPet.activityHistory[0];
    expect(anonEntry.isVisitor).toBe(true);
    expect(anonEntry.actorId).toBe('PRIVATE');
    expect(anonEntry.actorName).toBe('Private visitor');
    expect(anonEntry.summary).toBe('A private visitor gave Boba a friendly headpat');
    expect(anonEntry.summary).not.toContain('SecretName');
    expect(anonEntry.summary).not.toContain('PAW-SEC1');

    const anonRepeat = executeVisitorAction(
      { ...owner, pet: anonVisit.updatedPet },
      privateVisitor,
      'visit_pat',
      now + 110_000,
    );
    expect(anonRepeat.ok).toBe(false);
  });
});
