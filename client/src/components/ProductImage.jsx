import { useId } from 'react';

// ---------- colour helpers ----------
const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
function shade(hex, amt) {
  const h = (hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  return `rgb(${clamp((t - r) * p + r)},${clamp((t - g) * p + g)},${clamp((t - b) * p + b)})`;
}
const isDark = (hex) => {
  const h = (hex || '#888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 120;
};

export function kindOf(p) {
  const t = `${p.title} ${p.category}`.toLowerCase();
  if (/duffel/.test(t)) return 'duffel';
  if (/wallet/.test(t)) return 'wallet';
  if (/belt/.test(t)) return 'belt';
  if (/backpack|rucksack/.test(t)) return 'backpack';
  if (/tote|handbag/.test(t)) return 'tote';
  if (/messenger|satchel|briefcase|sling|crossbody|bag/.test(t)) return 'messenger';
  if (/polo/.test(t)) return 'polo';
  if (/t-shirt|tee/.test(t)) return 'tee';
  return 'shirt';
}

function patternOf(p) {
  const t = p.title.toLowerCase();
  if (/check|flannel/.test(t)) return 'check';
  if (/stripe|breton|pinstripe/.test(t)) return 'stripe';
  if (/hawaiian|print|graphic/.test(t)) return 'dots';
  if (/corduroy/.test(t)) return 'cord';
  if (/denim|chambray|linen|handloom|oxford/.test(t)) return 'weave';
  return null;
}

// ---------- garment / bag outlines ----------
const SHIRT_BODY = 'M72 44 L102 30 Q120 46 138 30 L168 44 L208 84 L187 106 L170 92 L170 208 L70 208 L70 92 L53 106 L32 84 Z';
const TEE_BODY = 'M74 44 Q120 66 166 44 L208 82 L186 104 L169 92 L169 206 L71 206 L71 92 L54 104 L32 82 Z';

function Shape({ kind, variant, fill, dark, line, id }) {
  const stroke = line;
  const gar = { fill, stroke, strokeWidth: 1.6, strokeLinejoin: 'round' };
  const mark = { fill: 'none', stroke, strokeWidth: 1.4, strokeLinecap: 'round' };
  const btn = dark ? '#e9e9e9' : '#f6f4ee';
  const overlay = `url(#${id}-pat)`;
  const shine = `url(#${id}-shine)`;

  if (kind === 'shirt' || kind === 'polo') {
    const polo = kind === 'polo';
    const back = variant === 'back';
    return (
      <g>
        <path d={polo ? TEE_BODY : SHIRT_BODY} {...gar} />
        <path d={polo ? TEE_BODY : SHIRT_BODY} fill={overlay} />
        <path d={polo ? TEE_BODY : SHIRT_BODY} fill={shine} />
        {!back && !polo && (<>
          <path d="M102 30 L120 62 L106 66 L86 44 Z" fill={shade(fill, dark ? 0.18 : -0.08)} {...{ stroke, strokeWidth: 1.4 }} />
          <path d="M138 30 L120 62 L134 66 L154 44 Z" fill={shade(fill, dark ? 0.18 : -0.08)} {...{ stroke, strokeWidth: 1.4 }} />
          <path d="M120 62 V208" {...mark} />
          {[80, 106, 132, 158, 184].map((y) => <circle key={y} cx="120" cy={y} r="2.6" fill={btn} stroke={stroke} strokeWidth="1" />)}
          <rect x="136" y="98" width="22" height="26" rx="2" {...mark} />
          <path d="M70 92 L53 106 M170 92 L187 106" {...mark} />
        </>)}
        {!back && polo && (<>
          <path d="M96 38 Q120 70 144 38 L134 32 L120 50 L106 32 Z" fill={shade(fill, dark ? 0.2 : -0.1)} stroke={stroke} strokeWidth="1.4" />
          <path d="M120 50 V92" {...mark} />
          <circle cx="120" cy="64" r="2.4" fill={btn} stroke={stroke} strokeWidth="1" />
          <circle cx="120" cy="80" r="2.4" fill={btn} stroke={stroke} strokeWidth="1" />
          <path d="M54 104 L71 92 M186 104 L169 92" {...mark} />
        </>)}
        {back && (<>
          <path d={polo ? 'M96 38 Q120 54 144 38' : 'M102 30 Q120 46 138 30 L138 40 Q120 56 102 40 Z'} fill={shade(fill, dark ? 0.2 : -0.1)} stroke={stroke} strokeWidth="1.4" />
          <path d="M70 70 Q120 82 170 70" {...mark} />
          <path d="M120 80 V104" {...mark} />
          <path d="M70 92 L53 106 M170 92 L187 106" {...mark} />
        </>)}
      </g>
    );
  }
  if (kind === 'tee') {
    const back = variant === 'back';
    return (
      <g>
        <path d={TEE_BODY} {...gar} />
        <path d={TEE_BODY} fill={overlay} />
        <path d={TEE_BODY} fill={shine} />
        <path d={back ? 'M98 46 Q120 56 142 46' : 'M96 44 Q120 78 144 44'} {...mark} strokeWidth="3.2" />
        <path d="M54 104 L71 92 M186 104 L169 92" {...mark} />
        {!back && <circle cx="120" cy="120" r="16" fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="3 3" opacity=".35" />}
      </g>
    );
  }
  if (kind === 'messenger') {
    return (
      <g>
        <path d="M62 104 C62 28 178 28 178 104" fill="none" stroke={shade(fill, -0.3)} strokeWidth="9" strokeLinecap="round" />
        <rect x="46" y="100" width="148" height="106" rx="14" {...gar} />
        <rect x="46" y="100" width="148" height="106" rx="14" fill={overlay} />
        <path d="M46 116 Q46 100 62 100 H178 Q194 100 194 116 V150 Q120 184 46 150 Z" fill={shade(fill, dark ? 0.12 : -0.12)} stroke={stroke} strokeWidth="1.6" />
        <rect x="108" y="152" width="24" height="26" rx="4" fill={shade(fill, -0.45)} stroke={stroke} strokeWidth="1.2" />
        <circle cx="120" cy="165" r="3" fill="#d7b35b" />
        <rect x="60" y="176" width="44" height="22" rx="4" fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="3 3" />
        <path d="M46 100 H194" stroke="#00000022" strokeWidth="4" />
        <rect x="46" y="100" width="148" height="106" rx="14" fill={shine} />
      </g>
    );
  }
  if (kind === 'tote') {
    const body = 'M54 98 H186 L198 208 H42 Z';
    return (
      <g>
        <path d="M86 98 C86 36 154 36 154 98" fill="none" stroke={shade(fill, -0.3)} strokeWidth="9" strokeLinecap="round" />
        <path d={body} {...gar} />
        <path d={body} fill={overlay} />
        <path d="M54 98 H186" stroke={stroke} strokeWidth="3" />
        <path d="M62 112 H178" {...mark} strokeDasharray="4 4" />
        <rect x="92" y="140" width="56" height="40" rx="4" fill="none" stroke={stroke} strokeWidth="1.4" />
        <path d={body} fill={shine} />
      </g>
    );
  }
  if (kind === 'duffel') {
    return (
      <g>
        <path d="M82 108 C82 60 158 60 158 108" fill="none" stroke={shade(fill, -0.3)} strokeWidth="9" strokeLinecap="round" />
        <rect x="26" y="104" width="188" height="92" rx="44" {...gar} />
        <rect x="26" y="104" width="188" height="92" rx="44" fill={overlay} />
        <path d="M54 112 H186" stroke={stroke} strokeWidth="2.4" strokeDasharray="6 3" />
        <rect x="74" y="140" width="92" height="38" rx="10" fill="none" stroke={stroke} strokeWidth="1.4" />
        <path d="M44 150 H72 M168 150 H196" {...mark} />
        <rect x="26" y="104" width="188" height="92" rx="44" fill={shine} />
      </g>
    );
  }
  if (kind === 'backpack') {
    const body = 'M70 78 Q70 40 120 40 Q170 40 170 78 V198 Q170 212 156 212 H84 Q70 212 70 198 Z';
    return (
      <g>
        <path d="M104 40 Q120 18 136 40" fill="none" stroke={shade(fill, -0.3)} strokeWidth="7" strokeLinecap="round" />
        <path d={body} {...gar} />
        <path d={body} fill={overlay} />
        <path d="M70 100 Q120 116 170 100" {...mark} />
        <rect x="86" y="128" width="68" height="62" rx="12" fill={shade(fill, dark ? 0.12 : -0.1)} stroke={stroke} strokeWidth="1.5" />
        <path d="M96 140 H144" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="112" y="136" width="16" height="9" rx="3" fill="#d7b35b" />
        <path d="M70 120 Q52 140 56 180 M170 120 Q188 140 184 180" fill="none" stroke={shade(fill, -0.32)} strokeWidth="8" strokeLinecap="round" />
        <path d={body} fill={shine} />
      </g>
    );
  }
  if (kind === 'wallet') {
    return (
      <g>
        <rect x="40" y="76" width="160" height="104" rx="12" {...gar} />
        <rect x="40" y="76" width="160" height="104" rx="12" fill={overlay} />
        <rect x="48" y="84" width="144" height="88" rx="8" fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="4 3" />
        <path d="M40 112 H200" stroke={stroke} strokeWidth="1.4" />
        <rect x="160" y="124" width="40" height="32" rx="8" fill={shade(fill, -0.2)} stroke={stroke} strokeWidth="1.4" />
        <circle cx="178" cy="140" r="4" fill="#d7b35b" />
        <rect x="40" y="76" width="160" height="104" rx="12" fill={shine} />
      </g>
    );
  }
  // belt
  return (
    <g>
      <rect x="22" y="104" width="196" height="30" rx="4" {...gar} />
      <rect x="22" y="104" width="196" height="30" rx="4" fill={overlay} />
      {[100, 120, 140, 160, 180].map((x) => <circle key={x} cx={x} cy="119" r="3" fill="#00000040" />)}
      <rect x="26" y="94" width="44" height="50" rx="6" fill="none" stroke="#c9ccd1" strokeWidth="6" />
      <rect x="44" y="109" width="40" height="6" rx="3" fill="#c9ccd1" />
      <path d="M22 134 H218" stroke="#00000022" strokeWidth="2" />
      <rect x="22" y="104" width="196" height="30" rx="4" fill={shine} />
    </g>
  );
}

function Patterns({ id, type, fill, dark }) {
  const a = dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)';
  const b = dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.45)';
  return (
    <defs>
      <pattern id={`${id}-pat`} width={type === 'check' ? 24 : type === 'stripe' ? 14 : type === 'dots' ? 22 : 6} height={type === 'check' ? 24 : type === 'stripe' ? 14 : type === 'dots' ? 22 : 6} patternUnits="userSpaceOnUse">
        {type === 'check' && (<><rect width="24" height="12" fill={a} opacity=".5" /><rect width="12" height="24" fill={a} opacity=".5" /></>)}
        {type === 'stripe' && <rect width="14" height="6" fill={b} opacity=".9" />}
        {type === 'dots' && (<><circle cx="6" cy="6" r="3.4" fill={b} /><path d="M15 14 q4 -6 8 0" stroke={a} strokeWidth="1.6" fill="none" /></>)}
        {type === 'cord' && <rect width="3" height="6" fill={a} opacity=".55" />}
        {type === 'weave' && (<><path d="M0 0 L6 6 M6 0 L0 6" stroke={a} strokeWidth=".5" opacity=".6" /></>)}
        {!type && <rect width="6" height="6" fill="none" />}
      </pattern>
      <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".22" />
        <stop offset=".55" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".16" />
      </linearGradient>
      <radialGradient id={`${id}-bg`} cx="50%" cy="38%" r="75%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#eceff3" />
      </radialGradient>
    </defs>
  );
}

export const VARIANTS = ['front', 'back', 'detail'];

export default function ProductImage({ product, variant = 'front', className = '', alt }) {
  const uid = useId().replace(/[:]/g, '');
  const real = product.images && product.images.length ? product.images[Math.min(VARIANTS.indexOf(variant), product.images.length - 1)] : null;
  if (real) return <img className={`pimg ${className}`} src={real} alt={alt || product.title} loading="lazy" />;

  const kind = kindOf(product);
  const fill = product.color?.hex || '#6b8cae';
  const dark = isDark(fill);
  const line = shade(fill, dark ? 0.4 : -0.38);
  const pat = patternOf(product);
  const viewBox = variant === 'detail' ? (['shirt', 'polo', 'tee'].includes(kind) ? '56 18 128 128' : '40 40 160 160') : '0 0 240 240';

  return (
    <svg className={`pimg ${className}`} viewBox={viewBox} role="img" aria-label={alt || product.title} preserveAspectRatio="xMidYMid meet">
      <Patterns id={uid} type={pat} fill={fill} dark={dark} />
      <rect x="-20" y="-20" width="300" height="300" fill={`url(#${uid}-bg)`} />
      <ellipse cx="120" cy="218" rx="76" ry="8" fill="#000" opacity=".10" />
      <Shape kind={kind} variant={variant === 'detail' ? 'front' : variant} fill={fill} dark={dark} line={line} id={uid} />
    </svg>
  );
}
