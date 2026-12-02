import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Info,
  KeyRound,
  Loader2,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { AllowedTtlDays, OrganizerParticipantLink } from '@shared/types';
import {
  DEFAULT_TTL_DAYS,
  MAX_EVENT_TITLE_LENGTH,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  normalizeParticipantNames,
  parseNamesTextarea,
  validateDrawInput,
} from '@shared/validation';
import { APP_NAME, TTL_OPTIONS } from '../config/features';
import {
  ApiClientError,
  apiCreateDraw,
  apiDeleteDraw,
  apiRecoverDraw,
  generateIdempotencyKey,
} from '../utils/api';
import { copyTextWithFallback } from '../utils/clipboard';
import {
  clearOrganizerSession,
  loadManualSentOrders,
  loadOrganizerSession,
  saveManualSentOrders,
  saveOrganizerSession,
  type SavedOrganizerSession,
} from '../utils/storage';
import {
  buildOrganizerRecoveryUrl,
  buildOrganizerRecoveryWhatsAppHref,
  buildParticipantUrl,
  buildParticipantWhatsAppHref,
  getCleanBaseUrl,
} from '../utils/whatsapp';
import { BrandMark } from './BrandMark';
import { ConfirmModal } from './ConfirmModal';

interface ActiveDrawState {
  drawId: string;
  organizerToken: string;
  eventTitle: string | null;
  expiresAt: number;
  removedDuplicatesCount: number;
  participants: OrganizerParticipantLink[];
}

interface AdminPanelProps {
  recoveryTokenFromHash: string | null;
  initialNotice?: string | null;
  onClearInitialNotice?: () => void;
  onOpenPrivacy: () => void;
  onNavigateHome: () => void;
}

function formatExpirationDate(epochSeconds: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(epochSeconds * 1000));
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  recoveryTokenFromHash,
  initialNotice,
  onClearInitialNotice,
  onOpenPrivacy,
  onNavigateHome,
}) => {
  const [inputNames, setInputNames] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [ttlDays, setTtlDays] = useState<AllowedTtlDays>(DEFAULT_TTL_DAYS);

  const [activeDraw, setActiveDraw] = useState<ActiveDrawState | null>(null);
  const [savedSession, setSavedSession] = useState<SavedOrganizerSession | null>(() =>
    loadOrganizerSession()
  );
  const [sentOrders, setSentOrders] = useState<Set<number>>(new Set());

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState<number | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'new' | 'delete' | null>(null);

  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const baseUrl = useMemo(() => getCleanBaseUrl(), []);

  const livePreview = useMemo(() => {
    const raw = parseNamesTextarea(inputNames);
    return normalizeParticipantNames(raw);
  }, [inputNames]);

  const handleInputChange = (nextNames: string) => {
    setInputNames(nextNames);
    idempotencyKeyRef.current = null;
    if (error) setError(null);
  };

  const handleTitleChange = (nextTitle: string) => {
    setEventTitle(nextTitle);
    idempotencyKeyRef.current = null;
  };

  const handleTtlChange = (nextTtl: AllowedTtlDays) => {
    setTtlDays(nextTtl);
    idempotencyKeyRef.current = null;
  };

  const performRecovery = useCallback(async (token: string) => {
    setIsRecovering(true);
    setError(null);
    setStatusMessage(null);
    try {
      const recovered = await apiRecoverDraw(token);
      const nextState: ActiveDrawState = {
        drawId: recovered.drawId,
        organizerToken: token,
        eventTitle: recovered.eventTitle,
        expiresAt: recovered.expiresAt,
        removedDuplicatesCount: 0,
        participants: recovered.participants,
      };
      setActiveDraw(nextState);
      setSentOrders(loadManualSentOrders(recovered.drawId));
      const session: SavedOrganizerSession = {
        drawId: recovered.drawId,
        organizerToken: token,
        eventTitle: recovered.eventTitle,
        expiresAt: recovered.expiresAt,
      };
      saveOrganizerSession(session);
      setSavedSession(session);
      setStatusMessage('Sorteio recuperado com sucesso.');
    } catch (err) {
      clearOrganizerSession();
      setSavedSession(null);
      setActiveDraw(null);
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Não foi possível recuperar este sorteio.');
      }
    } finally {
      setIsRecovering(false);
    }
  }, []);

  useEffect(() => {
    if (!recoveryTokenFromHash) return;
    void performRecovery(recoveryTokenFromHash);
  }, [recoveryTokenFromHash, performRecovery]);

  const handleCreateDraw = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitLockRef.current) return;

    onClearInitialNotice?.();
    setStatusMessage(null);

    const rawLines = parseNamesTextarea(inputNames);
    const validated = validateDrawInput(rawLines, eventTitle, ttlDays);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setError(null);
    submitLockRef.current = true;
    setIsSubmitting(true);

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateIdempotencyKey();
    }

    try {
      const created = await apiCreateDraw(
        {
          names: rawLines,
          eventTitle: validated.eventTitle ?? undefined,
          ttlDays: validated.ttlDays,
        },
        idempotencyKeyRef.current
      );

      idempotencyKeyRef.current = null;
      const nextState: ActiveDrawState = {
        drawId: created.drawId,
        organizerToken: created.organizerToken,
        eventTitle: created.eventTitle,
        expiresAt: created.expiresAt,
        removedDuplicatesCount: created.removedDuplicatesCount,
        participants: created.participants,
      };
      setActiveDraw(nextState);
      setSentOrders(loadManualSentOrders(created.drawId));

      const session: SavedOrganizerSession = {
        drawId: created.drawId,
        organizerToken: created.organizerToken,
        eventTitle: created.eventTitle,
        expiresAt: created.expiresAt,
      };
      saveOrganizerSession(session);
      setSavedSession(session);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.status >= 400 && err.status < 500 && err.status !== 429) {
          idempotencyKeyRef.current = null;
        }
      } else {
        setError('Não foi possível criar o sorteio. Tente novamente.');
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  /**
   * Exclusively manual sent toggle.
   * Opening WhatsApp or copying a link MUST NOT invoke this function.
   */
  const toggleManualSent = (displayOrder: number) => {
    if (!activeDraw) return;
    setSentOrders((prev) => {
      const next = new Set(prev);
      if (next.has(displayOrder)) {
        next.delete(displayOrder);
      } else {
        next.add(displayOrder);
      }
      saveManualSentOrders(activeDraw.drawId, next);
      return next;
    });
  };

  const handleCopyParticipantLink = async (participant: OrganizerParticipantLink) => {
    const url = buildParticipantUrl(baseUrl, participant.token);
    const copied = await copyTextWithFallback(url);
    if (copied) {
      setCopiedOrder(participant.displayOrder);
      setStatusMessage(`Link de ${participant.name} copiado para a área de transferência.`);
      window.setTimeout(() => {
        setCopiedOrder((curr) => (curr === participant.displayOrder ? null : curr));
      }, 2200);
    } else {
      setError('Não foi possível copiar automaticamente. Tente usar o botão do WhatsApp.');
    }
  };

  const handleCopyRecoveryLink = async () => {
    if (!activeDraw) return;
    const url = buildOrganizerRecoveryUrl(baseUrl, activeDraw.organizerToken);
    const copied = await copyTextWithFallback(url);
    if (copied) {
      setRecoveryCopied(true);
      setStatusMessage('Link privado de recuperação copiado.');
      window.setTimeout(() => setRecoveryCopied(false), 2200);
    } else {
      setError('Não foi possível copiar o link de recuperação automaticamente.');
    }
  };

  const handleConfirmNewDraw = () => {
    if (activeDraw) {
      clearOrganizerSession(activeDraw.drawId);
    }
    setActiveDraw(null);
    setSavedSession(null);
    setSentOrders(new Set());
    setInputNames('');
    setEventTitle('');
    setTtlDays(DEFAULT_TTL_DAYS);
    setError(null);
    setStatusMessage(null);
    setConfirmAction(null);
    idempotencyKeyRef.current = null;
    onNavigateHome();
  };

  const handleConfirmDeleteDraw = async () => {
    if (!activeDraw) return;
    setIsDeleting(true);
    setError(null);
    try {
      await apiDeleteDraw(activeDraw.organizerToken);
      clearOrganizerSession(activeDraw.drawId);
      setActiveDraw(null);
      setSavedSession(null);
      setSentOrders(new Set());
      setInputNames('');
      setEventTitle('');
      setConfirmAction(null);
      onNavigateHome();
      setStatusMessage('Sorteio excluído permanentemente. Todos os links foram desativados.');
    } catch (err) {
      setConfirmAction(null);
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Não foi possível excluir o sorteio agora. Tente novamente.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDismissSavedSession = () => {
    if (savedSession) {
      clearOrganizerSession(savedSession.drawId);
    }
    setSavedSession(null);
  };

  const sentCount = activeDraw
    ? activeDraw.participants.filter((p) => sentOrders.has(p.displayOrder)).length
    : 0;

  if (isRecovering) {
    return (
      <div className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border p-8 sm:p-10 text-center space-y-4 animate-fade-in">
        <Loader2 className="w-9 h-9 text-pine animate-spin mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-graphite">
          Recuperando seu sorteio...
        </h1>
        <p className="text-sm text-graphite-muted">Validando o link privado de recuperação.</p>
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-3xl shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border overflow-hidden animate-fade-in">
      {/* Filete superior natalino refinado */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-wine via-gold to-pine"
      />

      <div className="p-5 sm:p-8">
        {/* Identidade principal com símbolo próprio */}
        <header
          className={`flex flex-col items-center text-center ${activeDraw ? 'mb-5' : 'mb-6'}`}
        >
          <div className="flex items-center gap-3 mb-2">
            <BrandMark className={activeDraw ? 'w-9 h-9 shrink-0' : 'w-11 h-11 shrink-0'} />
            <h1
              className={`font-display font-bold text-wine tracking-tight ${
                activeDraw ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-[2.15rem] leading-tight'
              }`}
            >
              {APP_NAME}
            </h1>
          </div>

          {!activeDraw && (
            <>
              <div aria-hidden="true" className="w-12 h-0.5 rounded-full bg-gold/80 my-1.5" />
              <p className="text-sm sm:text-[15px] text-graphite-muted max-w-md leading-relaxed">
                Sorteio à distância sem cadastro, com envio fácil pelo WhatsApp e revelação
                interativa do presente.
              </p>
            </>
          )}
        </header>

        {/* Região acessível de anúncios */}
        <div className="sr-only" role="status" aria-live="polite">
          {statusMessage ?? ''}
        </div>

        {initialNotice && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 bg-gold-soft border border-gold/50 text-graphite rounded-xl p-3 text-sm"
          >
            <Info className="w-4 h-4 text-gold-deep mt-0.5 shrink-0" aria-hidden="true" />
            <span>{initialNotice}</span>
          </div>
        )}

        {statusMessage && !activeDraw && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 bg-pine-soft border border-pine/20 text-pine-dark rounded-xl p-3 text-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-pine mt-0.5 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {!activeDraw ? (
          <div className="space-y-4">
            {/* Atalho compacto para retomar sorteio salvo neste navegador */}
            {savedSession && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-pine-soft/75 border border-pine/20 rounded-2xl px-3.5 py-3 text-sm">
                <div className="flex items-center gap-2.5 text-graphite min-w-0">
                  <BookmarkCheck className="w-4 h-4 text-pine shrink-0" aria-hidden="true" />
                  <p className="truncate text-xs sm:text-sm">
                    <span className="font-semibold">Sorteio salvo</span>
                    {savedSession.eventTitle ? `: ${savedSession.eventTitle}` : ''}{' '}
                    <span className="text-graphite-muted">
                      (até {formatExpirationDate(savedSession.expiresAt)})
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void performRecovery(savedSession.organizerToken)}
                    className="px-3 py-1.5 min-h-[38px] rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
                  >
                    Retomar sorteio
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissSavedSession}
                    className="px-2.5 py-1.5 min-h-[38px] rounded-xl text-graphite-muted hover:text-graphite hover:bg-white/70 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
                  >
                    Ocultar
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateDraw} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="participants-input"
                    className="inline-flex items-center gap-2 text-graphite font-bold text-base"
                  >
                    <Users className="w-4 h-4 text-pine" aria-hidden="true" />
                    Participantes
                  </label>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-ivory border border-ivory-border text-graphite-muted">
                    {livePreview.names.length}/{MAX_PARTICIPANTS}
                  </span>
                </div>

                <textarea
                  id="participants-input"
                  aria-describedby="participants-hint"
                  value={inputNames}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder={'Maria\nJoão\nTia Ana\nPedrinho'}
                  rows={6}
                  disabled={isSubmitting}
                  className="w-full p-4 bg-ivory/70 border border-ivory-border rounded-2xl focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all resize-y text-graphite text-base leading-relaxed placeholder:text-graphite-muted/55"
                />

                <p id="participants-hint" className="text-xs text-graphite-muted leading-relaxed">
                  Um nome por linha (mínimo {MIN_PARTICIPANTS}, máximo {MAX_PARTICIPANTS}).{' '}
                  <span className="font-medium text-graphite">
                    Prefira primeiros nomes ou apelidos
                  </span>{' '}
                  — não informe CPF, telefone, e-mail ou documentos.
                </p>
              </div>

              {/* Opções compactas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="event-title-input"
                    className="block text-xs font-semibold text-graphite-muted"
                  >
                    Nome do evento (opcional)
                  </label>
                  <input
                    id="event-title-input"
                    type="text"
                    maxLength={MAX_EVENT_TITLE_LENGTH}
                    value={eventTitle}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Ex.: Natal da Família"
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-ivory/60 border border-ivory-border rounded-xl text-sm text-graphite focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all placeholder:text-graphite-muted/55"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="ttl-days-select"
                    className="block text-xs font-semibold text-graphite-muted"
                  >
                    Validade dos links
                  </label>
                  <select
                    id="ttl-days-select"
                    value={ttlDays}
                    onChange={(e) => handleTtlChange(Number(e.target.value) as AllowedTtlDays)}
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 min-h-[44px] bg-ivory/60 border border-ivory-border rounded-xl text-sm text-graphite focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all"
                  >
                    {TTL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 bg-wine-soft border border-wine/25 border-l-4 border-l-wine p-3.5 rounded-xl text-sm text-wine-deep font-medium"
                >
                  <AlertCircle className="w-4 h-4 text-wine mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* CTA principal destacado */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[54px] bg-pine hover:bg-pine-dark text-ivory text-base sm:text-lg font-bold py-3.5 px-6 rounded-2xl shadow-[0_8px_22px_rgba(23,84,59,0.26)] border border-pine-dark/20 transition-all disabled:opacity-65 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    Gerando sorteio...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 text-gold-light" aria-hidden="true" />
                    Realizar Sorteio
                  </>
                )}
              </button>

              <p className="text-center text-xs text-graphite-muted flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
                <span>
                  Dados temporários sem uso para publicidade.{' '}
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="font-semibold text-graphite underline underline-offset-2 hover:text-pine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
                  >
                    Política de Privacidade
                  </button>
                </span>
              </p>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Faixa compacta de resumo do sorteio */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ivory-border py-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-pine truncate">
                  {activeDraw.eventTitle ? activeDraw.eventTitle : 'Lista de Sorteio Pronta'}
                </h2>
                <p className="text-xs text-graphite-muted flex items-center gap-1.5 mt-0.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Válido até {formatExpirationDate(activeDraw.expiresAt)}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ivory border border-ivory-border text-graphite text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-pine" aria-hidden="true" />
                {sentCount} de {activeDraw.participants.length} enviados
              </div>
            </div>

            {/* Aviso visível de duplicatas removidas */}
            {activeDraw.removedDuplicatesCount > 0 && (
              <div
                role="status"
                className="flex items-center gap-2 bg-gold-soft border border-gold/50 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-graphite"
              >
                <Info className="w-4 h-4 text-gold-deep shrink-0" aria-hidden="true" />
                <span>
                  {activeDraw.removedDuplicatesCount === 1
                    ? '1 nome duplicado foi removido automaticamente.'
                    : `${activeDraw.removedDuplicatesCount} nomes duplicados foram removidos automaticamente.`}
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-wine-soft border border-wine/25 border-l-4 border-l-wine p-3 rounded-xl text-sm text-wine-deep font-medium"
              >
                <AlertCircle className="w-4 h-4 text-wine mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Instrução compacta em 1 bloco enxuto */}
            <p className="text-xs sm:text-sm text-graphite bg-pine-soft/65 border border-pine/20 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Envie cada link sem abri-lo — a ordem abaixo segue a lista digitada e não revela o
              sorteio. Marque <strong>Enviado</strong> manualmente após confirmar.
            </p>

            {/* Cartão de recuperação compacto (não empurra os participantes para fora da dobra) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-gold-soft/75 border border-gold/50 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-graphite min-w-0">
                <KeyRound className="w-4 h-4 text-gold-deep shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-graphite">
                    Link privado de recuperação
                  </span>
                  <span className="block text-[11px] text-graphite-muted truncate">
                    Guarde só com você para recuperar ou excluir depois.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyRecoveryLink()}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep ${
                    recoveryCopied
                      ? 'bg-pine text-ivory'
                      : 'bg-white border border-gold/60 text-graphite hover:bg-ivory'
                  }`}
                >
                  {recoveryCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copiar
                    </>
                  )}
                </button>

                <a
                  href={buildOrganizerRecoveryWhatsAppHref(
                    buildOrganizerRecoveryUrl(baseUrl, activeDraw.organizerToken),
                    activeDraw.eventTitle
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-white border border-gold/60 text-graphite hover:bg-ivory font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-pine" aria-hidden="true" />
                  Salvar
                </a>
              </div>
            </div>

            {/* Lista de participantes (sem rolagem interna dupla) */}
            <ul className="space-y-2.5" aria-label="Links individuais dos participantes">
              {activeDraw.participants.map((participant) => {
                const isSent = sentOrders.has(participant.displayOrder);
                const isCopied = copiedOrder === participant.displayOrder;
                const participantUrl = buildParticipantUrl(baseUrl, participant.token);
                const whatsappHref = buildParticipantWhatsAppHref(
                  participant.name,
                  participantUrl,
                  activeDraw.eventTitle
                );

                return (
                  <li
                    key={participant.displayOrder}
                    className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                      isSent
                        ? 'bg-pine-soft/55 border-pine/25'
                        : 'bg-ivory/40 border-ivory-border'
                    }`}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            aria-hidden="true"
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-sm shrink-0 border ${
                              isSent
                                ? 'bg-pine text-ivory border-pine'
                                : 'bg-wine-soft text-wine border-wine/20'
                            }`}
                          >
                            {participant.name.charAt(0).toLocaleUpperCase('pt-BR')}
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[11px] uppercase tracking-wider text-graphite-muted font-semibold">
                              Link para
                            </span>
                            <p className="text-base font-bold text-graphite truncate">
                              {participant.name}
                            </p>
                          </div>
                        </div>

                        {/* Controle EXCLUSIVAMENTE manual de envio */}
                        <button
                          type="button"
                          aria-pressed={isSent}
                          onClick={() => toggleManualSent(participant.displayOrder)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/25 ${
                            isSent
                              ? 'bg-pine text-ivory border-pine hover:bg-pine-dark'
                              : 'bg-white text-graphite border-ivory-border hover:border-pine/40'
                          }`}
                        >
                          {isSent ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-gold-light" aria-hidden="true" />
                              Enviado
                            </>
                          ) : (
                            <>
                              <Circle className="w-3.5 h-3.5 text-graphite-muted" aria-hidden="true" />
                              Marcar enviado
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                          WhatsApp
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleCopyParticipantLink(participant)}
                          className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-xl font-semibold text-sm border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40 ${
                            isCopied
                              ? 'bg-gold-soft text-graphite border-gold'
                              : 'bg-white hover:bg-ivory text-graphite border-ivory-border'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-4 h-4 text-pine" aria-hidden="true" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 text-graphite-muted" aria-hidden="true" />
                              Copiar Link
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Ações de encerramento / exclusão */}
            <div className="pt-3 border-t border-ivory-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction('new')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-ivory-border bg-white text-graphite hover:bg-ivory font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40"
              >
                <RotateCcw className="w-4 h-4 text-graphite-muted" aria-hidden="true" />
                Fazer novo sorteio
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('delete')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-wine/30 bg-wine-soft/70 text-wine hover:bg-wine-soft font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-wine/30"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Excluir sorteio agora
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmAction === 'new'}
        title="Iniciar um novo sorteio?"
        description="Esta ação limpa a tela atual e remove o atalho salvo neste navegador. Os links já enviados continuam funcionando até a data de expiração — guarde seu link de recuperação se ainda precisar desta lista."
        confirmLabel="Sim, iniciar novo"
        variant="neutral"
        onConfirm={handleConfirmNewDraw}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === 'delete'}
        title="Excluir este sorteio permanentemente?"
        description="Todos os links individuais e o link de recuperação deixarão de funcionar imediatamente e os registros ativos serão removidos do banco de dados."
        confirmLabel="Sim, excluir sorteio"
        variant="danger"
        loading={isDeleting}
        onConfirm={() => void handleConfirmDeleteDraw()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
