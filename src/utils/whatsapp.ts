export function getCleanBaseUrl(): string {
  return window.location.href.split(/[?#]/)[0]!.replace(/\/$/, '');
}

export function buildParticipantUrl(baseUrl: string, token: string): string {
  return `${baseUrl}/#/r/${encodeURIComponent(token)}`;
}

export function buildOrganizerRecoveryUrl(baseUrl: string, organizerToken: string): string {
  return `${baseUrl}/#/o/${encodeURIComponent(organizerToken)}`;
}

export function buildParticipantWhatsAppMessage(
  participantName: string,
  participantUrl: string,
  eventTitle: string | null
): string {
  const eventPart = eventTitle ? ` do *${eventTitle}*` : '';
  return [
    `Olá, ${participantName}! 🎁`,
    `O sorteio do nosso Amigo Secreto${eventPart} já está pronto.`,
    `Abra seu link secreto para descobrir quem você tirou (não compartilhe com ninguém):`,
    participantUrl,
  ].join('\n\n');
}

export function buildParticipantWhatsAppHref(
  participantName: string,
  participantUrl: string,
  eventTitle: string | null
): string {
  const text = buildParticipantWhatsAppMessage(participantName, participantUrl, eventTitle);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildOrganizerRecoveryWhatsAppHref(
  recoveryUrl: string,
  eventTitle: string | null
): string {
  const label = eventTitle ? ` (${eventTitle})` : '';
  const text = [
    `🔐 Link privado de recuperação — Amigo Secreto Festivo${label}`,
    `Guarde esta mensagem apenas para você. Com este link você recupera a lista de envio ou pode excluir o sorteio:`,
    recoveryUrl,
  ].join('\n\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
