import { AtmosphereType } from '@/types/game';
import { MusicTrackType } from './WebAudioAtmosphereEngine';

export interface HistoricalAtmospherePreset {
  id: Exclude<AtmosphereType, 'silencio'>;
  label: string;
  shortLabel: string;
  description: string;
  music: MusicTrackType;
  musicTitle: string;
  instrumentation: string;
}

export const HISTORICAL_ATMOSPHERE_PRESETS: HistoricalAtmospherePreset[] = [
  {
    id: 'mar_caravela',
    label: 'Mar em Tempestade / Travessia',
    shortLabel: 'Travessia',
    description: 'Vagas do Atlântico, vento oceânico e vigas da nau',
    music: 'tema_travessia',
    musicTitle: 'Travessia do Atlântico',
    instrumentation: 'Cravo barroco arpejado e cordas graves',
  },
  {
    id: 'salao_corte',
    label: 'Salão da Corte',
    shortLabel: 'Salão da Corte',
    description: 'Murmúrio abafado e acústica solene de câmara',
    music: 'tema_corte',
    musicTitle: 'Minueto do Paço Real',
    instrumentation: 'Cravo de câmara e flauta barroca',
  },
  {
    id: 'porto_noite',
    label: 'Porto / Cais Noturno',
    shortLabel: 'Cais Noturno',
    description: 'Brisa litorânea, maré contra o cais e sino distante',
    music: 'tema_misterio',
    musicTitle: 'Sombras no Paiol',
    instrumentation: 'Pizzicato grave e viola da gamba',
  },
  {
    id: 'igreja_convento',
    label: 'Igreja / Convento',
    shortLabel: 'Convento',
    description: 'Silêncio de nave em pedra e sinos distantes do claustro',
    music: 'tema_convento',
    musicTitle: 'Vésperas do Convento',
    instrumentation: 'Órgão de tubos suave e carrilhão sacro',
  },
  {
    id: 'tensao_perseguicao',
    label: 'Tensão / Perseguição',
    shortLabel: 'Perseguição',
    description: 'Rajadas de vento noturno e pulso grave iminente',
    music: 'tema_perseguicao',
    musicTitle: 'Fuga pelas Vielas',
    instrumentation: 'Ostinato urgente de cordas e cravo tenso',
  },
  {
    id: 'chuva_lisboa',
    label: 'Chuva de Lisboa / Taverna',
    shortLabel: 'Taverna & Chuva',
    description: 'Chuva contínua nas pedras e calor discreto de taberna',
    music: 'tema_taverna',
    musicTitle: 'Cais de Belém',
    instrumentation: 'Viola de arame e alaúde em compasso marítimo',
  },
];

export function getPresetByAtmosphere(
  atmosphere?: AtmosphereType
): HistoricalAtmospherePreset {
  return (
    HISTORICAL_ATMOSPHERE_PRESETS.find((p) => p.id === atmosphere) ||
    HISTORICAL_ATMOSPHERE_PRESETS[0]
  );
}
