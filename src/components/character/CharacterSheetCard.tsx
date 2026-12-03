'use client';

import React, { useState } from 'react';
import { PortraitSelector } from './PortraitSelector';
import {
  Character,
  CharacterCondition,
  FlawId,
  QualityId,
  RoleType,
  SkillId,
} from '@/types/game';
import {
  ABILITIES_CATALOG,
  CONDITION_PRESETS,
  SKILLS_CATALOG,
  getFlawMeta,
  getQualityMeta,
  getSignatureSkill,
} from '@/lib/rules/catalogs';
import {
  Eye,
  EyeOff,
  Sparkles,
  BookOpen,
  Lock,
  Plus,
  X,
  Flame,
  ShieldAlert,
  CheckSquare,
  Square,
  Compass,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface CharacterSheetCardProps {
  character: Character;
  userRole: RoleType;
  currentUserId: string;
  onUpdateCharacter?: (characterId: string, updates: Partial<Character>) => Promise<void>;
  onTriggerFlaw?: (character: Character, flawName: string, flawDetail: string) => Promise<void>;
}

export const CharacterSheetCard: React.FC<CharacterSheetCardProps> = ({
  character,
  userRole,
  currentUserId,
  onUpdateCharacter,
  onTriggerFlaw,
}) => {
  const [showSecret, setShowSecret] = useState(false);
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [showAddCondition, setShowAddCondition] = useState(false);
  const [showPortraitModal, setShowPortraitModal] = useState(false);
  const [customCondition, setCustomCondition] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const canSeeSecret = userRole === 'gm' || character.playerId === currentUserId;
  const canEdit = Boolean(onUpdateCharacter) && (userRole === 'gm' || character.playerId === currentUserId);

  const signatureSkill = getSignatureSkill(character);
  const breathMax = character.breathMax ?? 3;
  const breathCurrent = character.breathCurrent ?? breathMax;
  const conditions = character.conditions || [];

  const handleSetBreath = async (nextVal: number) => {
    if (!canEdit || !onUpdateCharacter || busyAction) return;
    const clamped = Math.max(0, Math.min(breathMax, nextVal));
    setBusyAction(true);
    try {
      await onUpdateCharacter(character.id, { breathCurrent: clamped });
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddCondition = async (label: string) => {
    if (!canEdit || !onUpdateCharacter || busyAction) return;
    const trimmed = label.trim();
    if (!trimmed || conditions.length >= 3) return;
    const newCond: CharacterCondition = {
      id: `cond-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: trimmed,
      createdAt: new Date().toISOString(),
    };
    setBusyAction(true);
    try {
      await onUpdateCharacter(character.id, { conditions: [...conditions, newCond] });
      setCustomCondition('');
      setShowAddCondition(false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveCondition = async (condId: string) => {
    if (!canEdit || !onUpdateCharacter || busyAction) return;
    setBusyAction(true);
    try {
      await onUpdateCharacter(character.id, {
        conditions: conditions.filter((c) => c.id !== condId),
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleQualityUsed = async (qualityId: QualityId) => {
    if (!canEdit || !onUpdateCharacter || busyAction) return;
    const nextQualities = (character.qualities || []).map((q) =>
      q.id === qualityId ? { ...q, usedThisChapter: !q.usedThisChapter } : q
    );
    setBusyAction(true);
    try {
      await onUpdateCharacter(character.id, { qualities: nextQualities });
    } finally {
      setBusyAction(false);
    }
  };

  const handleTriggerFlaw = async (flawId: FlawId) => {
    if (!canEdit || !onUpdateCharacter || busyAction) return;
    const targetFlaw = (character.flaws || []).find((f) => f.id === flawId);
    if (!targetFlaw || targetFlaw.triggeredThisChapter) return;

    const meta = getFlawMeta(flawId);
    const nextFlaws = (character.flaws || []).map((f) =>
      f.id === flawId ? { ...f, triggeredThisChapter: true } : f
    );
    const nextBreath = Math.min(breathMax, breathCurrent + 1);

    setBusyAction(true);
    try {
      await onUpdateCharacter(character.id, {
        flaws: nextFlaws,
        breathCurrent: nextBreath,
      });
      if (onTriggerFlaw) {
        await onTriggerFlaw(character, meta.name, targetFlaw.detail);
      }
    } finally {
      setBusyAction(false);
    }
  };

  // Ordenar perícias: +2 primeiro, depois +1, depois 0
  const sortedSkills = [...SKILLS_CATALOG].sort((a, b) => {
    const valA = character.skills?.[a.id] ?? 0;
    const valB = character.skills?.[b.id] ?? 0;
    return valB - valA;
  });

  const visibleSkills = showAllSkills
    ? sortedSkills
    : sortedSkills.filter((s) => (character.skills?.[s.id] ?? 0) > 0);

  return (
    <div className="bg-obsidian-850 border border-obsidian-600 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5">
      {/* Cabeçalho do Personagem */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-obsidian-750 pb-4">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {character.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={character.avatarUrl}
                alt={character.name}
                className="w-12 h-14 sm:w-14 sm:h-16 rounded-full object-cover border-2 border-gold-500/80 shadow-gold-glow bg-obsidian-900"
              />
            ) : (
              <div className="w-12 h-14 sm:w-14 sm:h-16 rounded-full bg-gradient-to-br from-gold-600 to-obsidian-900 border-2 border-gold-500/70 flex items-center justify-center font-serif font-extrabold text-base sm:text-lg text-parchment-100 shadow-gold-glow">
                {character.avatarInitials || character.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            {canEdit && onUpdateCharacter && (
              <button
                type="button"
                onClick={() => setShowPortraitModal((prev) => !prev)}
                title="Escolher retrato histórico ou subir foto"
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-obsidian-900 border border-gold-500 text-gold-400 text-[10px] flex items-center justify-center hover:bg-gold-500 hover:text-obsidian-950 transition-colors"
              >
                +
              </button>
            )}
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg sm:text-xl text-parchment-100">
              {character.name}
            </h3>
            <p className="text-xs sm:text-sm text-gold-400 font-serif">
              {character.historicalConcept}
            </p>
            <p className="text-[11px] text-parchment-300/60 font-sans mt-0.5">
              Interpretado por: <span className="text-parchment-200">{character.playerName}</span>
            </p>
          </div>
        </div>

        {signatureSkill && (
          <div className="bg-gold-500/15 border border-gold-500/50 px-3 py-1.5 rounded-xl text-right">
            <span className="text-[10px] text-parchment-300 uppercase tracking-wider block font-sans">
              Assinatura
            </span>
            <span className="text-xs sm:text-sm font-serif font-bold text-gold-300">
              {signatureSkill.name}{' '}
              <span className="text-gold-400 font-mono">(+{signatureSkill.level})</span>
            </span>
          </div>
        )}
      </div>

      {showPortraitModal && canEdit && onUpdateCharacter && (
        <div className="bg-obsidian-900 border border-gold-500/50 rounded-xl p-3.5 space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between text-xs">
            <span className="font-serif font-bold text-gold-300">
              Alterar Retrato Histórico
            </span>
            <button
              type="button"
              onClick={() => setShowPortraitModal(false)}
              className="text-parchment-300/70 hover:text-parchment-100 underline"
            >
              Fechar
            </button>
          </div>
          <PortraitSelector
            value={character.avatarUrl || ''}
            campaignId={character.campaignId}
            onChange={async (url) => {
              await onUpdateCharacter(character.id, { avatarUrl: url || undefined });
              if (url) setShowPortraitModal(false);
            }}
          />
        </div>
      )}

      {/* Barra de Estado: Fôlego & Condições */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-obsidian-900/70 border border-obsidian-750 p-3.5 rounded-xl">
        {/* Fôlego */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-400">
              <Flame className="w-4 h-4" />
              <span>Fôlego</span>
            </div>
            <span className="text-xs font-mono text-parchment-200 font-bold">
              {breathCurrent}/{breathMax}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {Array.from({ length: breathMax }).map((_, idx) => {
              const filled = idx < breathCurrent;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canEdit || busyAction}
                  onClick={() => {
                    const nextVal = filled && idx === breathCurrent - 1 ? idx : idx + 1;
                    handleSetBreath(nextVal);
                  }}
                  title={
                    canEdit
                      ? filled
                        ? 'Clique para gastar ou ajustar Fôlego'
                        : 'Clique para recuperar Fôlego'
                      : 'Fôlego atual'
                  }
                  className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                    filled
                      ? 'bg-gold-500 border-gold-300 text-obsidian-950 shadow-gold-glow'
                      : 'bg-obsidian-850 border-obsidian-600 text-parchment-300/30 hover:border-gold-600/60'
                  } disabled:cursor-default`}
                >
                  <Flame className="w-4 h-4" />
                </button>
              );
            })}
            <span className="text-[11px] text-parchment-300/60 leading-tight ml-1">
              +1 antes, rerrolar dado ou prática ritual
            </span>
          </div>
        </div>

        {/* Condições (até 3 slots) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-crimson-400">
              <ShieldAlert className="w-4 h-4" />
              <span>Condições ({conditions.length}/3)</span>
            </div>
            {canEdit && conditions.length < 3 && (
              <button
                type="button"
                onClick={() => setShowAddCondition((prev) => !prev)}
                className="text-[11px] text-gold-400 hover:text-gold-300 flex items-center gap-1 font-serif"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Condição</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 min-h-[28px] items-center">
            {conditions.length === 0 ? (
              <span className="text-[11px] text-parchment-300/50 italic">
                Nenhuma condição ativa (-1 cada se aplicável).
              </span>
            ) : (
              conditions.map((cond) => (
                <span
                  key={cond.id}
                  className="inline-flex items-center gap-1 bg-crimson-900/70 border border-crimson-500/70 text-red-100 text-xs px-2.5 py-1 rounded-full font-serif"
                >
                  <span>{cond.label}</span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCondition(cond.id)}
                      className="text-red-200 hover:text-white ml-0.5"
                      title="Remover condição"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>

          {showAddCondition && canEdit && conditions.length < 3 && (
            <div className="bg-obsidian-850 border border-obsidian-700 rounded-lg p-2 space-y-2">
              <div className="flex flex-wrap gap-1">
                {CONDITION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleAddCondition(preset)}
                    className="text-[11px] px-2 py-0.5 rounded bg-crimson-950/70 hover:bg-crimson-900 border border-crimson-700/60 text-red-200 transition-colors"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customCondition}
                  onChange={(e) => setCustomCondition(e.target.value)}
                  placeholder="Outra condição..."
                  className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded px-2 py-1 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                />
                <button
                  type="button"
                  disabled={!customCondition.trim() || busyAction}
                  onClick={() => handleAddCondition(customCondition)}
                  className="px-2.5 py-1 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded disabled:opacity-40"
                >
                  OK
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Grade das 4 Habilidades Base */}
      <div className="space-y-2">
        <h4 className="text-xs font-serif font-bold text-parchment-200 uppercase tracking-wider">
          Habilidades Base
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {ABILITIES_CATALOG.map((ab) => {
            const val = character.abilities?.[ab.id] ?? 0;
            const isPositiveMax = val === 2;
            const isNegative = val < 0;
            return (
              <div
                key={ab.id}
                title={ab.shortDesc}
                className={`p-3 rounded-xl border text-center transition-all ${
                  isPositiveMax
                    ? 'bg-gold-500/15 border-gold-500/70 shadow-gold-glow'
                    : isNegative
                    ? 'bg-crimson-950/30 border-crimson-800/60'
                    : 'bg-obsidian-900/70 border-obsidian-750'
                }`}
              >
                <span className="text-[11px] font-serif text-parchment-300 block">
                  {ab.name}
                </span>
                <span
                  className={`font-mono font-extrabold text-xl ${
                    isPositiveMax
                      ? 'text-gold-300'
                      : isNegative
                      ? 'text-crimson-400'
                      : 'text-parchment-100'
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lista Compacta de Perícias */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-parchment-200 uppercase tracking-wider">
            <Compass className="w-4 h-4 text-gold-500" />
            <span>Perícias</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAllSkills((prev) => !prev)}
            className="text-[11px] text-gold-400 hover:text-gold-300 flex items-center gap-1 font-serif"
          >
            <span>{showAllSkills ? 'Mostrar só treinadas' : 'Ver todas as 12'}</span>
            {showAllSkills ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {visibleSkills.map((sk) => {
            const level = character.skills?.[sk.id] ?? 0;
            const hasGuaranteedClue = level >= 1;
            return (
              <div
                key={sk.id}
                className={`flex items-center justify-between p-2.5 rounded-xl border ${
                  level === 2
                    ? 'bg-gold-500/10 border-gold-500/60'
                    : level === 1
                    ? 'bg-obsidian-900/90 border-obsidian-600'
                    : 'bg-obsidian-900/40 border-obsidian-800 opacity-75'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-serif font-bold text-parchment-100">
                      {sk.name}
                    </span>
                    {hasGuaranteedClue && (
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-700/70 text-emerald-300 font-sans uppercase tracking-wide"
                        title="Regra GUMSHOE: concede automaticamente a pista central ligada a esta área sem exigir rolagem."
                      >
                        Pista Garantida
                      </span>
                    )}
                  </div>
                  {sk.id === 'oficios' && character.craftSpecialty && (
                    <span className="text-[10px] text-gold-400/90 italic block truncate">
                      Especialidade: {character.craftSpecialty}
                    </span>
                  )}
                </div>

                <span
                  className={`font-mono font-bold text-sm shrink-0 px-2 py-0.5 rounded ${
                    level === 2
                      ? 'bg-gold-500 text-obsidian-950'
                      : level === 1
                      ? 'bg-obsidian-750 text-gold-300'
                      : 'text-parchment-300/50'
                  }`}
                >
                  {level > 0 ? `+${level}` : '0'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Qualidades e Defeitos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Qualidades */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-400 uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>Qualidades ({character.qualities?.length || 0})</span>
          </div>
          <div className="space-y-2">
            {(character.qualities || []).map((q) => {
              const meta = getQualityMeta(q.id);
              return (
                <div
                  key={q.id}
                  className="bg-obsidian-900/70 border border-obsidian-750 p-3 rounded-xl space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-serif font-bold text-xs text-parchment-100">
                      {meta.name}
                    </span>
                    {meta.oncePerChapter && (
                      <button
                        type="button"
                        disabled={!canEdit || busyAction}
                        onClick={() => handleToggleQualityUsed(q.id)}
                        className={`text-[10px] px-2 py-0.5 rounded border flex items-center gap-1 shrink-0 transition-colors ${
                          q.usedThisChapter
                            ? 'bg-obsidian-800 border-obsidian-600 text-parchment-300/60 line-through'
                            : 'bg-gold-500/15 border-gold-500/50 text-gold-300'
                        }`}
                      >
                        {q.usedThisChapter ? (
                          <CheckSquare className="w-3 h-3" />
                        ) : (
                          <Square className="w-3 h-3" />
                        )}
                        <span>1x/Cap.</span>
                      </button>
                    )}
                  </div>
                  {q.specialization && (
                    <p className="text-[11px] text-gold-400 font-serif italic">
                      Tradição: {q.specialization}
                    </p>
                  )}
                  <p className="text-[11px] text-parchment-300/70 leading-relaxed">
                    {meta.shortDesc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Defeitos (Motor de Fôlego) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-crimson-400 uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4" />
            <span>Defeitos ({character.flaws?.length || 0})</span>
          </div>
          <div className="space-y-2">
            {(character.flaws || []).map((f) => {
              const meta = getFlawMeta(f.id);
              return (
                <div
                  key={f.id}
                  className="bg-crimson-950/25 border border-crimson-800/50 p-3 rounded-xl space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-serif font-bold text-xs text-red-200">
                      {meta.name}
                    </span>
                    {f.triggeredThisChapter && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-obsidian-800 border border-obsidian-600 text-parchment-300/60">
                        Acionado neste cap.
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-parchment-200/80 leading-relaxed italic">
                    &ldquo;{f.detail || meta.shortDesc}&rdquo;
                  </p>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={Boolean(f.triggeredThisChapter) || busyAction}
                      onClick={() => handleTriggerFlaw(f.id)}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-crimson-800/70 hover:bg-crimson-700 disabled:bg-obsidian-800 disabled:text-parchment-300/40 text-parchment-100 text-[11px] font-serif font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Flame className="w-3.5 h-3.5 text-gold-400" />
                      <span>
                        {f.triggeredThisChapter
                          ? 'Fôlego já recuperado neste capítulo'
                          : 'Acionar em Cena (+1 Fôlego)'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Vínculo com o Fato Histórico */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-parchment-200">
          <BookOpen className="w-4 h-4 text-gold-500" />
          <span>Vínculo com o Evento Real</span>
        </div>
        <div className="bg-obsidian-900/70 border border-obsidian-750 p-3 rounded-xl text-xs sm:text-sm text-parchment-200 leading-relaxed font-sans">
          {character.eventBond}
        </div>
      </div>

      {/* Bloco de Segredo / Motivação Oculta com Proteção Anti-Olhares */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-serif font-bold">
          <div className="flex items-center gap-1.5 text-crimson-400">
            <Lock className="w-4 h-4" />
            <span>Segredo de Coxia / Motivação Oculta</span>
          </div>
          {canSeeSecret && (
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="text-[11px] text-gold-400 hover:text-gold-300 flex items-center gap-1 transition-colors"
            >
              {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showSecret ? 'Ocultar Segredo' : 'Revelar Segredo'}</span>
            </button>
          )}
        </div>

        <div className="bg-crimson-950/40 border border-crimson-800/60 p-3.5 rounded-xl text-xs sm:text-sm">
          {!canSeeSecret ? (
            <div className="text-parchment-300/40 italic flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              <span>
                Este segredo pertence a outro jogador e só é conhecido por ele e pelo Mestre.
              </span>
            </div>
          ) : showSecret ? (
            <p className="text-red-100 font-serif leading-relaxed animate-in fade-in duration-200">
              &ldquo;{character.secretMotivation}&rdquo;
            </p>
          ) : (
            <div className="flex items-center justify-between text-xs text-parchment-300/60 italic py-1">
              <span>Conteúdo oculto para evitar olhares ao redor.</span>
              <button
                type="button"
                onClick={() => setShowSecret(true)}
                className="text-xs text-gold-400 font-serif font-bold underline ml-2"
              >
                Clique para ler
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
