
export interface Player {
  uid: string;
  name: string;
  photoURL: string;
  score: number;
  ready: boolean;
}

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface Room {
  id: string;
  hostId: string;
  hostName: string;
  status: RoomStatus;
  createdAt: number;
  players: Record<string, Player>;
  winner?: string;
  gameStartedAt?: number;
}

export interface UserState {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}
