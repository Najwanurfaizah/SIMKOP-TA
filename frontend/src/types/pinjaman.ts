export type JenisPinjaman = 'pertama' | 'berikutnya' | 'perpanjangan';

export type StatusPinjaman = 
  | 'diajukan' 
  | 'ditinjau' 
  | 'disetujui_ketua' 
  | 'ditolak_bendahara' 
  | 'ditolak_ketua' 
  | 'dicairkan' 
  | 'selesai' 
  | string;

export interface DetailAnggotaPinjaman {
  nama_lengkap?: string | null;
  no_anggota?: string | null;
  nip_nik?: string | null;
  pangkat_golongan?: string | null;
  alamat?: string | null;
  no_hp?: string | null;
  unit_kerja?: string | null;
  jabatan?: string | null;
  status_kepegawaian?: 'pns' | 'non_pns' | string | null;
  bank?: string | null;
  no_rekening?: string | null;
  user?: { 
    user_id?: number | string;
    email?: string;
    nama_lengkap?: string;
  } | null;
}

export interface DetailTransaksiUser {
  user_id?: number | string;
  nama_lengkap?: string;
  email?: string;
}

export interface DetailTransaksi {
  transaksi_id: number | string;
  user_id?: number | string;
  angsuran_id?: number | string;
  tipe?: string;
  jumlah: number;
  midtrans_order_id?: string;
  midtrans_transaction_id?: string;
  payment_type?: string;
  status: string;
  transaction_status?: string;
  paid_at?: string;
  created_at?: string;
  user?: DetailTransaksiUser;
}

export interface DetailAngsuran {
  angsuran_id?: number | string;
  id?: number | string;
  pinjaman_id?: number | string;
  anggota_id?: number | string;
  angsuran_ke: number;
  jumlah_pokok: number | string;
  jumlah_jasa: number | string;
  total_angsuran: number | string;
  jumlah_dibayar?: number | string;
  jatuh_tempo: string;
  tanggal_bayar?: string | null;
  metode_pembayaran?: string | null;
  keterangan?: string | null;
  status: string;
  denda?: number | string;
  transaksi?: DetailTransaksi[];
}

export interface DetailPencairan {
  pencairan_id?: number | string;
  pinjaman_id?: number | string;
  tanggal_pencairan?: string;
  jumlah_pencairan?: number | string;
  bank_tujuan?: string;
  no_rekening_tujuan?: string;
  bukti_pencairan?: string | null;
  status?: string;
  keterangan?: string | null;
  dicairkan_oleh?: number | string;
}

export interface DetailApprover {
  user_id?: number | string;
  email?: string;
  nama_lengkap?: string;
  anggota?: {
    anggota_id?: number | string;
    nama_lengkap?: string;
    nip_nik?: string;
    pangkat_golongan?: string;
    jabatan?: string;
  } | null;
}

export interface PinjamanSebelumnyaSummary {
  pinjaman_id?: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number | string;
  tenor: number;
  status: string;
  jenis_pinjaman: string;
}

export interface PinjamanSaya {
  pinjaman_id?: number | string;
  id?: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number | string;
  tenor: number;
  tujuan?: string;
  jenis_pinjaman?: JenisPinjaman;
  status: StatusPinjaman;
  tanggal_pengajuan: string | null;
  pinjaman_sebelumnya_id?: number | string | null;
  sisa_pinjaman_lama?: number | string | null;
  dana_risiko?: number | string | null;
  jumlah_ditransfer?: number | string | null;
  angsuran?: DetailAngsuran[];
}

export interface PreviewPencairanPerpanjangan {
  jumlah_pinjaman_baru: number;
  sisa_pokok_lama_aktual: number;
  dana_risiko_persen: number;
  dana_risiko: number;
  jumlah_ditransfer_aktual: number;
  jumlah_angsuran_lama_belum_lunas: number;
  has_partial_angsuran: boolean;
  partial_angsuran_ke: number | null;
  snapshot_berubah: boolean;
  dihitung_pada?: string;
}

export interface DetailPinjaman {
  pinjaman_id?: number | string;
  id?: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number | string;
  jenis_pinjaman: JenisPinjaman;
  tenor: number;
  tujuan: string;
  status: StatusPinjaman;
  tanggal_pengajuan?: string | null;
  tanggal_review?: string | null;
  catatan_bendahara?: string | null;
  tanggal_persetujuan?: string | null;
  catatan_ketua?: string | null;
  rejected_by?: number | string | null;
  catatan_penolakan?: string | null;
  pinjaman_sebelumnya_id?: number | string | null;
  sisa_pinjaman_lama?: number | string | null;
  dana_risiko?: number | string | null;
  jumlah_ditransfer?: number | string | null;
  pinjaman_sebelumnya?: PinjamanSebelumnyaSummary | null;
  anggota?: DetailAnggotaPinjaman;
  angsuran?: DetailAngsuran[];
  pencairan?: DetailPencairan;
  reviewer?: DetailApprover;
  approver?: DetailApprover;
  rejector?: DetailApprover;
}

export interface DaftarPinjaman {
  pinjaman_id?: number | string;
  id?: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number | string;
  tenor: number;
  tujuan?: string;
  jenis_pinjaman?: JenisPinjaman;
  status: StatusPinjaman;
  tanggal_pengajuan: string | null;
  pinjaman_sebelumnya_id?: number | string | null;
  sisa_pinjaman_lama?: number | string | null;
  dana_risiko?: number | string | null;
  jumlah_ditransfer?: number | string | null;
  anggota?: DetailAnggotaPinjaman;
}
