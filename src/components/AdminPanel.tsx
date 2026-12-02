import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  HardDrive,
  Info,
  MessageCircle,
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

interface ActiveDrawState extends LocalDrawBackup {
  removedDuplicatesCount: number;
}

interface AdminPanelProps {
  initialNotice?: string | null;
  onClearInitialNotice?: () => void;
  onOpenPrivacy: () => void;
  onNavigateHome: () => void;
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
}) => {
  const [inputNames, setInputNames] = useState('');
  const [eventTitle, setEventTitle] = useState('');

  const [activeDraw, setActiveDraw] = useState<ActiveDrawState | null>(null);
  const [savedDraw, setSavedDraw] = useState<LocalDrawBackup | null>(() => loadLocalDraw());
  const [sentOrders, setSentOrders] = useState<Set<number>>(new Set());

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState<number | null>(null);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'new' | 'clear-local' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const baseUrl = useMemo(() => getCleanBaseUrl(), []);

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
                Substitui os papelzinhos do amigo secreto para grupos à distância, sem cadastro,
                sem banco de dados e direto no seu navegador.
              </p>
            </>
          )}
        </header>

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
                  maxLength={MAX_TEXTAREA_CHARS}
                  placeholder={'Maria\nJoão\nTia Ana\nPedrinho'}
                  rows={6}
                  className="w-full p-4 bg-ivory/70 border border-ivory-border rounded-2xl focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all resize-y text-graphite text-base leading-relaxed placeholder:text-graphite-muted/55"
                />

                <p id="participants-hint" className="text-xs text-graphite-muted leading-relaxed">
                  Um nome por linha (mínimo {MIN_PARTICIPANTS}, máximo {MAX_PARTICIPANTS}).{' '}
                  <span className="font-medium text-graphite">
                    Prefira primeiros nomes ou apelidos.
                  </span>{' '}
                  Não informe CPF, telefone, e-mail ou documentos.
                </p>
              </div>

              {/* Nome do evento opcional */}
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
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Ex.: Ceia da Família"
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-ivory/60 border border-ivory-border rounded-xl text-base sm:text-sm text-graphite focus:bg-white focus:border-pine focus:ring-4 focus:ring-pine/12 outline-none transition-all placeholder:text-graphite-muted/55"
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
                className="w-full min-h-[54px] bg-pine hover:bg-pine-dark text-ivory text-base sm:text-lg font-bold py-3.5 px-6 rounded-2xl shadow-[0_8px_22px_rgba(23,84,59,0.26)] border border-pine-dark/20 transition-all flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35 cursor-pointer"
              >
                <Sparkles className="w-5 h-5 text-gold-light" aria-hidden="true" />
                Realizar Sorteio
              </button>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 text-xs text-graphite-muted">
                <span className="inline-flex items-center gap-1.5 text-center sm:text-left">
                  <ShieldCheck className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
                  <span>
                    Tudo acontece no seu navegador, sem enviar nomes ao servidor.{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-semibold text-graphite underline underline-offset-2 hover:text-pine cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
                    >
                      Privacidade
                    </button>
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 font-semibold text-graphite hover:text-pine underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Recuperar sorteio salvo
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Faixa compacta de resumo do sorteio */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ivory-border py-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-pine break-words">
                  {activeDraw.eventTitle ? activeDraw.eventTitle : 'Lista de Sorteio Pronta'}
                </h2>
                <p className="text-xs text-graphite-muted mt-0.5">
                  Criado em {formatDateTime(activeDraw.createdAt)} • Salvo apenas neste dispositivo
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

            {/* Instrução compacta */}
            <p className="text-xs sm:text-sm text-graphite bg-pine-soft/65 border border-pine/20 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Envie cada link apenas para a pessoa correspondente, <strong>sem abrir os links dos
              outros</strong>. Qualquer pessoa com acesso ao link poderá ver o resultado. A ordem
              abaixo segue a lista digitada e não revela o sorteio. Marque <strong>Enviado</strong>{' '}
              manualmente após confirmar.
            </p>

            {/* Cartão compacto de cópia de segurança local */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-gold-soft/75 border border-gold/50 rounded-xl px-3.5 py-3">
              <div className="flex items-start gap-2.5 text-graphite min-w-0">
                <HardDrive className="w-4 h-4 text-gold-deep shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 space-y-0.5">
                  <span className="block text-xs sm:text-sm font-bold text-graphite">
                    Guardar meu sorteio (opcional)
                  </span>
                  <span className="block text-xs text-graphite-muted leading-snug">
                    Salve uma cópia do sorteio para recuperar seus links depois, mesmo em outro
                    aparelho.
                  </span>
                  <span className="block text-[11px] font-semibold text-wine">
                    Guarde este arquivo somente com você.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadBackup}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl font-semibold text-xs sm:text-sm transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep ${
                  backupDownloaded
                    ? 'bg-pine text-ivory'
                    : 'bg-white border border-gold/60 text-graphite hover:bg-ivory'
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
            </div>

            {/* Lista de participantes (ordem digitada, sem rolagem dupla) */}
            <ul className="space-y-2.5" aria-label="Links individuais dos participantes">
              {activeDraw.participants.map((participant) => {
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
                    className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                      isSent
                        ? 'bg-pine-soft/55 border-pine/25'
                        : 'bg-ivory/40 border-ivory-border'
                    }`}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            aria-hidden="true"
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-sm shrink-0 border mt-0.5 ${
                              isSent
                                ? 'bg-pine text-ivory border-pine'
                                : 'bg-wine-soft text-wine border-wine/20'
                            }`}
                          >
                            {participant.name.charAt(0).toLocaleUpperCase('pt-BR')}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="block text-[11px] uppercase tracking-wider text-graphite-muted font-semibold">
                              Link para
                            </span>
                            <p className="text-base font-bold text-graphite break-words [overflow-wrap:anywhere] leading-snug">
                              {participant.name}
                            </p>
                          </div>
                        </div>

                        {/* Controle EXCLUSIVAMENTE manual de envio */}
                        <button
                          type="button"
                          aria-pressed={isSent}
                          onClick={() => toggleManualSent(participant.displayOrder)}
                          className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/25 ${
                            isSent
                              ? 'bg-pine text-ivory border-pine hover:bg-pine-dark'
                              : 'bg-white text-graphite border-ivory-border hover:border-pine/40'
                          }`}
                        >
                          {isSent ? (
                            <>
                              <CheckCircle2
                                className="w-4 h-4 text-gold-light"
                                aria-hidden="true"
                              />
                              Enviado
                            </>
                          ) : (
                            <>
                              <Circle className="w-4 h-4 text-graphite-muted" aria-hidden="true" />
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
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark text-ivory font-semibold text-xs sm:text-sm whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pine/35"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          WhatsApp
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleCopyParticipantLink(participant)}
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 min-h-[44px] rounded-xl font-semibold text-xs sm:text-sm whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40 ${
                            isCopied
                              ? 'bg-gold-soft text-graphite border-gold'
                              : 'bg-white hover:bg-ivory text-graphite border-ivory-border'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-4 h-4 text-pine shrink-0" aria-hidden="true" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 text-graphite-muted shrink-0" aria-hidden="true" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Ações de encerramento / limpeza local */}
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
                onClick={() => setConfirmAction('clear-local')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-wine/30 bg-wine-soft/70 text-wine hover:bg-wine-soft font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-wine/30"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Apagar deste navegador
              </button>
            </div>
          </div>
        )}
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
