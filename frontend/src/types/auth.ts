export type Role = 'anggota' | 'bendahara' | 'ketua' | string;

export interface UserAnggota {
  status_keanggotaan?: string;
  tanggal_bergabung?: string;
  [key: string]: unknown;
}

export interface User {
  id?: number | string;
  nama_lengkap?: string;
  email?: string;
  role?: Role;
  nip_nik?: string;
  anggota?: UserAnggota | null;
  // additional known fields can be added here as optional
  // unknown extra fields from API are represented with an index signature of unknown
  [key: string]: unknown;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (email: string, password: string, additionalData?: Record<string, unknown>) => Promise<AuthResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}
