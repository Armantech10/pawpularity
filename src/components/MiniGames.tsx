import { useEffect, useMemo, useState } from 'react';
import type { PetSpecies } from '../game/types';
import { Icon } from './Icon';
import { PetAvatar } from './PetAvatar';

interface MiniGamesProps {
  petName: string;
  species?: PetSpecies;
  onReward: (gameName: string, coins: number) => void;
}

const GAMES = [
  { id: 'dodge', name: 'Path Dash', description: 'Pick a clear lane and dodge the garden blocks.', reward: 8 },
  { id: 'merge', name: 'Treat Merge', description: 'Match equal treats to grow a bigger snack.', reward: 10 },
  { id: 'memory', name: 'Find My Friend', description: 'Remember which cushion your pet hides behind.', reward: 8 },
  { id: 'word', name: 'Cozy Words', description: 'Unscramble a pet-care word.', reward: 8 },
  { id: 'slide', name: 'Picture Slide', description: 'Slide the tiles back into order.', reward: 12 },
  { id: 'tiles', name: 'Pair & Paws', description: 'Turn over tiles and find every matching pair.', reward: 12 },
  { id: 'colors', name: 'Color Tidy', description: 'Sort each toy into its matching color basket.', reward: 8 },
] as const;

type GameId = (typeof GAMES)[number]['id'];

export function MiniGames({ petName, species = 'cat', onReward }: MiniGamesProps) {
  const [selected, setSelected] = useState<GameId | null>(null);
  const [paused, setPaused] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const game = GAMES.find((item) => item.id === selected);

  if (!game || !selected) {
    return (
      <section className="games-lobby" aria-labelledby="games-heading">
        <div className="games-lobby-heading">
          <div>
            <span className="eyebrow">Game garden</span>
            <h2 id="games-heading">Choose an adventure</h2>
            <p>Seven free games, made for quick play with {petName}. Progress and rewards stay on this device.</p>
          </div>
          <span className="local-chip">Device-local rewards</span>
        </div>
        <div className="game-marquee" aria-hidden="true">
          <span className="marquee-ball" />
          <span className="marquee-star" />
          <span className="marquee-path" />
        </div>
        <div className="game-picker">
          {GAMES.map((item, index) => (
            <button key={item.id} type="button" className={`game-pick game-pick-${item.id}`} onClick={() => { setSelected(item.id); setPaused(false); }}>
              <span className="game-pick-art"><span /></span>
              <span className="game-pick-number">{String(index + 1).padStart(2, '0')}</span>
              <strong>{item.name}</strong>
              <small>{item.description}</small>
              <span className="game-pick-reward">+{item.reward} coins</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className={`game-play-screen game-theme-${selected}`} aria-labelledby="active-game-heading">
      <header className="game-play-header">
        <button type="button" className="game-circle-btn" onClick={() => setSelected(null)} aria-label="Back to game garden">
          <Icon name="chevron-left" size={18} />
        </button>
        <div className="game-title-lockup">
          <span>Now playing</span>
          <h2 id="active-game-heading">{game.name}</h2>
        </div>
        <div className="game-header-actions">
          <span className="game-reward-pill">+{game.reward} coins</span>
          <button type="button" className="game-circle-btn" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Resume game' : 'Pause game'}>
            <Icon name={paused ? 'play' : 'pause'} size={16} />
          </button>
          <button type="button" className="game-circle-btn" onClick={() => { setSessionKey((value) => value + 1); setPaused(false); }} aria-label="Restart game">
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </header>
      <div className="game-world">
        <div className="game-world-decor" aria-hidden="true"><span /><span /><span /></div>
        <div className="game-objective">
          <span>Objective</span>
          <strong>{game.description}</strong>
        </div>
        <div className="game-board" key={`${selected}-${sessionKey}`}>
          {selected === 'dodge' && <DodgeGame onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'merge' && <MergeGame onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'memory' && <FindGame petName={petName} onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'word' && <WordGame onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'slide' && <SlideGame onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'tiles' && <TileGame onWin={() => onReward(game.name, game.reward)} />}
          {selected === 'colors' && <ColorGame onWin={() => onReward(game.name, game.reward)} />}
        </div>
        {paused && (
          <div className="game-pause">
            <strong>Taking a breather</strong>
            <span>Your round is waiting right here.</span>
            <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>Resume</button>
          </div>
        )}
        <div className="game-pet-corner">
          <span className="game-pet-avatar" aria-hidden="true">
            <PetAvatar species={species} mood="happy" name={petName} size={40} />
          </span>
          <small>{petName} is cheering</small>
        </div>
      </div>
    </section>
  );
}

function WinMessage({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="game-win" role="status">
      <strong>Wonderful teamwork!</strong>
      <span>Coins added to your local pouch.</span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onAgain}>Play again</button>
    </div>
  );
}

function DodgeGame({ onWin }: { onWin: () => void }) {
  const [blocked, setBlocked] = useState(() => Math.floor(Math.random() * 3));
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  function choose(lane: number) {
    if (lane === blocked) {
      setScore(0);
    } else {
      const next = score + 1;
      setScore(next);
      if (next === 3) {
        setDone(true);
        onWin();
      }
    }
    setBlocked(Math.floor(Math.random() * 3));
  }
  if (done) return <WinMessage onAgain={() => { setScore(0); setDone(false); }} />;
  return (
    <div
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === '1' || event.key === 'ArrowLeft') choose(0);
        if (event.key === '2' || event.key === 'ArrowDown') choose(1);
        if (event.key === '3' || event.key === 'ArrowRight') choose(2);
      }}
    >
      <div className="game-score">Safe steps: {score} / 3</div>
      <div className="lane-grid">
        {[0, 1, 2].map((lane) => (
          <button key={lane} type="button" className="lane-btn" onClick={() => choose(lane)}>
            <span className={lane === blocked ? 'lane-block' : 'lane-clear'} />
            Lane {lane + 1}
          </button>
        ))}
      </div>
      <p className="game-hint">Avoid the coral block. Use the lane buttons, number keys, or arrow keys.</p>
    </div>
  );
}

function MergeGame({ onWin }: { onWin: () => void }) {
  const [tiles, setTiles] = useState([1, 1, 2, 2, 4, 4]);
  const [selected, setSelected] = useState<number | null>(null);
  const [merges, setMerges] = useState(0);
  const [done, setDone] = useState(false);
  function pick(index: number) {
    if (selected === null) return setSelected(index);
    if (selected === index) return setSelected(null);
    if (tiles[selected] === tiles[index]) {
      const next = tiles.filter((_, tileIndex) => tileIndex !== selected && tileIndex !== index);
      next.push(tiles[index] * 2);
      setTiles(next);
      const count = merges + 1;
      setMerges(count);
      if (count === 3) {
        setDone(true);
        onWin();
      }
    }
    setSelected(null);
  }
  if (done) return <WinMessage onAgain={() => { setTiles([1, 1, 2, 2, 4, 4]); setMerges(0); setDone(false); }} />;
  return (
    <div>
      <div className="game-score">Merges: {merges} / 3</div>
      <div className="merge-grid">
        {tiles.map((value, index) => (
          <button key={`${value}-${index}`} type="button" className="number-tile" aria-pressed={selected === index} onClick={() => pick(index)}>
            {value}
          </button>
        ))}
      </div>
    </div>
  );
}

function FindGame({ petName, onWin }: { petName: string; onWin: () => void }) {
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 6));
  const [showing, setShowing] = useState(true);
  const [message, setMessage] = useState(`Remember where ${petName} is hiding.`);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShowing(false), 1300);
    return () => window.clearTimeout(timer);
  }, [target]);
  function choose(index: number) {
    if (showing) return;
    if (index === target) {
      setDone(true);
      onWin();
    } else {
      setMessage('Not that cushion—take another look.');
      setShowing(true);
      window.setTimeout(() => setShowing(false), 900);
    }
  }
  if (done) return <WinMessage onAgain={() => { setTarget(Math.floor(Math.random() * 6)); setShowing(true); setDone(false); }} />;
  return (
    <div>
      <div className="game-score">{message}</div>
      <div className="memory-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <button key={index} type="button" className="memory-card" onClick={() => choose(index)}>
            {showing && index === target ? petName.slice(0, 1).toUpperCase() : '?'}
          </button>
        ))}
      </div>
    </div>
  );
}

function WordGame({ onWin }: { onWin: () => void }) {
  const words = ['PAWS', 'COZY', 'TREAT', 'BRUSH'];
  const [wordIndex, setWordIndex] = useState(0);
  const word = words[wordIndex];
  const letters = useMemo(() => word.split('').sort((a, b) => b.localeCompare(a)), [word]);
  const [answer, setAnswer] = useState('');
  const [done, setDone] = useState(false);
  function add(letter: string) {
    const next = answer + letter;
    setAnswer(next);
    if (next === word) {
      setDone(true);
      onWin();
    } else if (!word.startsWith(next)) {
      window.setTimeout(() => setAnswer(''), 350);
    }
  }
  if (done) return <WinMessage onAgain={() => { setWordIndex((wordIndex + 1) % words.length); setAnswer(''); setDone(false); }} />;
  return (
    <div>
      <div className="word-answer">{answer.padEnd(word.length, '·')}</div>
      <div className="letter-row">
        {letters.map((letter, index) => <button key={`${letter}-${index}`} type="button" className="letter-btn" onClick={() => add(letter)}>{letter}</button>)}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAnswer('')}>Clear</button>
    </div>
  );
}

function SlideGame({ onWin }: { onWin: () => void }) {
  const start = [1, 2, 3, 4, 5, 6, 0, 7, 8];
  const [tiles, setTiles] = useState(start);
  const [done, setDone] = useState(false);
  function move(index: number) {
    const blank = tiles.indexOf(0);
    const neighbors = [blank - 3, blank + 3, ...(blank % 3 > 0 ? [blank - 1] : []), ...(blank % 3 < 2 ? [blank + 1] : [])];
    if (!neighbors.includes(index)) return;
    const next = [...tiles];
    [next[blank], next[index]] = [next[index], next[blank]];
    setTiles(next);
    if (next.every((value, tileIndex) => value === (tileIndex === 8 ? 0 : tileIndex + 1))) {
      setDone(true);
      onWin();
    }
  }
  if (done) return <WinMessage onAgain={() => { setTiles(start); setDone(false); }} />;
  return <div className="slide-grid">{tiles.map((value, index) => <button key={value} type="button" className="slide-tile" disabled={value === 0} onClick={() => move(index)}>{value || ''}</button>)}</div>;
}

function TileGame({ onWin }: { onWin: () => void }) {
  const [cards] = useState(() => ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D'].sort(() => Math.random() - .5));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  function flip(index: number) {
    if (open.length === 2 || matched.includes(index)) return;
    const next = [...open, index];
    setOpen(next);
    if (next.length === 2) {
      if (cards[next[0]] === cards[next[1]]) {
        const matches = [...matched, ...next];
        window.setTimeout(() => { setMatched(matches); setOpen([]); }, 300);
        if (matches.length === cards.length) {
          window.setTimeout(() => { setDone(true); onWin(); }, 350);
        }
      } else {
        window.setTimeout(() => setOpen([]), 650);
      }
    }
  }
  if (done) return <WinMessage onAgain={() => { setOpen([]); setMatched([]); setDone(false); }} />;
  return <div className="tile-grid">{cards.map((value, index) => <button key={index} type="button" className="memory-card" onClick={() => flip(index)}>{open.includes(index) || matched.includes(index) ? value : ''}</button>)}</div>;
}

function ColorGame({ onWin }: { onWin: () => void }) {
  const colors = ['coral', 'gold', 'sage', 'plum'] as const;
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const target = colors[(round * 3 + 1) % colors.length];
  function sort(color: string) {
    if (color !== target) return;
    const next = round + 1;
    setRound(next);
    if (next === 5) {
      setDone(true);
      onWin();
    }
  }
  if (done) return <WinMessage onAgain={() => { setRound(0); setDone(false); }} />;
  return (
    <div>
      <div className="sort-object"><span className={`color-dot ${target}`} /> Sort this toy</div>
      <div className="color-bins">
        {colors.map((color) => <button key={color} type="button" className={`color-bin ${color}`} aria-label={`${color} basket`} onClick={() => sort(color)} />)}
      </div>
      <div className="game-score">Sorted: {round} / 5</div>
    </div>
  );
}
