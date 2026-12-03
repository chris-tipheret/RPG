export interface HistoricalPortraitPreset {
  id: string;
  label: string;
  dataUrl: string;
}

function makeCameoSvg(params: {
  bg1: string;
  bg2: string;
  coat: string;
  accent: string;
  skin: string;
  hair: string;
  hat?: 'bicorne' | 'hood' | 'coiffure' | 'none';
  glasses?: boolean;
}): string {
  const { bg1, bg2, coat, accent, skin, hair, hat = 'none', glasses = false } = params;
  const hatSvg =
    hat === 'bicorne'
      ? `<path d="M22 46 Q60 12 98 46 Q80 34 60 36 Q40 34 22 46 Z" fill="#171411" stroke="${accent}" stroke-width="1.5"/>`
      : hat === 'hood'
      ? `<path d="M28 82 Q24 22 60 18 Q96 22 92 82 L80 62 Q76 34 60 34 Q44 34 40 62 Z" fill="${coat}"/>`
      : hat === 'coiffure'
      ? `<ellipse cx="60" cy="30" rx="22" ry="13" fill="${hair}"/><circle cx="60" cy="21" r="4" fill="${accent}"/>`
      : '';

  const glassesSvg = glasses
    ? `<circle cx="51" cy="52" r="5.5" fill="none" stroke="${accent}" stroke-width="1.4"/><circle cx="69" cy="52" r="5.5" fill="none" stroke="${accent}" stroke-width="1.4"/><line x1="56.5" y1="52" x2="63.5" y2="52" stroke="${accent}" stroke-width="1.4"/>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <radialGradient id="g" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </radialGradient>
    </defs>
    <rect width="120" height="120" fill="url(#g)"/>
    <circle cx="60" cy="60" r="54" fill="none" stroke="${accent}" stroke-width="2" opacity="0.55"/>
    <path d="M24 120 Q28 84 60 82 Q92 84 96 120 Z" fill="${coat}"/>
    <path d="M48 82 L60 98 L72 82 Z" fill="#EFE4CC" opacity="0.9"/>
    <path d="M56 84 L60 105 L64 84 Z" fill="${accent}" opacity="0.85"/>
    <ellipse cx="60" cy="54" rx="18" ry="22" fill="${skin}"/>
    <path d="M41 52 Q42 30 60 30 Q78 30 79 52 Q74 39 60 39 Q46 39 41 52 Z" fill="${hair}"/>
    ${hatSvg}
    <circle cx="51" cy="52" r="1.8" fill="#1C1712"/>
    <circle cx="69" cy="52" r="1.8" fill="#1C1712"/>
    <path d="M54 65 Q60 68 66 65" fill="none" stroke="#6B4433" stroke-width="1.6" stroke-linecap="round"/>
    ${glassesSvg}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const HISTORICAL_PORTRAIT_PRESETS: HistoricalPortraitPreset[] = [
  {
    id: 'oficial_armada',
    label: 'Oficial da Armada',
    dataUrl: makeCameoSvg({
      bg1: '#2C261F',
      bg2: '#12100E',
      coat: '#1B2838',
      accent: '#C8A253',
      skin: '#E0B899',
      hair: '#2B221B',
      hat: 'bicorne',
    }),
  },
  {
    id: 'dama_corte',
    label: 'Dama da Corte',
    dataUrl: makeCameoSvg({
      bg1: '#352225',
      bg2: '#140E0F',
      coat: '#631D26',
      accent: '#D9B768',
      skin: '#ECCBB3',
      hair: '#3D271D',
      hat: 'coiffure',
    }),
  },
  {
    id: 'cirurgia',
    label: 'Cirurgiã & Boticária',
    dataUrl: makeCameoSvg({
      bg1: '#232C28',
      bg2: '#101412',
      coat: '#2B3E36',
      accent: '#C8A253',
      skin: '#D5A784',
      hair: '#1D1815',
    }),
  },
  {
    id: 'capelao',
    label: 'Frei & Arquivista',
    dataUrl: makeCameoSvg({
      bg1: '#2A231B',
      bg2: '#120F0C',
      coat: '#221E1A',
      accent: '#B89347',
      skin: '#DFB696',
      hair: '#4A3D33',
      hat: 'hood',
    }),
  },
  {
    id: 'tipografo',
    label: 'Aprendiz & Escrivão',
    dataUrl: makeCameoSvg({
      bg1: '#2E2820',
      bg2: '#13110E',
      coat: '#4A3728',
      accent: '#D4AF5A',
      skin: '#C8926E',
      hair: '#1F1916',
    }),
  },
  {
    id: 'emissario',
    label: 'Emissário Disfarçado',
    dataUrl: makeCameoSvg({
      bg1: '#222823',
      bg2: '#0E120F',
      coat: '#1F3A2E',
      accent: '#D4AF5A',
      skin: '#E3BE9E',
      hair: '#5A4A3B',
      glasses: true,
    }),
  },
];
