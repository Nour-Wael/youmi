import type {FlowerType} from '../types/planner.ts';

export function YoumiLogo({size = 32}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="var(--bg-tint-lavender)" />
      <g transform="translate(32 32)">
        <path d="M0 -18 C6 -14 8 -6.5 3.6 -2 C2 0 -2 0 -3.6 -2 C-8 -6.5 -6 -14 0 -18 Z" fill="#B2A0D8" />
        <path d="M0 -18 C6 -14 8 -6.5 3.6 -2 C2 0 -2 0 -3.6 -2 C-8 -6.5 -6 -14 0 -18 Z" fill="#F0C1B6" transform="rotate(72)" />
        <path d="M0 -18 C6 -14 8 -6.5 3.6 -2 C2 0 -2 0 -3.6 -2 C-8 -6.5 -6 -14 0 -18 Z" fill="#A9C6A1" transform="rotate(144)" />
        <path d="M0 -18 C6 -14 8 -6.5 3.6 -2 C2 0 -2 0 -3.6 -2 C-8 -6.5 -6 -14 0 -18 Z" fill="#A6C4DF" transform="rotate(216)" />
        <path d="M0 -18 C6 -14 8 -6.5 3.6 -2 C2 0 -2 0 -3.6 -2 C-8 -6.5 -6 -14 0 -18 Z" fill="#E8B2C2" transform="rotate(288)" />
        <circle cx="0" cy="0" r="5.4" fill="#FFF8F0" />
        <circle cx="0" cy="0" r="2.8" fill="#F2D893" />
      </g>
    </svg>
  );
}

interface FlowerIconProps {
  type: FlowerType;
  color: string;
  bloomed: boolean;
  size?: number;
  animate?: boolean;
}

export function FlowerIcon({type, color, bloomed, size = 40, animate = false}: FlowerIconProps) {
  const petalOpacity = bloomed ? 0.96 : 0.3;
  const scale = bloomed ? 1 : 0.7;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 transition-transform duration-300 ${animate && bloomed ? 'animate-bloom' : ''}`}
      aria-hidden="true"
    >
      {/* Soft stem */}
      <path d="M32 36 Q32 48 32 58" stroke="var(--accent-sage)" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d={bloomed ? 'M32 48 C24 44 20 47 22 52 C26 52 30 50 32 48 Z' : 'M32 50 C27 48 25 50 26 53 C28 53 31 52 32 50 Z'}
        fill="var(--accent-sage)"
        opacity={bloomed ? 0.85 : 0.45}
      />

      {/* Bloom head */}
      <g
        transform={`translate(32 28) scale(${scale})`}
        style={{transition: 'transform 360ms cubic-bezier(0.16, 1, 0.3, 1)'}}
      >
        {!bloomed ? (
          /* Quiet closed bud waiting to bloom */
          <g>
            <path d="M0 -13 C7 -7 9 3 0 10 C-9 3 -7 -7 0 -13 Z" fill={color} opacity={0.42} stroke={color} strokeWidth="1.6" />
            <path d="M0 -11 C3 -4 3 4 0 8 C-3 4 -3 -4 0 -11 Z" fill={color} opacity={0.28} />
          </g>
        ) : type === 'lavender' ? (
          <g opacity={petalOpacity}>
            <ellipse cx="0" cy="-14" rx="4.2" ry="5.5" fill={color} />
            <ellipse cx="-6" cy="-7" rx="4.6" ry="3.8" transform="rotate(-24 -6 -7)" fill={color} />
            <ellipse cx="6" cy="-7" rx="4.6" ry="3.8" transform="rotate(24 6 -7)" fill={color} />
            <ellipse cx="-7" cy="0" rx="4.8" ry="4" transform="rotate(-20 -7 0)" fill={color} opacity="0.88" />
            <ellipse cx="7" cy="0" rx="4.8" ry="4" transform="rotate(20 7 0)" fill={color} opacity="0.88" />
            <ellipse cx="-5" cy="7" rx="4.4" ry="3.6" transform="rotate(-14 -5 7)" fill={color} opacity="0.78" />
            <ellipse cx="5" cy="7" rx="4.4" ry="3.6" transform="rotate(14 5 7)" fill={color} opacity="0.78" />
            <circle cx="0" cy="-2" r="2.2" fill="#FFF8F0" opacity="0.8" />
          </g>
        ) : type === 'sunflower' ? (
          <g opacity={petalOpacity}>
            {Array.from({length: 10}).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-14"
                rx="3.8"
                ry="8.2"
                fill={color}
                transform={`rotate(${i * 36})`}
              />
            ))}
            <circle cx="0" cy="0" r="7.4" fill="#6F5044" />
            <circle cx="-1.5" cy="-1.5" r="2" fill="#8C6B5C" opacity="0.65" />
          </g>
        ) : type === 'lotus' ? (
          <g opacity={petalOpacity}>
            <ellipse cx="0" cy="-10" rx="6.5" ry="12" fill={color} />
            <ellipse cx="-9" cy="-5" rx="6" ry="11" transform="rotate(-38 -9 -5)" fill={color} opacity="0.9" />
            <ellipse cx="9" cy="-5" rx="6" ry="11" transform="rotate(38 9 -5)" fill={color} opacity="0.9" />
            <ellipse cx="-12" cy="3" rx="5.2" ry="9" transform="rotate(-68 -12 3)" fill={color} opacity="0.75" />
            <ellipse cx="12" cy="3" rx="5.2" ry="9" transform="rotate(68 12 3)" fill={color} opacity="0.75" />
            <circle cx="0" cy="2" r="4.5" fill="#F8E2A6" />
          </g>
        ) : type === 'tulip' ? (
          <g opacity={petalOpacity}>
            <path d="M-12 -10 C-14 4 -8 12 0 12 C8 12 14 4 12 -10 C8 -6 4 -12 0 -15 C-4 -12 -8 -6 -12 -10 Z" fill={color} />
            <path d="M0 -15 C4 -7 5 3 0 12 C-5 3 -4 -7 0 -15 Z" fill="#FFF8F0" opacity="0.24" />
          </g>
        ) : type === 'rose' ? (
          <g opacity={petalOpacity}>
            <circle cx="0" cy="0" r="14" fill={color} opacity="0.52" />
            <path d="M-11 -4 C-11 -14 11 -14 11 -3 C11 8 -6 12 -11 2 Z" fill={color} opacity="0.88" />
            <path d="M-6 -2 C-6 -9 7 -9 7 -1 C7 5 -3 7 -6 1 Z" fill="#FFF8F0" opacity="0.3" />
            <path d="M-3 -1 C-3 -4 3 -4 3 0 C3 3 -1 4 -3 1 Z" fill={color} />
          </g>
        ) : type === 'chamomile' || type === 'daisy' ? (
          <g opacity={petalOpacity}>
            {Array.from({length: 8}).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-12.5"
                rx="4.2"
                ry="8.5"
                fill="#FFFFFF"
                stroke={color}
                strokeWidth="1.2"
                transform={`rotate(${i * 45})`}
              />
            ))}
            <circle cx="0" cy="0" r="5.6" fill="#E9C46A" />
          </g>
        ) : (
          /* Cherry blossom default */
          <g opacity={petalOpacity}>
            {Array.from({length: 5}).map((_, i) => (
              <path
                key={i}
                d="M0 -2 C-8 -8 -10 -17 -3 -19 C-1 -17 1 -17 3 -19 C10 -17 8 -8 0 -2 Z"
                fill={color}
                transform={`rotate(${i * 72})`}
              />
            ))}
            <circle cx="0" cy="0" r="4.6" fill="#FFF8F0" />
            <circle cx="0" cy="0" r="2.2" fill="#E5AE7E" />
          </g>
        )}
      </g>
    </svg>
  );
}

interface OrchardTreeProps {
  stage: 1 | 2 | 3 | 4 | 5;
  accentColor: string;
  size?: number;
}

export function OrchardTree({stage, accentColor, size = 128}: OrchardTreeProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" className="mx-auto" aria-hidden="true">
      {/* Soft hand-painted ground meadow mound with tiny wildflowers */}
      <ellipse cx="60" cy="103" rx="42" ry="9.5" fill="#B8CEB2" opacity="0.34" />
      <ellipse cx="60" cy="104" rx="26" ry="5.5" fill="#9E8976" opacity="0.22" />
      <circle cx="34" cy="103" r="2.1" fill="#F0C1B6" opacity="0.8" />
      <circle cx="85" cy="101" r="1.9" fill="#F2D893" opacity="0.85" />
      <circle cx="77" cy="106" r="1.5" fill="#C9BBE6" opacity="0.8" />
      <circle cx="43" cy="106" r="1.6" fill="#FFF8F0" opacity="0.85" />

      <g className={stage >= 2 ? 'animate-sway' : ''}>
        {stage === 1 && (
          <g>
            <ellipse cx="60" cy="96" rx="6" ry="4" fill="#A0826D" />
            <path d="M60 95 Q60 85 56 80" stroke="#789B70" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="52" cy="79" rx="5.5" ry="3.2" transform="rotate(-26 52 79)" fill="#9EC197" />
          </g>
        )}

        {stage === 2 && (
          <g>
            <path d="M60 101 Q59 83 60 66" stroke="#789B70" strokeWidth="3.8" strokeLinecap="round" />
            <ellipse cx="50" cy="74" rx="10" ry="5.5" transform="rotate(-28 50 74)" fill="#A9C8A2" />
            <ellipse cx="70" cy="70" rx="10" ry="5.5" transform="rotate(28 70 70)" fill="#8FAF87" />
            <circle cx="60" cy="61" r="6" fill={accentColor} opacity="0.82" />
          </g>
        )}

        {stage === 3 && (
          <g>
            <path d="M60 101 Q58 78 60 54" stroke="#8C6D58" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M60 72 Q49 67 45 58" stroke="#8C6D58" strokeWidth="3" strokeLinecap="round" />
            <path d="M60 66 Q70 61 74 54" stroke="#8C6D58" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="48" r="19" fill="#9BBF94" />
            <circle cx="44" cy="56" r="13" fill="#B2D1AB" />
            <circle cx="75" cy="54" r="12" fill="#89AC82" />
            <circle cx="52" cy="45" r="3.4" fill={accentColor} />
            <circle cx="68" cy="52" r="3" fill={accentColor} />
          </g>
        )}

        {stage === 4 && (
          <g>
            <path d="M60 102 Q58 78 60 48" stroke="#7F6250" strokeWidth="7" strokeLinecap="round" />
            <path d="M59 74 Q45 66 37 56" stroke="#7F6250" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M60 68 Q75 60 83 51" stroke="#7F6250" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="60" cy="44" r="24" fill="#9BBF94" />
            <circle cx="39" cy="53" r="16" fill="#B4D2AD" />
            <circle cx="80" cy="51" r="16" fill="#86A97F" />
            <circle cx="60" cy="30" r="14" fill="#C1DAB9" />
            {/* Blossoms */}
            <circle cx="48" cy="39" r="4.6" fill={accentColor} />
            <circle cx="70" cy="37" r="4.2" fill={accentColor} />
            <circle cx="35" cy="52" r="3.8" fill={accentColor} />
            <circle cx="81" cy="49" r="4" fill={accentColor} />
            <circle cx="59" cy="52" r="4.4" fill={accentColor} />
            <circle cx="61" cy="28" r="3.5" fill="#FFF8F0" opacity="0.88" />
          </g>
        )}

        {stage === 5 && (
          <g>
            <path d="M59 103 Q57 76 60 44" stroke="#755847" strokeWidth="9.5" strokeLinecap="round" />
            <path d="M59 77 Q41 68 30 55" stroke="#755847" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M61 72 Q79 62 90 48" stroke="#755847" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="60" cy="40" r="28" fill="#8FB587" />
            <circle cx="34" cy="52" r="20" fill="#B3D1AC" />
            <circle cx="85" cy="50" r="20" fill="#7EA377" />
            <circle cx="49" cy="24" r="17" fill="#BDD8B6" />
            <circle cx="73" cy="26" r="16" fill="#A0C498" />
            {/* Abundant blooms & fruit dots */}
            <circle cx="41" cy="37" r="5" fill={accentColor} />
            <circle cx="62" cy="23" r="4.6" fill={accentColor} />
            <circle cx="78" cy="36" r="5" fill={accentColor} />
            <circle cx="29" cy="52" r="4.2" fill={accentColor} />
            <circle cx="55" cy="46" r="4.8" fill={accentColor} />
            <circle cx="87" cy="51" r="4.4" fill={accentColor} />
            <circle cx="70" cy="55" r="3.8" fill="#FFF8F0" opacity="0.9" />
            <circle cx="46" cy="55" r="3.8" fill="#FFF8F0" opacity="0.88" />
            <circle cx="60" cy="36" r="3" fill="#FFF8F0" opacity="0.82" />
          </g>
        )}
      </g>
    </svg>
  );
}
