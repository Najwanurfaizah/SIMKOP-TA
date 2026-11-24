export type Role = 'admin' | 'anggota' | 'bendahara' | 'ketua' | string;

export interface UserAnggota {
  anggota_id?: number | string;
  id?: number | string;
  no_anggota?: string | null;
  nip_nik?: string | null;
  nama_lengkap?: string | null;
  status_keanggotaan?: string | null;
  status_kepegawaian?: 'pns' | 'non_pns' | string | null;
  tanggal_bergabung?: string | null;
  tanggal_daftar?: string | null;
  bank?: string | null;
  no_rekening?: string | null;
  [key: string]: unknown;
}

export interface User {
  id?: number | string;
  user_id?: number | string;
  nama_lengkap?: string;
  jenis_kelamin?: 'L' | 'P';
  email?: string;
  role?: Role;
  role_id?: number;
  nip_nik?: string;
  no_anggota?: string;
  status_keanggotaan?: string;
  status_kepegawaian?: 'pns' | 'non_pns' | string | null;
  tanggal_bergabung?: string | null;
  is_active?: boolean;
  is_email_verified?: boolean;
  anggota?: UserAnggota | null;
  [key: string]: unknown;
}

export interface AuthResponse {
  token: string;
  user: User;
  tracking_token?: string;
  email_sent?: boolean;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (email: string, password: string, additionalData?: Record<string, unknown>) => Promise<AuthResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}
