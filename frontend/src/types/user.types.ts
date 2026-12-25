export type Role = "ADMIN" | "CUSTOMER";

export interface User {
  id: number;
  username: string;
  fullName: string;
  phone?: string | null;
  idCard?: string | null;
  role: Role;
  active: boolean;
  createdAt?: string;
}
