export type RoomStatus = "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";

export interface Room {
  id: number;
  roomNumber: string;
  price: number;
  area: number;
  description: string;
  status: RoomStatus;
  imageUrl?: string;
}
