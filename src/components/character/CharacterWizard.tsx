'use client';

import React, { useState, useRef } from 'react';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import {
  AbilityId,
  Character,
  CharacterFlawEntry,
  CharacterQualityEntry,
  FlawId,
  QualityId,
  SkillId,
} from '@/types/game';
import {
  ABILITIES_CATALOG,
  ABILITY_VALUES,
  FLAWS_CATALOG,
  QUALITIES_CATALOG,
  SKILLS_CATALOG,
  getAbilityMeta,
  getFlawMeta,
  getQualityMeta,
  getSkillMeta,
} from '@/lib/rules/catalogs';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  UserPlus,
  AlertCircle,
} from 'lucide-react';

interface CharacterWizardProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
  onCharacterCreated: (newChar: Omit<Character, 'id'>) => Promise<void>;
}

const INITIAL_SKILLS: Record<SkillId, 0 | 1 | 2> = {
  escrutinio: 0,
  erudicao: 0,
  oficios: 0,
  saberes_mitos: 0,
  labia: 0,
  etiqueta: 0,
  empatia: 0,
  ruas: 0,
  sombra: 0,
  sertao_mata_mar: 0,
  prontidao: 0,
  confronto: 0,
};

export const CharacterWizard: React.FC<CharacterWizardProps> = ({
  isOpen,
  onClose,
  campaignId,
  onCharacterCreated,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Passo 1: Identidade Histórica
  const [name, setName] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [historicalConcept, setHistoricalConcept] = useState('');
  const [eventBond, setEventBond] = useState('');
  const [secretMotivation, setSecretMotivation] = useState('');

  // Passo 2: 4 Habilidades Base (+2, +1, 0, -1 únicos)
  const [abilities, setAbilities] = useState<Partial<Record<AbilityId, -1 | 0 | 1 | 2>>>({
    perspicacia: 2,
    presenca: 1,
    desenvoltura: 0,
    tempera: -1,
  });

  // Passo 3: Perícias (1 Assinatura +2, 3 Treinadas +1)
  const [signatureSkill, setSignatureSkill] = useState<SkillId | null>('escrutinio');
  const [trainedSkills, setTrainedSkills] = useState<SkillId[]>(['erudicao', 'empatia', 'sombra']);
  const [craftSpecialty, setCraftSpecialty] = useState('');

  // Passo 4: Qualidades & Defeitos
  const [selectedQualities, setSelectedQualities] = useState<CharacterQualityEntry[]>([
    { id: 'olho_clinico', usedThisChapter: false },
    { id: 'rosto_comum', usedThisChapter: false },
  ]);
  const [selectedFlaws, setSelectedFlaws] = useState<CharacterFlawEntry[]>([
    { id: 'curiosidade_obsessiva', detail: '', triggeredThisChapter: false },
  ]);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  if (!isOpen) return null;

  // Validações por passo
  const step1Valid = Boolean(name.trim() && historicalConcept.trim() && eventBond.trim());

  const assignedAbilityValues = Object.values(abilities).filter(
    (v): v is -1 | 0 | 1 | 2 => v !== undefined
  );
  const step2Valid =
    ABILITIES_CATALOG.every((a) => abilities[a.id] !== undefined) &&
    ABILITY_VALUES.every((val) => assignedAbilityValues.includes(val));

  const missingAbilityValues = ABILITY_VALUES.filter((val) => !assignedAbilityValues.includes(val));

  const needsCraftSpecialty =
    signatureSkill === 'oficios' || trainedSkills.includes('oficios');
  const step3Valid =
    Boolean(signatureSkill) &&
    trainedSkills.length === 3 &&
    (!needsCraftSpecialty || Boolean(craftSpecialty.trim()));

  const qualityCount = selectedQualities.length;
  const flawCount = selectedFlaws.length;
  const budgetValid =
    (qualityCount === 2 && flawCount === 1) || (qualityCount === 3 && flawCount === 2);

  const iniciadoEntry = selectedQualities.find((q) => q.id === 'iniciado_tradicao');
  const traditionValid = !iniciadoEntry || Boolean(iniciadoEntry.specialization?.trim());
  const flawsDetailValid = selectedFlaws.every((f) => Boolean(f.detail.trim()));
  const step4Valid = budgetValid && traditionValid && flawsDetailValid;

  const missingFlawNames = selectedFlaws
    .filter((f) => !f.detail.trim())
    .map((f) => getFlawMeta(f.id).name)
    .join(', ');

  const stepValidationMessage: string | null = (() => {
    if (step === 1) {
      if (!name.trim()) return 'Preencha o Nome do Personagem para avançar.';
      if (!historicalConcept.trim()) return 'Preencha o Ofício / Conceito Histórico para avançar.';
      if (!eventBond.trim()) return 'Descreva o Vínculo com o Evento Real para avançar.';
    }
    if (step === 2 && !step2Valid) {
      return 'Distribua todos os valores (+2, +1, 0, -1) entre as 4 habilidades.';
    }
    if (step === 3) {
      if (!signatureSkill) return 'Escolha 1 Perícia de Assinatura (+2).';
      if (trainedSkills.length !== 3) {
        return `Escolha exatamente 3 Perícias Treinadas (+1) — faltam ${3 - trainedSkills.length}.`;
      }
      if (needsCraftSpecialty && !craftSpecialty.trim()) {
        return 'Informe a Especialidade de Ofícios & Técnica no campo destacado.';
      }
    }
    if (step === 4) {
      if (!budgetValid) {
        return `Ajuste o orçamento: escolha 2 Qualidades + 1 Defeito ou 3 Qualidades + 2 Defeitos (atual: ${qualityCount} Qual. / ${flawCount} Def.).`;
      }
      if (!traditionValid) {
        return 'Preencha a especialidade da qualidade "Iniciado na Tradição" no campo destacado.';
      }
      if (!flawsDetailValid) {
        return `Descreva o detalhe obrigatório do(s) Defeito(s): ${missingFlawNames}.`;
      }
    }
    return null;
  })();

  const handleAssignAbility = (abilityId: AbilityId, value: -1 | 0 | 1 | 2) => {
    setAbilities((prev) => {
      const next = { ...prev };
      // Se outro atributo já tem esse valor, troca ou limpa
      const previousOwner = (Object.keys(next) as AbilityId[]).find(
        (k) => k !== abilityId && next[k] === value
      );
      if (previousOwner) {
        next[previousOwner] = prev[abilityId];
      }
      next[abilityId] = value;
      return next;
    });
  };

  const handleSelectSignature = (id: SkillId) => {
    setSignatureSkill(id);
    setTrainedSkills((prev) => prev.filter((s) => s !== id));
  };

  const handleToggleTrained = (id: SkillId) => {
    if (signatureSkill === id) return;
    setTrainedSkills((prev) => {
      if (prev.includes(id)) {
        return prev.filter((s) => s !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleQuality = (id: QualityId) => {
    setSelectedQualities((prev) => {
      const exists = prev.some((q) => q.id === id);
      if (exists) {
        return prev.filter((q) => q.id !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, { id, specialization: '', usedThisChapter: false }];
    });
  };

  const handleToggleFlaw = (id: FlawId) => {
    setSelectedFlaws((prev) => {
      const exists = prev.some((f) => f.id === id);
      if (exists) {
        return prev.filter((f) => f.id !== id);
      }
      if (prev.length >= 2) return prev;
      return [...prev, { id, detail: '', triggeredThisChapter: false }];
    });
  };

  const handleFinish = async () => {
    if (!step1Valid || !step2Valid || !step3Valid || !step4Valid) return;

    setIsSaving(true);
    setSaveError('');
    try {
      const initials = name
        .trim()
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

      const skillsRecord: Record<SkillId, 0 | 1 | 2> = { ...INITIAL_SKILLS };
      if (signatureSkill) skillsRecord[signatureSkill] = 2;
      for (const sk of trainedSkills) {
        skillsRecord[sk] = 1;
      }

      await onCharacterCreated({
        campaignId,
        playerId: `player-${Math.random().toString(36).substring(2, 8)}`,
        playerName: playerName.trim() || 'Jogador',
        name: name.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
        avatarInitials: initials || 'PJ',
        historicalConcept: historicalConcept.trim(),
        eventBond: eventBond.trim(),
        secretMotivation:
          secretMotivation.trim() || 'Motivação mantida em segredo sob reserva.',
        abilities: abilities as Record<AbilityId, -1 | 0 | 1 | 2>,
        skills: skillsRecord,
        craftSpecialty: needsCraftSpecialty ? craftSpecialty.trim() : undefined,
        qualities: selectedQualities,
        flaws: selectedFlaws,
        breathCurrent: 3,
        breathMax: 3,
        conditions: [],
      });

      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar a ficha no banco. Tente novamente.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-obsidian-900 border border-gold-600/50 w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-obsidian-950 p-4 border-b border-obsidian-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-gold-400" />
            <div>
              <h2 className="font-serif font-bold text-base text-parchment-100">
                Criar Personagem — Modelo A
              </h2>
              <p className="text-[11px] text-parchment-300/60">
                Passo {step} de 5 • Ficha Histórica &amp; Investigação
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-parchment-300 hover:text-parchment-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Progresso */}
        <div className="flex h-1 bg-obsidian-800">
          <div
            className="bg-gold-500 transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto overscroll-contain">
          {/* PASSO 1: IDENTIDADE */}
          {step === 1 && (
            <div className="space-y-3 animate-in fade-in">
              <h3 className="font-serif text-sm font-bold text-gold-400">
                1. Identidade Histórica &amp; Segredo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-parchment-200 block mb-1">
                    Nome do Personagem *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Francisco das Chagas"
                    className={`w-full bg-obsidian-850 border rounded-xl px-3 py-2 text-xs sm:text-sm text-parchment-100 focus:border-gold-500 focus:outline-none ${
                      !name.trim() ? 'border-amber-500/70' : 'border-obsidian-700'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs text-parchment-200 block mb-1">
                    Seu Nome (Jogador)
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ex: Lucas"
                    className="w-full bg-obsidian-850 border border-obsidian-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-parchment-100 focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3 space-y-2">
                <label className="text-xs text-parchment-200 block">
                  Retrato / Avatar do Personagem (Opcional)
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {avatarUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt="Avatar"
                      className="w-11 h-11 rounded-full object-cover border border-gold-500/60 shrink-0"
                    />
                  )}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setAvatarError('');
                      setIsUploadingAvatar(true);
                      try {
                        const url = await uploadOrCompressImage(file, 'avatars', campaignId);
                        setAvatarUrl(url);
                      } catch (err) {
                        setAvatarError(
                          err instanceof Error ? err.message : 'Erro ao carregar retrato.'
                        );
                      } finally {
                        setIsUploadingAvatar(false);
                      }
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="px-3 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-300 text-xs font-serif font-semibold rounded-lg transition-colors disabled:opacity-50"
                  >
                    {isUploadingAvatar ? 'Processando...' : 'Subir Foto'}
                  </button>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="Ou cole a URL da imagem..."
                    className="flex-1 min-w-[140px] bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                  />
                </div>
                {avatarError && (
                  <p className="text-[11px] text-crimson-400">{avatarError}</p>
                )}
              </div>

              <div>
                <label className="text-xs text-parchment-200 block mb-1">
                  Ofício / Conceito Histórico *
                </label>
                <input
                  type="text"
                  value={historicalConcept}
                  onChange={(e) => setHistoricalConcept(e.target.value)}
                  placeholder="Ex: Carpinteiro da Ribeira, Copista Real, Boticário..."
                  className={`w-full bg-obsidian-850 border rounded-xl px-3 py-2 text-xs sm:text-sm text-parchment-100 focus:border-gold-500 focus:outline-none ${
                    !historicalConcept.trim() ? 'border-amber-500/70' : 'border-obsidian-700'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs text-parchment-200 block mb-1">
                  Vínculo com o Evento Real *
                </label>
                <textarea
                  rows={2}
                  value={eventBond}
                  onChange={(e) => setEventBond(e.target.value)}
                  placeholder="Por que você está nesta embarcação ou corte durante este episódio?"
                  className={`w-full bg-obsidian-850 border rounded-xl px-3 py-2 text-xs sm:text-sm text-parchment-100 focus:border-gold-500 focus:outline-none resize-none ${
                    !eventBond.trim() ? 'border-amber-500/70' : 'border-obsidian-700'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs text-crimson-400 font-semibold block mb-1">
                  Segredo Privado (só você e o Mestre veem)
                </label>
                <textarea
                  rows={2}
                  value={secretMotivation}
                  onChange={(e) => setSecretMotivation(e.target.value)}
                  placeholder="O que você esconde do restante do grupo?"
                  className="w-full bg-crimson-950/30 border border-crimson-800/60 rounded-xl px-3 py-2 text-xs sm:text-sm text-red-100 focus:border-crimson-500 focus:outline-none resize-none"
                />
              </div>
            </div>
          )}

          {/* PASSO 2: HABILIDADES BASE */}
          {step === 2 && (
            <div className="space-y-3 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-sm font-bold text-gold-400">
                  2. Distribuir 4 Habilidades Base (+2, +1, 0, -1)
                </h3>
                <span className="text-[11px] font-mono text-parchment-300">
                  {missingAbilityValues.length === 0
                    ? 'Distribuição completa'
                    : `Faltam: ${missingAbilityValues.map((v) => (v > 0 ? `+${v}` : v)).join(', ')}`}
                </span>
              </div>
              <p className="text-xs text-parchment-300/70">
                Cada valor deve ser usado exatamente uma vez. Clicar num valor já usado troca com a outra habilidade.
              </p>

              <div className="space-y-2.5">
                {ABILITIES_CATALOG.map((ab) => {
                  const currentVal = abilities[ab.id];
                  return (
                    <div
                      key={ab.id}
                      className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-serif font-bold text-sm text-parchment-100">
                          {ab.name}
                        </span>
                        <p className="text-[11px] text-parchment-300/70">{ab.shortDesc}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ABILITY_VALUES.map((val) => {
                          const isSelected = currentVal === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => handleAssignAbility(ab.id, val)}
                              className={`w-10 h-9 rounded-lg font-mono font-bold text-xs border transition-all ${
                                isSelected
                                  ? val === 2
                                    ? 'bg-gold-500 border-gold-300 text-obsidian-950 shadow-gold-glow'
                                    : val === -1
                                    ? 'bg-crimson-800 border-crimson-500 text-white'
                                    : 'bg-parchment-200 border-gold-500 text-obsidian-950'
                                  : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                              }`}
                            >
                              {val > 0 ? `+${val}` : val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PASSO 3: PERÍCIAS */}
          {step === 3 && (
            <div className="space-y-3 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-sm font-bold text-gold-400">
                  3. Escolher Perícias (1 Assinatura +2 e 3 Treinadas +1)
                </h3>
                <span className="text-[11px] font-mono text-gold-300">
                  Assinatura: {signatureSkill ? getSkillMeta(signatureSkill).name : '0/1'} • Treinadas:{' '}
                  {trainedSkills.length}/3
                </span>
              </div>
              <p className="text-xs text-parchment-300/70">
                Perícias com nível ≥ +1 garantem a pista central da área sem rolagem (Pista Garantida).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SKILLS_CATALOG.map((sk) => {
                  const isSig = signatureSkill === sk.id;
                  const isTrained = trainedSkills.includes(sk.id);
                  return (
                    <div
                      key={sk.id}
                      className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${
                        isSig
                          ? 'bg-gold-500/15 border-gold-500'
                          : isTrained
                          ? 'bg-obsidian-800 border-gold-600/50'
                          : 'bg-obsidian-850 border-obsidian-750'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-serif font-bold text-xs text-parchment-100 block">
                            {sk.name}
                          </span>
                          <span className="text-[10px] text-parchment-300/60">
                            {sk.categoryLabel}
                          </span>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleSelectSignature(sk.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                              isSig
                                ? 'bg-gold-500 border-gold-300 text-obsidian-950'
                                : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-gold-500/50'
                            }`}
                          >
                            +2
                          </button>
                          <button
                            type="button"
                            disabled={isSig}
                            onClick={() => handleToggleTrained(sk.id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                              isTrained
                                ? 'bg-parchment-200 border-gold-500 text-obsidian-950'
                                : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-gold-500/50 disabled:opacity-30'
                            }`}
                          >
                            +1
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-parchment-300/70 leading-snug">
                        {sk.shortDesc}
                      </p>
                    </div>
                  );
                })}
              </div>

              {needsCraftSpecialty && (
                <div className="bg-obsidian-850 border border-gold-600/50 p-3 rounded-xl space-y-1.5">
                  <label className="text-xs font-serif font-bold text-gold-400 block">
                    Especialidade de Ofícios &amp; Técnica *
                  </label>
                  <input
                    type="text"
                    value={craftSpecialty}
                    onChange={(e) => setCraftSpecialty(e.target.value)}
                    placeholder="Ex: Tipografia e Gravura, Boticaria, Cartografia..."
                    className={`w-full bg-obsidian-900 border rounded-lg px-3 py-1.5 text-xs text-parchment-100 focus:border-gold-500 focus:outline-none ${
                      !craftSpecialty.trim()
                        ? 'border-amber-500 ring-1 ring-amber-500/50'
                        : 'border-obsidian-700'
                    }`}
                  />
                </div>
              )}
            </div>
          )}

          {/* PASSO 4: QUALIDADES E DEFEITOS */}
          {step === 4 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-sm font-bold text-gold-400">
                  4. Qualidades e Defeitos
                </h3>
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                    budgetValid
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                      : 'bg-crimson-950/70 border-crimson-700 text-red-200'
                  }`}
                >
                  {qualityCount} Qualidades / {flawCount} Defeitos
                </span>
              </div>

              <div className="bg-obsidian-850 border border-obsidian-750 p-2.5 rounded-xl text-[11px] text-parchment-300/80 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                <span>
                  Regra de orçamento: escolha <strong>2 Qualidades + 1 Defeito</strong> (padrão) OU{' '}
                  <strong>3 Qualidades + 2 Defeitos</strong> (teto máximo).
                </span>
              </div>

              {/* Qualidades */}
              <div className="space-y-2">
                <span className="text-xs font-serif font-bold text-parchment-200 block">
                  Qualidades (máx. 3)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUALITIES_CATALOG.map((q) => {
                    const entry = selectedQualities.find((sq) => sq.id === q.id);
                    const isSelected = Boolean(entry);
                    return (
                      <div
                        key={q.id}
                        className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${
                          isSelected
                            ? 'bg-gold-500/15 border-gold-500'
                            : 'bg-obsidian-850 border-obsidian-750'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleQuality(q.id)}
                          className="w-full text-left flex items-start justify-between gap-2"
                        >
                          <span className="font-serif font-bold text-xs text-parchment-100">
                            {q.name}
                          </span>
                          <span className="text-[10px] font-mono text-gold-400">
                            {isSelected ? 'Selecionada' : '+ Escolher'}
                          </span>
                        </button>
                        <p className="text-[10px] text-parchment-300/70 leading-snug">
                          {q.shortDesc}
                        </p>
                        {isSelected && q.requiresSpecialization && (
                          <div className="space-y-1">
                            {!entry?.specialization?.trim() && (
                              <span className="text-[10px] text-amber-300 font-semibold block">
                                Campo obrigatório *
                              </span>
                            )}
                            <input
                              type="text"
                              value={entry?.specialization || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSelectedQualities((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, specialization: val } : item
                                  )
                                );
                              }}
                              placeholder={q.specializationPlaceholder}
                              className={`w-full bg-obsidian-900 border rounded px-2 py-1 text-[11px] text-parchment-100 focus:outline-none ${
                                !entry?.specialization?.trim()
                                  ? 'border-amber-500 ring-1 ring-amber-500/60'
                                  : 'border-gold-600/50'
                              }`}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Defeitos */}
              <div className="space-y-2">
                <span className="text-xs font-serif font-bold text-crimson-400 block">
                  Defeitos (1 ou 2)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FLAWS_CATALOG.map((f) => {
                    const entry = selectedFlaws.find((sf) => sf.id === f.id);
                    const isSelected = Boolean(entry);
                    return (
                      <div
                        key={f.id}
                        className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${
                          isSelected
                            ? 'bg-crimson-950/40 border-crimson-500'
                            : 'bg-obsidian-850 border-obsidian-750'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleFlaw(f.id)}
                          className="w-full text-left flex items-start justify-between gap-2"
                        >
                          <span className="font-serif font-bold text-xs text-red-200">
                            {f.name}
                          </span>
                          <span className="text-[10px] font-mono text-crimson-300">
                            {isSelected ? 'Selecionado' : '+ Escolher'}
                          </span>
                        </button>
                        <p className="text-[10px] text-parchment-300/70 leading-snug">
                          {f.shortDesc}
                        </p>
                        {isSelected && (
                          <div className="space-y-1">
                            {!entry?.detail?.trim() && (
                              <span className="text-[10px] text-amber-300 font-semibold block">
                                Descreva este defeito (obrigatório) *
                              </span>
                            )}
                            <input
                              type="text"
                              value={entry?.detail || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSelectedFlaws((prev) =>
                                  prev.map((item) =>
                                    item.id === f.id ? { ...item, detail: val } : item
                                  )
                                );
                              }}
                              placeholder={f.detailPlaceholder}
                              className={`w-full bg-obsidian-900 border rounded px-2 py-1 text-[11px] text-parchment-100 focus:outline-none ${
                                !entry?.detail?.trim()
                                  ? 'border-amber-500 ring-1 ring-amber-500/60'
                                  : 'border-crimson-700/60'
                              }`}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PASSO 5: REVISÃO FINAL */}
          {step === 5 && (
            <div className="space-y-3 animate-in fade-in">
              <h3 className="font-serif text-sm font-bold text-gold-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>5. Revisão Final do Dossiê</span>
              </h3>

              <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-4 space-y-3 text-xs">
                <div>
                  <span className="font-serif font-bold text-base text-parchment-100 block">
                    {name}
                  </span>
                  <span className="text-gold-400 font-serif">{historicalConcept}</span>
                  <p className="text-parchment-300/80 mt-1">{eventBond}</p>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-obsidian-750 text-center">
                  {ABILITIES_CATALOG.map((ab) => {
                    const val = abilities[ab.id] ?? 0;
                    return (
                      <div key={ab.id} className="bg-obsidian-900 rounded-lg p-2">
                        <span className="text-[10px] text-parchment-300/70 block">
                          {getAbilityMeta(ab.id).name}
                        </span>
                        <span className="font-mono font-bold text-sm text-gold-300">
                          {val > 0 ? `+${val}` : val}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-obsidian-750 space-y-1">
                  <span className="text-parchment-300/70 block">Perícias:</span>
                  <p className="text-parchment-100">
                    <strong>Assinatura (+2):</strong>{' '}
                    {signatureSkill ? getSkillMeta(signatureSkill).name : '—'}
                    {' • '}
                    <strong>Treinadas (+1):</strong>{' '}
                    {trainedSkills.map((s) => getSkillMeta(s).name).join(', ')}
                    {craftSpecialty ? ` (${craftSpecialty})` : ''}
                  </p>
                </div>

                <div className="pt-2 border-t border-obsidian-750 space-y-1">
                  <p className="text-parchment-200">
                    <strong>Qualidades:</strong>{' '}
                    {selectedQualities
                      .map((q) =>
                        q.specialization
                          ? `${getQualityMeta(q.id).name} (${q.specialization})`
                          : getQualityMeta(q.id).name
                      )
                      .join(', ')}
                  </p>
                  <p className="text-red-200">
                    <strong>Defeitos:</strong>{' '}
                    {selectedFlaws
                      .map((f) => `${getFlawMeta(f.id).name}: ${f.detail}`)
                      .join(' • ')}
                  </p>
                  <p className="text-gold-400 font-mono">Fôlego Inicial: 3 / 3</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé Navegação + Aviso Explícito de Validação */}
        <div className="bg-obsidian-950 p-4 border-t border-obsidian-700 space-y-2.5">
          {stepValidationMessage && (
            <div className="bg-amber-950/60 border border-amber-500/60 rounded-xl px-3 py-2 flex items-start gap-2 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{stepValidationMessage}</span>
            </div>
          )}
          {saveError && (
            <div className="bg-crimson-950/70 border border-crimson-600/70 rounded-xl px-3 py-2 flex items-start gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-crimson-400 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)}
              className="px-4 py-2 bg-obsidian-800 hover:bg-obsidian-750 text-parchment-200 text-xs rounded-xl flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar</span>
            </button>
          ) : (
            <div />
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)}
              disabled={
                (step === 1 && !step1Valid) ||
                (step === 2 && !step2Valid) ||
                (step === 3 && !step3Valid) ||
                (step === 4 && !step4Valid)
              }
              className="px-5 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-gold-glow disabled:opacity-40"
            >
              <span>Próximo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={isSaving}
              className="px-5 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-gold-glow disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'Criando...' : 'Finalizar Ficha'}</span>
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
