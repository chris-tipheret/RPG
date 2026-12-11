'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Campaign,
  CampaignMemberInfo,
  CampaignSettings,
  CustomInventoryPreset,
  CustomRuleItem,
  HistoricalEraPresetId,
  InventoryCategory,
  RoleType,
} from '@/types/game';
import { HISTORICAL_ERA_PRESETS } from '@/lib/rules/erasCatalog';
import { uploadCampaignCover } from '@/lib/media/imageUpload';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Crown,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';

export interface CampaignSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign;
  currentUserId: string;
  onSaveCampaign: (updates: Partial<Campaign>) => Promise<void>;
  onLoadMembers?: () => Promise<CampaignMemberInfo[]>;
  onUpdateMemberRole?: (userId: string, role: RoleType) => Promise<void>;
  onUpdateMemberStatus?: (userId: string, status: 'approved' | 'rejected') => Promise<void>;
  onTransferLeadGm?: (userId: string) => Promise<void>;
}

type SettingsTab = 'geral' | 'custom' | 'members';

const INVENTORY_CATEGORY_OPTIONS: Array<{ value: InventoryCategory; label: string }> = [
  { value: 'documento', label: 'Documento' },
  { value: 'arma', label: 'Arma' },
  { value: 'utensilio', label: 'Utensílio' },
  { value: 'pertence', label: 'Pertence' },
];

function createCustomRuleId(prefix: 'q' | 'f'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `custom_${prefix}_${Date.now()}_${rand}`;
}

export const CampaignSettingsModal: React.FC<CampaignSettingsModalProps> = ({
  isOpen,
  onClose,
  campaign,
  currentUserId,
  onSaveCampaign,
  onLoadMembers,
  onUpdateMemberRole,
  onUpdateMemberStatus,
  onTransferLeadGm,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('geral');

  // Aba 1: Geral & Regras
  const [title, setTitle] = useState(campaign.title);
  const [eraPresetId, setEraPresetId] = useState<HistoricalEraPresetId>(
    campaign.eraPresetId || 'corte_rio_1808'
  );
  const [historicalPeriod, setHistoricalPeriod] = useState(campaign.historicalPeriod);
  const [coverImageUrl, setCoverImageUrl] = useState(campaign.coverImageUrl || '');
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  const [breathLabel, setBreathLabel] = useState(campaign.settings?.breathLabel || 'Fôlego');
  const [minActionChars, setMinActionChars] = useState<number>(
    campaign.settings?.minActionChars ?? 0
  );
  const [defaultClockHours, setDefaultClockHours] = useState<24 | 48>(
    campaign.settings?.defaultClockHours === 48 ? 48 : 24
  );
  const [allowPlayerBlindRolls, setAllowPlayerBlindRolls] = useState<boolean>(
    Boolean(campaign.settings?.allowPlayerBlindRolls)
  );

  // Aba 2: Qualidades, Defeitos & Itens Customizados
  const [customQualities, setCustomQualities] = useState<CustomRuleItem[]>(
    campaign.settings?.customQualities || []
  );
  const [customFlaws, setCustomFlaws] = useState<CustomRuleItem[]>(
    campaign.settings?.customFlaws || []
  );
  const [customInventoryPresets, setCustomInventoryPresets] = useState<CustomInventoryPreset[]>(
    campaign.settings?.customInventoryPresets || []
  );

  // Rascunhos de adição rápida (Aba 2)
  const [newQualityName, setNewQualityName] = useState('');
  const [newQualityDesc, setNewQualityDesc] = useState('');
  const [newQualityOnce, setNewQualityOnce] = useState(true);
  const [newQualitySpec, setNewQualitySpec] = useState(false);

  const [newFlawName, setNewFlawName] = useState('');
  const [newFlawDesc, setNewFlawDesc] = useState('');

  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<InventoryCategory>('utensilio');
  const [newItemNote, setNewItemNote] = useState('');

  // Aba 3: Narradores & Co-Mestres
  const [members, setMembers] = useState<CampaignMemberInfo[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [confirmTransferUserId, setConfirmTransferUserId] = useState<string | null>(null);

  // Salvamento geral
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Sincroniza estado ao abrir o modal ou trocar de campanha
  useEffect(() => {
    if (!isOpen) return;
    setTitle(campaign.title);
    setEraPresetId(campaign.eraPresetId || 'corte_rio_1808');
    setHistoricalPeriod(campaign.historicalPeriod);
    setCoverImageUrl(campaign.coverImageUrl || '');
    setBreathLabel(campaign.settings?.breathLabel || 'Fôlego');
    setMinActionChars(campaign.settings?.minActionChars ?? 0);
    setDefaultClockHours(campaign.settings?.defaultClockHours === 48 ? 48 : 24);
    setAllowPlayerBlindRolls(Boolean(campaign.settings?.allowPlayerBlindRolls));
    setCustomQualities(campaign.settings?.customQualities || []);
    setCustomFlaws(campaign.settings?.customFlaws || []);
    setCustomInventoryPresets(campaign.settings?.customInventoryPresets || []);
    setConfirmTransferUserId(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
  }, [isOpen, campaign]);

  const fetchMembers = useCallback(async () => {
    if (!onLoadMembers) return;
    setIsLoadingMembers(true);
    setMembersError(null);
    try {
      const list = await onLoadMembers();
      setMembers(list);
    } catch (err) {
      setMembersError(
        err instanceof Error ? err.message : 'Não foi possível carregar os membros da crônica.'
      );
    } finally {
      setIsLoadingMembers(false);
    }
  }, [onLoadMembers]);

  useEffect(() => {
    if (isOpen && activeTab === 'members') {
      void fetchMembers();
    }
  }, [isOpen, activeTab, fetchMembers]);

  if (!isOpen) return null;

  const handleSelectEra = (nextPresetId: HistoricalEraPresetId) => {
    setEraPresetId(nextPresetId);
    if (nextPresetId !== 'epoca_livre') {
      const preset = HISTORICAL_ERA_PRESETS.find((e) => e.id === nextPresetId);
      if (preset) {
        setHistoricalPeriod(preset.periodTag);
      }
    }
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingCover(true);
    setFeedbackError(null);
    try {
      const uploadedUrl = await uploadCampaignCover(file, campaign.id);
      setCoverImageUrl(uploadedUrl);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Falha ao processar a imagem de capa.'
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleAddQuality = () => {
    const name = newQualityName.trim();
    const shortDesc = newQualityDesc.trim();
    if (!name || !shortDesc) return;

    const item: CustomRuleItem = {
      id: createCustomRuleId('q'),
      name,
      shortDesc,
      oncePerChapter: newQualityOnce,
      requiresSpecialization: newQualitySpec,
    };
    setCustomQualities((prev) => [...prev, item]);
    setNewQualityName('');
    setNewQualityDesc('');
    setNewQualityOnce(true);
    setNewQualitySpec(false);
  };

  const handleAddFlaw = () => {
    const name = newFlawName.trim();
    const shortDesc = newFlawDesc.trim();
    if (!name || !shortDesc) return;

    const item: CustomRuleItem = {
      id: createCustomRuleId('f'),
      name,
      shortDesc,
    };
    setCustomFlaws((prev) => [...prev, item]);
    setNewFlawName('');
    setNewFlawDesc('');
  };

  const handleAddInventoryPreset = () => {
    const name = newItemName.trim();
    if (!name) return;

    const item: CustomInventoryPreset = {
      name,
      category: newItemCategory,
      note: newItemNote.trim() || 'Item da crônica',
    };
    setCustomInventoryPresets((prev) => [...prev, item]);
    setNewItemName('');
    setNewItemNote('');
  };

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    const trimmedPeriod = historicalPeriod.trim();
    if (!trimmedTitle) {
      setFeedbackError('O título da crônica não pode ficar vazio.');
      setActiveTab('geral');
      return;
    }

    setIsSaving(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);

    const nextSettings: CampaignSettings = {
      ...(campaign.settings || {}),
      breathLabel: breathLabel.trim() || 'Fôlego',
      minActionChars: Math.max(0, Math.floor(Number(minActionChars) || 0)),
      defaultClockHours,
      allowPlayerBlindRolls,
      customQualities,
      customFlaws,
      customInventoryPresets,
    };

    try {
      await onSaveCampaign({
        title: trimmedTitle,
        eraPresetId,
        historicalPeriod: trimmedPeriod || campaign.historicalPeriod,
        coverImageUrl: coverImageUrl.trim() || undefined,
        settings: nextSettings,
      });
      setFeedbackSuccess('Configurações da crônica salvas.');
      setTimeout(() => {
        onClose();
      }, 350);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Erro ao salvar as configurações da crônica.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleMemberRole = async (member: CampaignMemberInfo) => {
    if (!onUpdateMemberRole || member.isLeadGm) return;
    const nextRole: RoleType = member.role === 'gm' ? 'player' : 'gm';
    setBusyMemberId(member.userId);
    setMembersError(null);
    try {
      await onUpdateMemberRole(member.userId, nextRole);
      setMembers((prev) =>
        prev.map((m) => (m.userId === member.userId ? { ...m, role: nextRole } : m))
      );
    } catch (err) {
      setMembersError(
        err instanceof Error ? err.message : 'Não foi possível atualizar o papel do membro.'
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleConfirmTransferLeadGm = async (targetUserId: string) => {
    if (!onTransferLeadGm) return;
    setBusyMemberId(targetUserId);
    setMembersError(null);
    try {
      await onTransferLeadGm(targetUserId);
      setConfirmTransferUserId(null);
      await fetchMembers();
    } catch (err) {
      setMembersError(
        err instanceof Error ? err.message : 'Não foi possível transferir a liderança.'
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  const currentMember = members.find((m) => m.userId === currentUserId);
  const canTransferLead =
    Boolean(onTransferLeadGm) &&
    (currentMember ? currentMember.isLeadGm : !campaign.gmUserId || campaign.gmUserId === currentUserId);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-obsidian-900 border border-gold-500/45 rounded-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Cabeçalho fixo */}
        <div className="px-4 sm:px-6 py-3.5 bg-obsidian-950 border-b border-obsidian-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gold-500/15 border border-gold-500/40 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-gold-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-sm sm:text-base text-parchment-50 truncate">
                Configurações da Crônica
              </h2>
              <p className="text-[11px] text-parchment-300/75 truncate">
                {campaign.title} • Código {campaign.inviteCode}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações da campanha"
            className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-50 hover:bg-obsidian-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navegação de 3 Abas (Mobile-First 360px) */}
        <div className="px-3 sm:px-6 pt-2.5 pb-2 bg-obsidian-950/60 border-b border-obsidian-800 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('geral')}
              className={`px-2 py-2 rounded-xl text-[11px] sm:text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'geral'
                  ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                  : 'bg-obsidian-850 text-parchment-200 hover:bg-obsidian-800 border border-obsidian-700'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Geral & Regras</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={`px-2 py-2 rounded-xl text-[11px] sm:text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'custom'
                  ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                  : 'bg-obsidian-850 text-parchment-200 hover:bg-obsidian-800 border border-obsidian-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Qualidades & Itens</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`px-2 py-2 rounded-xl text-[11px] sm:text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'members'
                  ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                  : 'bg-obsidian-850 text-parchment-200 hover:bg-obsidian-800 border border-obsidian-700'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Co-Mestres</span>
            </button>
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {feedbackError && (
            <div className="bg-crimson-950/80 border border-crimson-600/70 text-red-200 rounded-xl p-3 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{feedbackError}</span>
            </div>
          )}
          {feedbackSuccess && (
            <div className="bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 rounded-xl p-3 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{feedbackSuccess}</span>
            </div>
          )}

          {/* ABA 1: GERAL & REGRAS */}
          {activeTab === 'geral' && (
            <div className="space-y-5">
              {/* Identidade & Época */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-serif font-bold text-parchment-200 block">
                    Título da Crônica
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: 1808: Os Bastidores da Travessia"
                    className="w-full bg-obsidian-950 border border-obsidian-700 rounded-xl px-3 py-2 text-sm text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-serif font-bold text-parchment-200 block">
                      Época Histórica (Preset)
                    </label>
                    <select
                      value={eraPresetId}
                      onChange={(e) =>
                        handleSelectEra(e.target.value as HistoricalEraPresetId)
                      }
                      className="w-full bg-obsidian-950 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                    >
                      {HISTORICAL_ERA_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-serif font-bold text-parchment-200 block">
                      Período / Subtítulo Histórico
                    </label>
                    <input
                      type="text"
                      value={historicalPeriod}
                      onChange={(e) => setHistoricalPeriod(e.target.value)}
                      placeholder="Ex: Novembro de 1807 — Lisboa & Atlântico"
                      className="w-full bg-obsidian-950 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                    />
                  </div>
                </div>
              </div>

              {/* Imagem de Capa */}
              <div className="space-y-2 pt-2 border-t border-obsidian-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-serif font-bold text-gold-300">
                    Imagem de Capa da Campanha
                  </span>
                  {coverImageUrl && (
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl('')}
                      className="text-[11px] text-red-300 hover:text-red-200 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remover capa</span>
                    </button>
                  )}
                </div>

                {coverImageUrl ? (
                  <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-gold-600/40 bg-obsidian-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverImageUrl}
                      alt="Prévia da capa da crônica"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-obsidian-600 bg-obsidian-950/60 p-4 text-center text-xs text-parchment-300/75">
                    Nenhuma imagem de capa definida. O banner usará o gradiente temático da época.
                  </div>
                )}

                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/40 text-xs font-serif text-gold-300 cursor-pointer transition-colors">
                  {isUploadingCover ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Comprimindo e enviando capa...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{coverImageUrl ? 'Trocar Imagem de Capa' : 'Enviar Imagem de Capa'}</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingCover}
                    onChange={handleCoverFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Regras da Mesa */}
              <div className="space-y-3 pt-2 border-t border-obsidian-800">
                <span className="text-xs font-serif font-bold text-gold-300 block">
                  Regras & Cadência da Mesa
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-serif text-parchment-200 block">
                      Nome do Recurso de Ficha
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={breathLabel}
                      onChange={(e) => setBreathLabel(e.target.value)}
                      placeholder="Ex: Fôlego, Sorte, Ímpeto"
                      className="w-full bg-obsidian-950 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-serif text-parchment-200 block">
                      Mínimo de caracteres por turno (0 = livre)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      value={minActionChars}
                      onChange={(e) =>
                        setMinActionChars(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full bg-obsidian-950 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-serif text-parchment-200 block">
                    Relógio Padrão de Capítulo
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([24, 48] as const).map((hours) => (
                      <button
                        key={hours}
                        type="button"
                        onClick={() => setDefaultClockHours(hours)}
                        className={`py-2 px-3 rounded-xl border text-xs font-serif font-bold transition-all ${
                          defaultClockHours === hours
                            ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                            : 'bg-obsidian-950 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                        }`}
                      >
                        {hours} horas por capítulo
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-3 bg-obsidian-950/75 border border-obsidian-700 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPlayerBlindRolls}
                    onChange={(e) => setAllowPlayerBlindRolls(e.target.checked)}
                    className="mt-0.5 rounded border-gold-500 text-gold-500 focus:ring-gold-500"
                  />
                  <div className="space-y-0.5 text-xs">
                    <span className="font-serif font-bold text-parchment-100 block">
                      Permitir Rolagens Cegas por Jogadores
                    </span>
                    <span className="text-[11px] text-parchment-300/75 block leading-snug">
                      Quando ativado, jogadores também podem marcar testes como &ldquo;Rolagem Cega&rdquo; para que apenas os Mestres vejam o resultado até a revelação.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* ABA 2: QUALIDADES, DEFEITOS & ITENS */}
          {activeTab === 'custom' && (
            <div className="space-y-6">
              <p className="text-xs text-parchment-300/80 leading-relaxed">
                Adicione opções exclusivas da época desta crônica para aparecerem na criação/edição de fichas e inventários.
              </p>

              {/* Qualidades Customizadas */}
              <div className="space-y-2.5 bg-obsidian-950/70 border border-obsidian-800 rounded-xl p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-serif font-bold text-gold-300 uppercase tracking-wider">
                    Qualidades Customizadas ({customQualities.length})
                  </h3>
                </div>

                {customQualities.length > 0 && (
                  <div className="space-y-1.5">
                    {customQualities.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-start justify-between gap-2 bg-obsidian-900 border border-obsidian-750 rounded-lg px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-serif font-bold text-parchment-100">
                              {q.name}
                            </span>
                            {q.oncePerChapter && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                1x/capítulo
                              </span>
                            )}
                            {q.requiresSpecialization && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-obsidian-800 text-parchment-300 border border-obsidian-600">
                                Especialização
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-parchment-300/80 mt-0.5">
                            {q.shortDesc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomQualities((prev) => prev.filter((item) => item.id !== q.id))
                          }
                          className="text-parchment-300/60 hover:text-red-400 p-1 shrink-0"
                          title="Remover qualidade"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <input
                    type="text"
                    value={newQualityName}
                    onChange={(e) => setNewQualityName(e.target.value)}
                    placeholder="Nome da qualidade (ex: Guia dos Sertões)"
                    className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                  <input
                    type="text"
                    value={newQualityDesc}
                    onChange={(e) => setNewQualityDesc(e.target.value)}
                    placeholder="Descrição curta do efeito ou bônus (+1)"
                    className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-parchment-300">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newQualityOnce}
                          onChange={(e) => setNewQualityOnce(e.target.checked)}
                        />
                        <span>1x por capítulo</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newQualitySpec}
                          onChange={(e) => setNewQualitySpec(e.target.checked)}
                        />
                        <span>Exige especialização</span>
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={!newQualityName.trim() || !newQualityDesc.trim()}
                      onClick={handleAddQuality}
                      className="px-3 py-1.5 rounded-lg text-xs font-serif font-bold bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500/50 text-gold-200 disabled:opacity-40 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Qualidade</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Defeitos Customizados */}
              <div className="space-y-2.5 bg-obsidian-950/70 border border-obsidian-800 rounded-xl p-3.5">
                <h3 className="text-xs font-serif font-bold text-red-300 uppercase tracking-wider">
                  Defeitos Customizados ({customFlaws.length})
                </h3>

                {customFlaws.length > 0 && (
                  <div className="space-y-1.5">
                    {customFlaws.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-start justify-between gap-2 bg-obsidian-900 border border-obsidian-750 rounded-lg px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-serif font-bold text-parchment-100 block">
                            {f.name}
                          </span>
                          <p className="text-[11px] text-parchment-300/80 mt-0.5">
                            {f.shortDesc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomFlaws((prev) => prev.filter((item) => item.id !== f.id))
                          }
                          className="text-parchment-300/60 hover:text-red-400 p-1 shrink-0"
                          title="Remover defeito"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <input
                    type="text"
                    value={newFlawName}
                    onChange={(e) => setNewFlawName(e.target.value)}
                    placeholder="Nome do defeito (ex: Caçado pela Volante)"
                    className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-crimson-500"
                  />
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newFlawDesc}
                      onChange={(e) => setNewFlawDesc(e.target.value)}
                      placeholder="Descrição curta do risco/gancho narrativo"
                      className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-crimson-500"
                    />
                    <button
                      type="button"
                      disabled={!newFlawName.trim() || !newFlawDesc.trim()}
                      onClick={handleAddFlaw}
                      className="px-3 py-1.5 rounded-lg text-xs font-serif font-bold bg-crimson-900/40 hover:bg-crimson-800/50 border border-crimson-500/50 text-red-200 disabled:opacity-40 flex items-center justify-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Defeito</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Itens Customizados de Inventário */}
              <div className="space-y-2.5 bg-obsidian-950/70 border border-obsidian-800 rounded-xl p-3.5">
                <h3 className="text-xs font-serif font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  <span>Presets de Inventário ({customInventoryPresets.length})</span>
                </h3>

                {customInventoryPresets.length > 0 && (
                  <div className="space-y-1.5">
                    {customInventoryPresets.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="flex items-start justify-between gap-2 bg-obsidian-900 border border-obsidian-750 rounded-lg px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-serif font-bold text-parchment-100">
                              {item.name}
                            </span>
                            <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-obsidian-800 text-amber-300 border border-amber-500/30">
                              {item.category}
                            </span>
                          </div>
                          {item.note && (
                            <p className="text-[11px] text-parchment-300/80 mt-0.5">
                              {item.note}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomInventoryPresets((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-parchment-300/60 hover:text-red-400 p-1 shrink-0"
                          title="Remover item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="Nome do item (ex: Bússola de Latão)"
                    className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-amber-500"
                  />
                  <select
                    value={newItemCategory}
                    onChange={(e) =>
                      setNewItemCategory(e.target.value as InventoryCategory)
                    }
                    className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-amber-500"
                  >
                    {INVENTORY_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newItemNote}
                    onChange={(e) => setNewItemNote(e.target.value)}
                    placeholder="Nota / uso na época (opcional)"
                    className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={!newItemName.trim()}
                    onClick={handleAddInventoryPreset}
                    className="px-3 py-1.5 rounded-lg text-xs font-serif font-bold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 disabled:opacity-40 flex items-center justify-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Item</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: NARRADORES & CO-MESTRES */}
          {activeTab === 'members' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-serif font-bold text-gold-300 uppercase tracking-wider">
                    Integrantes da Crônica
                  </h3>
                  <p className="text-[11px] text-parchment-300/75 mt-0.5">
                    Promova jogadores a Co-Mestre ou transfira a liderança da mesa.
                  </p>
                </div>
                {onLoadMembers && (
                  <button
                    type="button"
                    disabled={isLoadingMembers}
                    onClick={() => void fetchMembers()}
                    className="px-2.5 py-1.5 rounded-lg text-xs bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 text-parchment-200 flex items-center gap-1.5 shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isLoadingMembers ? 'animate-spin' : ''}`}
                    />
                    <span className="hidden sm:inline">Atualizar</span>
                  </button>
                )}
              </div>

              {membersError && (
                <div className="bg-crimson-950/80 border border-crimson-600/70 text-red-200 rounded-xl p-3 text-xs">
                  {membersError}
                </div>
              )}

              {members.some((m) => m.status === 'pending') && (
                <div className="bg-amber-950/30 border border-amber-600/50 rounded-xl p-3.5 space-y-2.5">
                  <h4 className="text-xs font-serif font-bold text-amber-300 uppercase tracking-wider">
                    Solicitações de Entrada ({members.filter((m) => m.status === 'pending').length})
                  </h4>
                  <div className="space-y-2">
                    {members
                      .filter((m) => m.status === 'pending')
                      .map((req) => (
                        <div
                          key={req.userId}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-obsidian-900/90 border border-obsidian-750 rounded-lg p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-serif font-bold text-parchment-100 truncate">
                              {req.displayName}
                            </p>
                            {req.requestNote && (
                              <p className="text-[11px] text-parchment-300/80 italic mt-0.5">
                                &ldquo;{req.requestNote}&rdquo;
                              </p>
                            )}
                          </div>
                          {onUpdateMemberStatus && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateMemberStatus(req.userId, 'approved');
                                  await fetchMembers();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-serif font-bold"
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateMemberStatus(req.userId, 'rejected');
                                  await fetchMembers();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-crimson-800 hover:bg-crimson-700 text-white text-[11px] font-serif font-bold"
                              >
                                Recusar
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {!onLoadMembers ? (
                <div className="bg-obsidian-950 border border-obsidian-800 rounded-xl p-5 text-center text-xs text-parchment-300/75">
                  Gerenciamento de membros indisponível neste modo.
                </div>
              ) : isLoadingMembers && members.length === 0 ? (
                <div className="bg-obsidian-950 border border-obsidian-800 rounded-xl p-6 text-center text-xs text-parchment-300 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
                  <span>Carregando integrantes da crônica...</span>
                </div>
              ) : members.length === 0 ? (
                <div className="bg-obsidian-950 border border-obsidian-800 rounded-xl p-6 text-center text-xs text-parchment-300/75">
                  Nenhum integrante listado ainda. Compartilhe o código{' '}
                  <span className="font-mono text-gold-300">{campaign.inviteCode}</span> para convidar participantes.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {members.map((member) => {
                    const isSelf = member.userId === currentUserId;
                    const isBusy = busyMemberId === member.userId;
                    const isConfirmingTransfer = confirmTransferUserId === member.userId;

                    return (
                      <div
                        key={member.userId}
                        className="bg-obsidian-950/85 border border-obsidian-750 rounded-xl p-3 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                                member.isLeadGm
                                  ? 'bg-gold-500/20 border-gold-400 text-gold-300'
                                  : member.role === 'gm'
                                  ? 'bg-amber-500/15 border-amber-400/60 text-amber-300'
                                  : 'bg-obsidian-850 border-obsidian-600 text-parchment-300'
                              }`}
                            >
                              {member.isLeadGm ? (
                                <Crown className="w-4 h-4" />
                              ) : member.role === 'gm' ? (
                                <Shield className="w-4 h-4" />
                              ) : (
                                <User className="w-4 h-4" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-serif font-bold text-xs sm:text-sm text-parchment-100 truncate">
                                  {member.displayName}
                                </span>
                                {isSelf && (
                                  <span className="text-[10px] text-parchment-300/70">
                                    (Você)
                                  </span>
                                )}
                              </div>

                              <span
                                className={`inline-block mt-0.5 text-[10px] font-serif font-bold px-2 py-0.5 rounded border ${
                                  member.isLeadGm
                                    ? 'bg-gold-500/15 text-gold-300 border-gold-500/45'
                                    : member.role === 'gm'
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                                    : 'bg-obsidian-900 text-parchment-300 border-obsidian-700'
                                }`}
                              >
                                {member.isLeadGm
                                  ? 'Mestre Principal'
                                  : member.role === 'gm'
                                  ? 'Co-Mestre'
                                  : 'Jogador'}
                              </span>
                            </div>
                          </div>

                          {/* Ações de papel */}
                          {!member.isLeadGm && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {onUpdateMemberRole && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleMemberRole(member)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-serif font-bold border transition-colors disabled:opacity-40 ${
                                    member.role === 'gm'
                                      ? 'bg-obsidian-850 hover:bg-obsidian-800 border-obsidian-600 text-parchment-200'
                                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/45 text-amber-200'
                                  }`}
                                >
                                  {isBusy
                                    ? 'Atualizando...'
                                    : member.role === 'gm'
                                    ? 'Rebaixar a Jogador'
                                    : 'Promover a Co-Mestre'}
                                </button>
                              )}

                              {canTransferLead && !isSelf && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setConfirmTransferUserId(
                                      isConfirmingTransfer ? null : member.userId
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-serif bg-crimson-950/60 hover:bg-crimson-900/70 border border-crimson-600/50 text-red-200 flex items-center gap-1 disabled:opacity-40"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                  <span>Transferir Mestre Principal</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Confirmação inline de transferência de Mestre Principal */}
                        {isConfirmingTransfer && (
                          <div className="bg-crimson-950/60 border border-crimson-600/70 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-red-200 leading-snug">
                              Confirmar transferência de <strong>Mestre Principal</strong> para{' '}
                              <strong>{member.displayName}</strong>?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmTransferUserId(null)}
                                className="px-2.5 py-1 rounded bg-obsidian-800 text-parchment-200 text-[11px]"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmTransferLeadGm(member.userId)}
                                className="px-2.5 py-1 rounded bg-crimson-700 hover:bg-crimson-600 text-parchment-50 font-serif font-bold text-[11px]"
                              >
                                Confirmar Transferência
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé fixo com ações */}
        <div className="px-4 sm:px-6 py-3 bg-obsidian-950 border-t border-obsidian-800 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-serif bg-obsidian-850 hover:bg-obsidian-800 text-parchment-200 border border-obsidian-700"
          >
            Fechar
          </button>

          {activeTab !== 'members' && (
            <button
              type="button"
              disabled={isSaving || isUploadingCover}
              onClick={() => void handleSave()}
              className="px-5 py-2 rounded-xl text-xs font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 shadow-gold-glow disabled:opacity-40 flex items-center gap-1.5"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Salvando...' : 'Salvar Configurações'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
