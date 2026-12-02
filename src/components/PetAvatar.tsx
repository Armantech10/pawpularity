import { useId } from 'react';
import type { OwnerActionId, PetMood, PetSpecies } from '../game/types';

interface PetAvatarProps {
  species: PetSpecies;
  mood: PetMood;
  name: string;
  size?: number;
  reaction?: OwnerActionId | null;
  accessory?: string | null;
}

const PALETTES: Record<
  PetSpecies,
  { primary: string; secondary: string; belly: string; earInner: string; nose: string }
> = {
  cat: {
    primary: '#F39C6B',
    secondary: '#D97B48',
    belly: '#FFF3E4',
    earInner: '#F9B8B0',
    nose: '#E07A86',
  },
  dog: {
    primary: '#E6B274',
    secondary: '#B87A3D',
    belly: '#FFF6E8',
    earInner: '#D49464',
    nose: '#4B3227',
  },
  fox: {
    primary: '#E66E3E',
    secondary: '#B84720',
    belly: '#FFF7EE',
    earInner: '#563930',
    nose: '#3C2822',
  },
  bunny: {
    primary: '#EFE6F7',
    secondary: '#C9B5DC',
    belly: '#FFFFFF',
    earInner: '#F5B8C8',
    nose: '#E0829D',
  },
};

export function PetAvatar({ species, mood, name, size = 190, reaction = null, accessory = null }: PetAvatarProps) {
  const palette = PALETTES[species];
  const animClass = `pet-anim-${mood}`;
  const id = useId().replace(/:/g, '');
  const furGradient = `fur-${id}`;
  const bodyShadow = `shadow-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      role="img"
      aria-label={`${name} the ${species}, currently feeling ${mood}`}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={furGradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".38" />
          <stop offset=".3" stopColor={palette.primary} />
          <stop offset="1" stopColor={palette.secondary} />
        </linearGradient>
        <filter id={bodyShadow} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#4b2c21" floodOpacity=".22" />
        </filter>
        <radialGradient id={`rug-${id}`}>
          <stop offset="0" stopColor="#6e4837" stopOpacity=".34" />
          <stop offset="1" stopColor="#6e4837" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Cozy rug shadow */}
      <ellipse cx="110" cy="194" rx="76" ry="18" fill={`url(#rug-${id})`} />

      <g className={`${animClass}${reaction ? ` pet-react-${reaction}` : ''}`} filter={`url(#${bodyShadow})`}>
        {/* Tail */}
        {species === 'fox' && (
          <path
            d="M152 152 C192 146, 200 105, 174 96 C158 92, 152 118, 146 138 Z"
            fill={palette.primary}
            stroke={palette.secondary}
            strokeWidth="3"
          />
        )}
        {species === 'fox' && (
          <path d="M174 96 C188 100, 191 116, 176 122 C168 112, 166 102, 174 96 Z" fill="#FFF7EE" />
        )}
        {species === 'cat' && (
          <path
            d="M150 158 C184 156, 188 118, 172 112 C164 109, 162 122, 166 130 C170 138, 162 148, 148 148"
            fill="none"
            stroke={palette.primary}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}
        {species === 'dog' && (
          <path
            d="M150 152 C176 144, 184 124, 174 114"
            fill="none"
            stroke={palette.secondary}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}
        {species === 'bunny' && (
          <circle cx="154" cy="158" r="14" fill="#FFFFFF" stroke={palette.secondary} strokeWidth="2.5" />
        )}

        {/* Ears */}
        {species === 'cat' && (
          <>
            <polygon
              points="58,84 48,32 92,62"
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon points="62,76 56,44 84,64" fill={palette.earInner} />
            <polygon
              points="162,84 172,32 128,62"
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon points="158,76 164,44 136,64" fill={palette.earInner} />
          </>
        )}

        {species === 'fox' && (
          <>
            <polygon
              points="56,88 42,24 94,58"
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon points="60,78 50,38 84,60" fill={palette.earInner} />
            <polygon
              points="164,88 178,24 126,58"
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon points="160,78 170,38 136,60" fill={palette.earInner} />
          </>
        )}

        {species === 'dog' && (
          <>
            <ellipse
              cx="52"
              cy="94"
              rx="18"
              ry="34"
              transform={mood === 'hungry' ? 'rotate(10 52 94)' : 'rotate(18 52 94)'}
              fill={palette.secondary}
            />
            <ellipse
              cx="168"
              cy="94"
              rx="18"
              ry="34"
              transform={mood === 'hungry' ? 'rotate(-10 168 94)' : 'rotate(-18 168 94)'}
              fill={palette.secondary}
            />
          </>
        )}

        {species === 'bunny' && (
          <>
            <ellipse
              cx="80"
              cy="46"
              rx="15"
              ry="36"
              transform={mood === 'hungry' ? 'rotate(-16 80 46)' : 'rotate(-8 80 46)'}
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
            />
            <ellipse
              cx="80"
              cy="48"
              rx="7"
              ry="24"
              transform={mood === 'hungry' ? 'rotate(-16 80 48)' : 'rotate(-8 80 48)'}
              fill={palette.earInner}
            />
            <ellipse
              cx="140"
              cy="46"
              rx="15"
              ry="36"
              transform={mood === 'hungry' ? 'rotate(16 140 46)' : 'rotate(8 140 46)'}
              fill={palette.primary}
              stroke={palette.secondary}
              strokeWidth="3"
            />
            <ellipse
              cx="140"
              cy="48"
              rx="7"
              ry="24"
              transform={mood === 'hungry' ? 'rotate(16 140 48)' : 'rotate(8 140 48)'}
              fill={palette.earInner}
            />
          </>
        )}

        {/* Body */}
        <ellipse
          cx="110"
          cy="152"
          rx="48"
          ry="40"
          fill={`url(#${furGradient})`}
          stroke={palette.secondary}
          strokeWidth="3"
        />
        <ellipse cx="110" cy="158" rx="30" ry="26" fill={palette.belly} opacity=".94" />
        <ellipse cx="93" cy="138" rx="17" ry="10" fill="#fff" opacity=".16" transform="rotate(-18 93 138)" />

        {/* Collar */}
        <path
          d="M72 126 Q110 138 148 126"
          fill="none"
          stroke="#E36446"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="110" cy="134" r="6" fill="#F4B942" stroke="#B67C14" strokeWidth="1.5" />
        {accessory === 'coral-scarf' && (
          <path d="M76 127 Q110 145 144 127 L137 145 Q110 154 83 145 Z" fill="#ed6d50" stroke="#b94b35" strokeWidth="2" />
        )}
        {accessory === 'moon-charm' && (
          <path d="M108 136a8 8 0 1 0 8 8 6 6 0 1 1-8-8Z" fill="#f4d98a" stroke="#9b7c43" strokeWidth="1.5" />
        )}
        {accessory === 'garden-crown' && (
          <path d="M78 58 88 42l12 13 11-18 12 18 13-13 7 18Z" fill="#f2b84a" stroke="#a86d21" strokeWidth="2" strokeLinejoin="round" />
        )}

        {/* Head */}
        <ellipse
          cx="110"
          cy="94"
          rx="54"
          ry="44"
          fill={`url(#${furGradient})`}
          stroke={palette.secondary}
          strokeWidth="3"
        />
        <ellipse cx="92" cy="72" rx="22" ry="10" fill="#fff" opacity=".18" transform="rotate(-14 92 72)" />

        {/* Fox white cheeks */}
        {species === 'fox' && (
          <>
            <path d="M58 96 Q82 92 104 116 Q76 134 58 106 Z" fill="#FFF7EE" />
            <path d="M162 96 Q138 92 116 116 Q144 134 162 106 Z" fill="#FFF7EE" />
          </>
        )}

        {/* Dog snout patch */}
        {species === 'dog' && <ellipse cx="110" cy="108" rx="24" ry="18" fill={palette.belly} />}

        {/* Rosy Cheeks */}
        <ellipse
          cx="74"
          cy="106"
          rx="9"
          ry="5.5"
          fill="#F48A8A"
          opacity={mood === 'happy' || mood === 'playing' ? 0.72 : 0.4}
        />
        <ellipse
          cx="146"
          cy="106"
          rx="9"
          ry="5.5"
          fill="#F48A8A"
          opacity={mood === 'happy' || mood === 'playing' ? 0.72 : 0.4}
        />

        {/* Eyes by Mood */}
        {mood === 'happy' ? (
          <>
            <path
              d="M78 92 Q86 82 94 92"
              fill="none"
              stroke="#2D211B"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M126 92 Q134 82 142 92"
              fill="none"
              stroke="#2D211B"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </>
        ) : mood === 'hungry' ? (
          <>
            <circle cx="86" cy="91" r="6.5" fill="#2D211B" />
            <circle cx="88" cy="89" r="2.2" fill="#FFFFFF" />
            <circle cx="134" cy="91" r="6.5" fill="#2D211B" />
            <circle cx="136" cy="89" r="2.2" fill="#FFFFFF" />
            <path d="M76 81 L93 84" stroke="#5A4035" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M144 81 L127 84" stroke="#5A4035" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="86" cy="90" r="7" fill="#2D211B" />
            <circle cx="88.5" cy="87.5" r="2.6" fill="#FFFFFF" />
            <circle cx="134" cy="90" r="7" fill="#2D211B" />
            <circle cx="136.5" cy="87.5" r="2.6" fill="#FFFFFF" />
            {mood === 'playing' && (
              <>
                <circle cx="83" cy="93" r="1.4" fill="#FFFFFF" />
                <circle cx="131" cy="93" r="1.4" fill="#FFFFFF" />
              </>
            )}
          </>
        )}

        {/* Nose & Mouth */}
        <ellipse cx="110" cy="102" rx="6" ry="4.5" fill={palette.nose} />
        {mood === 'hungry' ? (
          <path
            d="M102 114 Q110 109 118 114"
            fill="none"
            stroke="#2D211B"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ) : mood === 'playing' ? (
          <path
            d="M101 108 Q110 122 119 108 Z"
            fill="#E36B78"
            stroke="#2D211B"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M100 109 Q105 115 110 109 Q115 115 120 109"
            fill="none"
            stroke="#2D211B"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}

        {/* Cat whiskers */}
        {(species === 'cat' || species === 'bunny') && (
          <g stroke="#7A5E50" strokeWidth="2" strokeLinecap="round" opacity="0.65">
            <line x1="48" y1="98" x2="68" y2="101" />
            <line x1="46" y1="108" x2="68" y2="107" />
            <line x1="172" y1="98" x2="152" y2="101" />
            <line x1="174" y1="108" x2="152" y2="107" />
          </g>
        )}

        {/* Paws */}
        <ellipse
          cx="82"
          cy="184"
          rx="14"
          ry="9"
          fill={palette.belly}
          stroke={palette.secondary}
          strokeWidth="2.5"
        />
        <ellipse
          cx="138"
          cy="184"
          rx="14"
          ry="9"
          fill={palette.belly}
          stroke={palette.secondary}
          strokeWidth="2.5"
        />
      </g>

      {/* Mood Decorations */}
      {mood === 'happy' && (
        <g className="pet-float-accent">
          <path
            d="M174 44 C174 37 183 37 183 44 C183 37 192 37 192 44 C192 52 183 58 183 58 C183 58 174 52 174 44 Z"
            fill="#E36446"
          />
          <circle cx="42" cy="52" r="4" fill="#F4B942" />
          <circle cx="188" cy="74" r="3" fill="#F4B942" />
        </g>
      )}

      {mood === 'playing' && (
        <g className="pet-float-accent">
          <circle cx="180" cy="166" r="14" fill="#E36446" stroke="#B64026" strokeWidth="2.5" />
          <path d="M169 162 Q180 170 191 162" fill="none" stroke="#FFE8E0" strokeWidth="2" />
          <path d="M172 172 Q180 162 189 172" fill="none" stroke="#FFE8E0" strokeWidth="2" />
          <polygon points="44,44 47,52 55,52 49,57 51,65 44,60 37,65 39,57 33,52 41,52" fill="#F4B942" />
        </g>
      )}

      {mood === 'hungry' && (
        <g className="pet-float-accent">
          <rect
            x="156"
            y="24"
            width="46"
            height="34"
            rx="14"
            fill="#FFFFFF"
            stroke="#DFC3A7"
            strokeWidth="2.5"
          />
          <circle cx="154" cy="64" r="5" fill="#FFFFFF" stroke="#DFC3A7" strokeWidth="2" />
          <circle cx="179" cy="41" r="7" fill="#D9822B" />
          <circle cx="172" cy="36" r="3.5" fill="#D9822B" />
          <circle cx="186" cy="36" r="3.5" fill="#D9822B" />
        </g>
      )}
    </svg>
  );
}
