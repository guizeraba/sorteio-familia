import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  HardDrive,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { performSingleCycleDraw } from '@shared/draw';
import type { LocalDrawBackup, StaticParticipantLink } from '@shared/types';
import {
  MAX_BACKUP_FILE_BYTES,
  MAX_EVENT_TITLE_LENGTH,
  MAX_PARTICIPANTS,
  MAX_TEXTAREA_CHARS,
  MIN_PARTICIPANTS,
  normalizeParticipantNames,
  parseNamesTextarea,
  validateDrawInput,
} from '@shared/validation';
import { APP_NAME } from '../config/features';
import { copyTextWithFallback } from '../utils/clipboard';
import { encodeStaticRevealPayload, generateLocalDrawId } from '../utils/staticLink';
import {
  clearLocalDraw,
  loadLocalDraw,
  parseLocalBackupJson,
  saveLocalDraw,
  saveManualSentOrdersForLocalDraw,
  serializeLocalBackupJson,
} from '../utils/storage';
import {
  buildParticipantUrl,
  buildParticipantWhatsAppHref,
  getCleanBaseUrl,
} from '../utils/whatsapp';
import { BrandMark } from './BrandMark';
import { ConfirmModal } from './ConfirmModal';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ActiveDrawState extends LocalDrawBackup {
  removedDuplicatesCount: number;
}

interface AdminPanelProps {
  initialNotice?: string | null;
  onClearInitialNotice?: () => void;
  onOpenPrivacy: () => void;
  onNavigateHome: () => void;
  onActiveDrawChange?: (hasActiveDraw: boolean) => void;
}

function formatDateTime(epochSeconds: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(epochSeconds * 1000));
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  initialNotice,
  onClearInitialNotice,
  onOpenPrivacy,
  onNavigateHome,
  onActiveDrawChange,
}) => {
  const [inputNames, setInputNames] = useState('');
  const [eventTitle, setEventTitle] = useState('');

  const [activeDraw, setActiveDraw] = useState<ActiveDrawState | null>(null);
  const [savedDraw, setSavedDraw] = useState<LocalDrawBackup | null>(() => loadLocalDraw());
  const [sentOrders, setSentOrders] = useState<Set<number>>(new Set());
  const [participantFilter, setParticipantFilter] = useState<'all' | 'pending'>('all');

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState<number | null>(null);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'new' | 'clear-local' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const baseUrl = useMemo(() => getCleanBaseUrl(), []);

  useEffect(() => {
    onActiveDrawChange?.(activeDraw !== null);
    return () => {
      onActiveDrawChange?.(false);
    };
  }, [activeDraw, onActiveDrawChange]);

  const livePreview = useMemo(() => {
    const raw = parseNamesTextarea(inputNames);
    return normalizeParticipantNames(raw);
  }, [inputNames]);

  const handleInputChange = (nextNames: string) => {
    setInputNames(nextNames);
    if (error) setError(null);
  };

  const handleCreateDraw = (event: React.FormEvent) => {
    event.preventDefault();
    onClearInitialNotice?.();
    setStatusMessage(null);

    const rawLines = parseNamesTextarea(inputNames);
    const validated = validateDrawInput(rawLines, eventTitle);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setError(null);

    // Sorteio 100% no navegador: CSPRNG + ciclo único + retorno na ordem digitada (displayOrder)
    const pairs = performSingleCycleDraw(validated.names);
    const participants: StaticParticipantLink[] = pairs.map((pair) => ({
      displayOrder: pair.displayOrder,
      name: pair.giver,
      payload: encodeStaticRevealPayload({
        giver: pair.giver,
        receiver: pair.receiver,
        eventTitle: validated.eventTitle,
      }),
    }));

    const localDraw: LocalDrawBackup = {
      version: 3,
      drawId: generateLocalDrawId(),
      eventTitle: validated.eventTitle,
      createdAt: Math.floor(Date.now() / 1000),
      participants,
      sentOrders: [],
    };

    saveLocalDraw(localDraw);
    setSavedDraw(localDraw);
    setActiveDraw({
      ...localDraw,
      removedDuplicatesCount: validated.removedDuplicatesCount,
    });
    setSentOrders(new Set());
    setParticipantFilter('all');
    setBackupDownloaded(false);
    setStatusMessage('Sorteio realizado localmente no seu navegador.');
  };

  const handleResumeSavedDraw = () => {
    if (!savedDraw) return;
    onClearInitialNotice?.();
    setError(null);
    setActiveDraw({
      ...savedDraw,
      removedDuplicatesCount: 0,
    });
    setSentOrders(new Set(savedDraw.sentOrders));
    setParticipantFilter('all');
    setBackupDownloaded(false);
    setStatusMessage('Sorteio retomado a partir deste navegador.');
  };

  const handleDownloadBackup = () => {
    if (!activeDraw) return;
    const backup: LocalDrawBackup = {
      version: 3,
      drawId: activeDraw.drawId,
      eventTitle: activeDraw.eventTitle,
      createdAt: activeDraw.createdAt,
      participants: activeDraw.participants,
      sentOrders: Array.from(sentOrders).sort((a, b) => a - b),
    };

    const json = serializeLocalBackupJson(backup);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'amigo-secreto-backup.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setBackupDownloaded(true);
    setStatusMessage('Cópia do sorteio salva no seu aparelho.');
    window.setTimeout(() => setBackupDownloaded(false), 2600);
  };

  const handleImportBackupFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size === 0 || file.size > MAX_BACKUP_FILE_BYTES) {
      setError('Arquivo inválido ou acima do tamanho máximo permitido (256 KB).');
      return;
    }

    try {
      const text = await file.text();
      const restored = parseLocalBackupJson(text);
      if (!restored) {
        setError('Arquivo inválido ou incompatível.');
        return;
      }

      onClearInitialNotice?.();
      setError(null);
      saveLocalDraw(restored);
      setSavedDraw(restored);
      setActiveDraw({
        ...restored,
        removedDuplicatesCount: 0,
      });
      setSentOrders(new Set(restored.sentOrders));
      setParticipantFilter('all');
      setBackupDownloaded(false);
      setStatusMessage('Sorteio recuperado com sucesso.');
    } catch {
      setError('Não foi possível ler o arquivo selecionado.');
    }
  };

  /**
   * Controle EXCLUSIVAMENTE manual de envio.
   * Abrir WhatsApp ou copiar um link NÃO altera este estado.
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
      saveManualSentOrdersForLocalDraw(activeDraw.drawId, next);
      setSavedDraw((curr) =>
        curr && curr.drawId === activeDraw.drawId
          ? { ...curr, sentOrders: Array.from(next).sort((a, b) => a - b) }
          : curr
      );
      return next;
    });
  };

  const handleCopyParticipantLink = async (participant: StaticParticipantLink) => {
    const url = buildParticipantUrl(baseUrl, participant.payload);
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

  const handleConfirmReset = () => {
    clearLocalDraw();
    setActiveDraw(null);
    setSavedDraw(null);
    setSentOrders(new Set());
    setParticipantFilter('all');
    setInputNames('');
    setEventTitle('');
    setError(null);
    setBackupDownloaded(false);
    const wasClearOnly = confirmAction === 'clear-local';
    setConfirmAction(null);
    onNavigateHome();
    if (wasClearOnly) {
      setStatusMessage('Dados salvos neste navegador foram apagados.');
    } else {
      setStatusMessage(null);
    }
  };

  const handleDismissSavedDraw = () => {
    clearLocalDraw();
    setSavedDraw(null);
    setStatusMessage('Sorteio salvo removido deste navegador.');
  };

  const sentCount = activeDraw
    ? activeDraw.participants.filter((p) => sentOrders.has(p.displayOrder)).length
    : 0;

  if (!activeDraw) {
    return (
      <div className="w-full max-w-[460px] mx-auto animate-fade-in">
        {/* Input oculto para recuperação local de cópia salva */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleImportBackupFile(e)}
          className="sr-only"
          aria-label="Selecionar arquivo de cópia do sorteio"
        />

        {/* Região acessível de anúncios */}
        <div className="sr-only" role="status" aria-live="polite">
          {statusMessage ?? ''}
        </div>

        {/* Hero centralizado fora do card principal */}
        <header className="flex flex-col items-center text-center px-2 pt-1 pb-6">
          <BrandMark className="w-14 h-14 rounded-[18px] shadow-[0_8px_20px_rgba(153,31,50,0.22)]" />
          <h1 className="font-display font-bold text-wine text-[2.15rem] sm:text-[2.45rem] leading-[1.1] tracking-[-0.015em] mt-4 max-w-[290px] sm:max-w-[360px]">
            {APP_NAME}
          </h1>
          <p className="mt-3 text-[15px] leading-[1.52] text-graphite-muted max-w-[330px] sm:max-w-[390px]">
            Substitui os papelzinhos do amigo secreto para grupos à distância, sem cadastro, sem
            banco de dados e direto no seu navegador.
          </p>
        </header>

        {/* Card principal do sorteio */}
        <div className="w-full bg-white rounded-[26px] shadow-[0_14px_38px_rgba(32,42,37,0.08)] border border-ivory-border overflow-hidden">
          <div
            aria-hidden="true"
            className="h-[4px] w-full bg-gradient-to-r from-wine via-gold to-pine"
          />

          <div className="px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6 sm:pb-4 space-y-4">
            {initialNotice && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-gold-soft border border-gold/50 text-graphite rounded-xl p-3 text-sm"
              >
                <Info className="w-4 h-4 text-gold-deep mt-0.5 shrink-0" aria-hidden="true" />
                <span>{initialNotice}</span>
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 bg-pine-soft border border-pine/20 text-pine-dark rounded-xl p-3 text-sm"
              >
                <CheckCircle2 className="w-4 h-4 text-pine mt-0.5 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Atalho compacto para retomar sorteio salvo neste navegador */}
            {savedDraw && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-pine-soft/75 border border-pine/20 rounded-2xl px-3.5 py-3 text-sm">
                <div className="flex items-start gap-2.5 text-graphite min-w-0">
                  <BookmarkCheck className="w-4 h-4 text-pine shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs sm:text-sm break-words leading-snug">
                    <span className="font-semibold">Sorteio salvo neste dispositivo</span>
                    {savedDraw.eventTitle ? `: ${savedDraw.eventTitle}` : ''}{' '}
                    <span className="text-graphite-muted">
                      ({savedDraw.participants.length} participantes)
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResumeSavedDraw}
                    className="flex-1 sm:flex-initial px-3.5 py-2 min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-xs sm:text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30"
                  >
                    Retomar sorteio
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissSavedDraw}
                    className="px-3 py-2 min-h-[44px] rounded-xl text-graphite-muted hover:text-graphite hover:bg-white/70 font-medium text-xs sm:text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
                  >
                    Apagar
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateDraw} className="space-y-4" noValidate>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="participants-input"
                    className="inline-flex items-center gap-1.5 min-[360px]:gap-2 text-graphite font-bold text-[15.5px] min-[360px]:text-[17px]"
                  >
                    <Users
                      className="w-4 h-4 min-[360px]:w-5 min-[360px]:h-5 text-pine shrink-0"
                      aria-hidden="true"
                    />
                    Quem vai participar?
                  </label>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-ivory border border-ivory-border text-graphite-muted">
                    {livePreview.names.length}/{MAX_PARTICIPANTS}
                  </span>
                </div>

                <textarea
                  id="participants-input"
                  aria-describedby="participants-hint"
                  value={inputNames}
                  onChange={(e) => handleInputChange(e.target.value)}
                  maxLength={MAX_TEXTAREA_CHARS}
                  placeholder={'Maria\nJoão\nTia Ana\nPedrinho'}
                  rows={6}
                  className="w-full min-h-[178px] p-4 bg-[#FAF8F3] border border-[#E5DDD0] rounded-2xl focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all resize-y text-graphite text-base leading-relaxed placeholder:text-graphite-muted/55"
                />

                <p
                  id="participants-hint"
                  className="text-[12.5px] text-graphite-muted leading-[1.45]"
                >
                  Um nome por linha (mínimo {MIN_PARTICIPANTS}, máximo {MAX_PARTICIPANTS}).{' '}
                  <strong className="font-bold text-graphite">
                    Prefira primeiros nomes ou apelidos.
                  </strong>{' '}
                  Não informe CPF, telefone, e-mail ou documentos.
                </p>
              </div>

              {/* Nome do evento opcional */}
              <div className="space-y-1.5">
                <label
                  htmlFor="event-title-input"
                  className="block text-[13px] font-bold text-graphite"
                >
                  Nome do evento{' '}
                  <span className="font-normal text-graphite-muted">(opcional)</span>
                </label>
                <input
                  id="event-title-input"
                  type="text"
                  maxLength={MAX_EVENT_TITLE_LENGTH}
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Ex.: Ceia da Família"
                  className="w-full px-3.5 py-2.5 min-h-[46px] bg-[#FAF8F3] border border-[#E5DDD0] rounded-xl text-base sm:text-sm text-graphite focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all placeholder:text-graphite-muted/55"
                />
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
                className="w-full min-h-[54px] bg-pine hover:bg-pine-dark text-ivory text-[17px] font-bold py-3.5 px-6 rounded-2xl shadow-[0_8px_22px_rgba(23,84,59,0.25)] border border-pine-dark/20 transition-all flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35 cursor-pointer"
              >
                <Sparkles className="w-5 h-5 text-gold-light" aria-hidden="true" />
                Realizar sorteio
              </button>

              {/* Rodapé interno do card */}
              <div className="pt-3.5 border-t border-ivory-border/80 flex flex-col items-center gap-0.5">
                <p className="inline-flex items-start gap-1.5 text-xs text-graphite-muted leading-[1.45] max-w-[276px] text-left">
                  <ShieldCheck className="w-4 h-4 text-pine shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Tudo acontece no seu navegador, sem enviar nomes ao servidor.{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-bold text-graphite underline underline-offset-2 hover:text-pine py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
                    >
                      Privacidade
                    </button>
                  </span>
                </p>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-bold text-graphite hover:text-pine underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Recuperar sorteio salvo
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const totalCount = activeDraw.participants.length;
  const remainingCount = Math.max(0, totalCount - sentCount);
  const remainingLabel =
    remainingCount === 0
      ? 'Todos enviados'
      : remainingCount === 1
        ? 'Falta 1 pessoa'
        : `Faltam ${remainingCount} pessoas`;

  const visibleParticipants =
    participantFilter === 'pending'
      ? activeDraw.participants.filter((p) => !sentOrders.has(p.displayOrder))
      : activeDraw.participants;

  return (
    <div className="w-full max-w-[460px] lg:max-w-[940px] mx-auto animate-fade-in">
      {/* Região acessível de anúncios */}
      <div className="sr-only" role="status" aria-live="polite">
        {statusMessage ?? ''}
      </div>

      {/* 1 coluna empilhada no mobile/tablet; 2 colunas no desktop (lg+) conforme referência definitiva */}
      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_316px] lg:gap-7 lg:items-start">
        {/* Coluna esquerda no desktop (fluxo principal no mobile): cabeçalho, progresso, sigilo, filtros e lista */}
        <div className="min-w-0 space-y-4">
          {/* Cabeçalho com logo e nome do evento */}
          <header className="flex items-center gap-3.5 text-left px-0.5 pt-0.5">
            <BrandMark className="w-12 h-12 rounded-[14px] shadow-[0_6px_16px_rgba(153,31,50,0.2)] shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display font-bold text-wine text-[1.45rem] sm:text-[1.6rem] lg:text-[1.75rem] leading-[1.15] tracking-[-0.015em] break-words [overflow-wrap:anywhere]">
                {activeDraw.eventTitle ? activeDraw.eventTitle : 'Lista de Sorteio Pronta'}
              </h1>
              <p className="text-[12.5px] sm:text-[13px] text-graphite-muted leading-[1.35] mt-0.5">
                {APP_NAME} • criado em {formatDateTime(activeDraw.createdAt)} • salvo só neste
                dispositivo
              </p>
            </div>
          </header>

          {/* Card verde com contador e barra de progresso compatível com CSP */}
          <section
            aria-label="Progresso de envio dos links"
            className="bg-gradient-to-br from-[#195A40] to-[#134631] rounded-[22px] px-5 py-4 lg:px-6 lg:py-4.5 shadow-[0_12px_26px_rgba(23,84,59,0.22)] text-ivory"
          >
            <p className="text-[13px] font-medium text-gold-light/95">Links enviados</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5 mb-3">
              <p className="font-display font-bold leading-none">
                <span className="text-[2.05rem] lg:text-[2.15rem] text-white">{sentCount}</span>{' '}
                <span className="text-[1.15rem] lg:text-[1.2rem] text-ivory/80">
                  de {totalCount}
                </span>
              </p>
              <span className="text-[13px] lg:text-[13.5px] font-medium text-ivory/90 text-right">
                {remainingLabel}
              </span>
            </div>
            <progress
              value={sentCount}
              max={totalCount}
              className="draw-progress"
              aria-label={`Progresso de envio: ${sentCount} de ${totalCount} links enviados`}
            />
          </section>

          {/* Aviso visível de duplicatas removidas */}
          {activeDraw.removedDuplicatesCount > 0 && (
            <div
              role="status"
              className="flex items-center gap-2 bg-gold-soft border border-gold/50 rounded-[18px] px-3.5 py-2.5 text-xs sm:text-sm text-graphite"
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
              className="flex items-start gap-2.5 bg-wine-soft border border-wine/25 border-l-4 border-l-wine p-3 rounded-[18px] text-sm text-wine-deep font-medium"
            >
              <AlertCircle className="w-4 h-4 text-wine mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Aviso de sigilo com opção expansível Mais detalhes */}
          <section
            aria-label="Orientações de sigilo"
            className="bg-[#EEF4F0] border border-[#D4E3DA] rounded-[20px] px-4 py-3.5 lg:px-5 lg:py-4"
          >
            <div className="flex items-start gap-3">
              <Lock className="w-[18px] h-[18px] text-pine shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] lg:text-[14px] text-graphite leading-[1.48]">
                  Envie cada link{' '}
                  <strong className="font-bold text-graphite">
                    só para a pessoa correspondente
                  </strong>{' '}
                  e não abra os links dos outros: quem tiver o link poderá ver o resultado.
                </p>
                <details className="mt-2 group">
                  <summary className="inline-flex items-center gap-1.5 min-h-[44px] -my-2 py-2 text-[13px] font-bold text-pine hover:text-pine-dark cursor-pointer list-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded">
                    Mais detalhes
                    <ChevronDown
                      className="w-4 h-4 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="pt-2.5 text-[12.5px] lg:text-[13px] text-graphite-muted leading-relaxed space-y-1.5">
                    <p>
                      A lista abaixo segue a ordem em que os nomes foram digitados e não revela quem
                      tirou quem.
                    </p>
                    <p>
                      Abrir o WhatsApp ou copiar um link não marca automaticamente como enviado.
                      Toque no círculo ao lado do nome quando confirmar o envio.
                    </p>
                    <p>
                      Cada participante deve guardar seu link em segredo até o dia da brincadeira.
                    </p>
                  </div>
                </details>
              </div>
            </div>
          </section>

          {/* Instrução da marcação manual + filtros Todos e Faltam */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <p className="text-[11.5px] min-[360px]:text-[12.5px] lg:text-[13px] leading-[1.35] text-graphite-muted max-w-[140px] lg:max-w-none">
              Toque no círculo para marcar como enviado
            </p>

            <div
              role="group"
              aria-label="Filtrar participantes por status de envio"
              className="inline-flex items-center bg-white border border-ivory-border rounded-2xl p-1 shadow-[0_2px_8px_rgba(32,42,37,0.04)] shrink-0"
            >
              <button
                type="button"
                aria-pressed={participantFilter === 'all'}
                onClick={() => setParticipantFilter('all')}
                className={`min-h-[44px] px-2.5 min-[360px]:px-3.5 lg:px-4 rounded-xl text-[12px] min-[360px]:text-[13px] font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine ${
                  participantFilter === 'all'
                    ? 'bg-pine text-ivory shadow-xs'
                    : 'text-graphite hover:text-pine bg-transparent'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                aria-pressed={participantFilter === 'pending'}
                onClick={() => setParticipantFilter('pending')}
                className={`min-h-[44px] px-2.5 min-[360px]:px-3.5 lg:px-4 rounded-xl text-[12px] min-[360px]:text-[13px] font-bold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine ${
                  participantFilter === 'pending'
                    ? 'bg-pine text-ivory shadow-xs'
                    : 'text-graphite hover:text-pine bg-transparent'
                }`}
              >
                Faltam ({remainingCount})
              </button>
            </div>
          </div>

          {/* Lista de cards compactos dos participantes */}
          {visibleParticipants.length === 0 ? (
            <div className="bg-white rounded-[20px] border border-ivory-border shadow-[0_4px_14px_rgba(32,42,37,0.04)] px-4 py-6 text-center space-y-2.5">
              <p className="text-sm font-semibold text-pine">
                Todos os links já foram marcados como enviados.
              </p>
              <button
                type="button"
                onClick={() => setParticipantFilter('all')}
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-ivory-border bg-ivory/60 hover:bg-ivory text-graphite text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
              >
                Mostrar todos os participantes
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5" aria-label="Links individuais dos participantes">
              {visibleParticipants.map((participant) => {
                const isSent = sentOrders.has(participant.displayOrder);
                const isCopied = copiedOrder === participant.displayOrder;
                const participantUrl = buildParticipantUrl(baseUrl, participant.payload);
                const whatsappHref = buildParticipantWhatsAppHref(
                  participant.name,
                  participantUrl,
                  activeDraw.eventTitle
                );

                return (
                  <li
                    key={participant.displayOrder}
                    className={`rounded-[20px] border px-3 py-2.5 sm:px-3.5 sm:py-3 lg:px-4 lg:py-3 transition-colors ${
                      isSent
                        ? 'bg-[#EEF4F0] border-[#CEE0D5]'
                        : 'bg-white border-ivory-border shadow-[0_4px_14px_rgba(32,42,37,0.04)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 lg:gap-x-3 gap-y-2">
                      {/* Círculo de marcação exclusivamente manual + nome e status */}
                      <div className="flex items-center gap-2 lg:gap-2.5 min-w-[110px] flex-1">
                        <button
                          type="button"
                          aria-pressed={isSent}
                          aria-label={
                            isSent
                              ? `Desmarcar ${participant.name} como enviado`
                              : `Marcar ${participant.name} como enviado`
                          }
                          onClick={() => toggleManualSent(participant.displayOrder)}
                          className="w-11 h-11 -ml-1.5 flex items-center justify-center rounded-full shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-7 h-7 rounded-full flex items-center justify-center border-2 transition-colors ${
                              isSent
                                ? 'border-pine bg-white/85 text-pine'
                                : 'border-[#9DA9A2] bg-white hover:border-pine/60'
                            }`}
                          >
                            {isSent && <Check className="w-4 h-4 stroke-[2.75]" />}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] lg:text-[15.5px] font-bold text-graphite leading-[1.25] break-words [overflow-wrap:anywhere]">
                            {participant.name}
                          </p>
                          <span
                            className={`block text-[12px] lg:text-[12.5px] leading-tight mt-0.5 ${
                              isSent ? 'font-semibold text-pine' : 'text-graphite-muted'
                            }`}
                          >
                            {isSent ? 'Enviado' : 'Ainda não enviado'}
                          </span>
                        </div>
                      </div>

                      {/* Ações: WhatsApp (Enviar / Reenviar) + Copiar link (ícone no mobile; ícone + texto no desktop) */}
                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={
                            isSent
                              ? `Reenviar link de ${participant.name} pelo WhatsApp`
                              : `Enviar link de ${participant.name} pelo WhatsApp`
                          }
                          className={`inline-flex items-center justify-center gap-1.5 lg:gap-2 min-h-[44px] px-3 sm:px-3.5 lg:px-4 rounded-[14px] text-[13px] sm:text-[13.5px] whitespace-nowrap border transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/30 ${
                            isSent
                              ? 'bg-white hover:bg-ivory text-graphite font-semibold border-[#C6D5CC]'
                              : 'bg-pine hover:bg-pine-dark text-white font-bold border-pine shadow-[0_3px_10px_rgba(23,84,59,0.18)]'
                          }`}
                        >
                          <WhatsAppIcon
                            className={`w-4 h-4 shrink-0 ${isSent ? 'text-pine' : 'text-white'}`}
                          />
                          {isSent ? 'Reenviar' : 'Enviar'}
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleCopyParticipantLink(participant)}
                          aria-label={
                            isCopied
                              ? `Link de ${participant.name} copiado`
                              : `Copiar link de ${participant.name}`
                          }
                          title={isCopied ? 'Link copiado' : 'Copiar link'}
                          className={`w-11 h-11 lg:w-auto lg:min-h-[44px] lg:px-3.5 lg:gap-1.5 shrink-0 rounded-[14px] border flex items-center justify-center text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40 ${
                            isCopied
                              ? 'bg-gold-soft border-gold text-pine'
                              : 'bg-white hover:bg-ivory border-ivory-border text-graphite-muted lg:text-graphite hover:text-graphite'
                          }`}
                        >
                          {isCopied ? (
                            <Check className="w-[18px] h-[18px] lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Copy className="w-[18px] h-[18px] lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span className="hidden lg:inline">
                            {isCopied ? 'Copiado' : 'Copiar'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Coluna direita no desktop (abaixo dos participantes no mobile/tablet): Guardar sorteio + Ações */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          {/* Card Guardar meu sorteio */}
          <section
            aria-label="Guardar meu sorteio"
            className="bg-white rounded-[22px] border border-ivory-border shadow-[0_8px_24px_rgba(32,42,37,0.05)] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gold-soft border border-gold/25 text-gold-deep flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display font-bold text-[1.08rem] text-graphite leading-snug">
                  Guardar meu sorteio
                </h2>
                <p className="text-[13px] text-graphite-muted leading-[1.45] mt-0.5">
                  Salve uma cópia para recuperar seus links depois, mesmo em outro aparelho.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadBackup}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-[14px] font-bold text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40 ${
                backupDownloaded
                  ? 'bg-pine border border-pine text-ivory'
                  : 'bg-[#FBF9F4] hover:bg-gold-soft/75 border border-[#DFC78B] text-graphite'
              }`}
            >
              {backupDownloaded ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Cópia salva
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Salvar cópia do sorteio
                </>
              )}
            </button>

            <p className="text-[12.5px] font-bold text-wine leading-snug">
              Guarde este arquivo somente com você.
            </p>
          </section>

          {/* Card de novo sorteio e exclusão local */}
          <div className="bg-white rounded-[22px] border border-ivory-border shadow-[0_8px_24px_rgba(32,42,37,0.05)] px-4 py-4 sm:px-5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmAction('new')}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-[14px] border border-ivory-border bg-white hover:bg-ivory text-graphite font-bold text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40"
            >
              <RotateCcw className="w-4 h-4 text-graphite-muted" aria-hidden="true" />
              Fazer novo sorteio
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('clear-local')}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-wine hover:bg-wine-soft/70 font-bold text-[14px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-wine/25"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Apagar deste navegador
            </button>
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={confirmAction === 'new'}
        title="Iniciar um novo sorteio?"
        description="Esta ação limpa a lista atual deste navegador. Como não há servidor, os links já enviados continuam abrindo normalmente. Salve uma cópia do sorteio antes se ainda precisar desta lista."
        confirmLabel="Sim, iniciar novo"
        variant="neutral"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === 'clear-local'}
        title="Apagar dados salvos deste navegador?"
        description="Remove o sorteio e as marcações de envio armazenados localmente neste aparelho. Como o aplicativo não usa servidor, links já enviados anteriormente não podem ser desativados à distância."
        confirmLabel="Sim, apagar do navegador"
        variant="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
