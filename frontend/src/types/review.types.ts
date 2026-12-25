export interface Review {
  id: string;
  authorName: string;
  roomNumber: string;
  rating: number;
  tags: string[];
  comment: string;
  date: string;
  avatarColor?: string;
  verified?: boolean;
}

export interface FeedbackPayload {
  authorName: string;
  roomNumber: string;
  rating: number;
  tags: string[];
  comment: string;
}
