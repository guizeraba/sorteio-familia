export interface StaticParticipantLink {
  displayOrder: number;
  name: string;
  payload: string;
}

export interface StaticRevealData {
  giver: string;
  receiver: string;
  eventTitle: string | null;
}

export interface LocalDrawBackup {
  version: 3;
  drawId: string;
  eventTitle: string | null;
  createdAt: number;
  participants: StaticParticipantLink[];
  sentOrders: number[];
}

export interface LegacySecret {
  giver: string;
  receiver: string;
}
