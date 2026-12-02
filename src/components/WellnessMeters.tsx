import { StatBar } from './StatBar';

interface WellnessMetersProps {
  food: number;
  energy: number;
  health: number;
  happiness: number;
}

export function WellnessMeters({ food, energy, health, happiness }: WellnessMetersProps) {
  return (
    <div className="wellness-grid" aria-label="Pet wellness">
      <StatBar label="Food" value={food} tone="hunger" />
      <StatBar label="Energy" value={energy} tone="xp" />
      <StatBar label="Health" value={health} tone="happiness" />
      <StatBar label="Happiness" value={happiness} tone="happiness" />
    </div>
  );
}
