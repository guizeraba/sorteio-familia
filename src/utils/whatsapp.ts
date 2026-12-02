export function getCleanBaseUrl(): string {
  return window.location.href.split(/[?#]/)[0]!.replace(/\/$/, '');
}

export function buildParticipantUrl(baseUrl: string, payload: string): string {
  return `${baseUrl}/#/r/${encodeURIComponent(payload)}`;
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
    `Abra seu link individual para descobrir quem você tirou. Mantenha o endereço em segredo, pois qualquer pessoa com acesso ao link pode abrir o resultado:`,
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
