export type AllowedTtlDays = 15 | 30 | 60;

export interface CreateDrawRequest {
  names: string[];
  eventTitle?: string;
  ttlDays?: AllowedTtlDays;
}

export interface OrganizerParticipantLink {
  displayOrder: number;
  name: string;
  token: string;
}

export interface CreateDrawResponse {
  drawId: string;
  organizerToken: string;
  eventTitle: string | null;
  expiresAt: number;
  removedDuplicatesCount: number;
  participants: OrganizerParticipantLink[];
}

export interface RecoverDrawResponse {
  drawId: string;
  eventTitle: string | null;
  expiresAt: number;
  participants: OrganizerParticipantLink[];
}

export interface RevealPreviewResponse {
  giver: string;
  eventTitle: string | null;
  expiresAt: number;
}

export interface RevealResultResponse {
  giver: string;
  receiver: string;
  eventTitle: string | null;
  expiresAt: number;
}

export interface DeleteDrawResponse {
  deleted: true;
}

export interface LegacySecret {
  giver: string;
  receiver: string;
}

export interface ApiErrorResponse {
  error: string;
  code: string;
}
