export interface AnggotaUser {
  user_id?: number;
  email?: string;
  nama_lengkap?: string;
  no_hp?: string;
  foto_profil?: string | null;
  is_active?: boolean;
  last_login?: string | null;
}

export interface AnggotaDetail {
  anggota_id: number;
  user_id?: number | null;
  no_anggota: string | null;
  nip_nik: string;
  nama_lengkap: string;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  jenis_kelamin?: 'L' | 'P' | null;
  alamat?: string | null;
  no_hp?: string | null;
  status_kepegawaian: 'pns' | 'non_pns';
  unit_kerja?: string | null;
  jabatan?: string | null;
  pangkat_golongan?: string | null;
  no_rekening?: string | null;
  bank?: string | null;
  status_keanggotaan: string;
  tanggal_daftar?: string | null;
  tanggal_bergabung?: string | null;
  tanggal_keluar?: string | null;
  user?: AnggotaUser | null;
}

export interface RingkasanBukuAnggota {
  totalSimpananLunas: number;
  totalSimpananPokok: number;
  totalSimpananWajib: number;
  totalSimpananSukarela: number;
  simpananPendingCount: number;
  totalPinjamanNominal: number;
  sisaPokokPinjaman: number;
  sisaTotalTagihan: number;
  totalAngsuranDibayar: number;
  jumlahPinjamanAktif: number;
  jumlahPinjamanSelesai: number;
  totalPinjamanDiajukan: number;
}

export interface SimpananItem {
  simpanan_id: number;
  anggota_id: number;
  jenis: 'pokok' | 'wajib' | 'sukarela' | string;
  jumlah: number | string;
  periode?: string | null;
  due_date?: string | null;
  status: 'belum_bayar' | 'pending' | 'lunas' | 'gagal' | string;
  tanggal_pembayaran?: string | null;
  keterangan?: string | null;
  transaksi?: Array<{
    transaksi_id: number;
    payment_type?: string;
    status: string;
    paid_at?: string;
  }>;
}

export interface PencairanItem {
  pencairan_id: number;
  tanggal_pencairan?: string | null;
  jumlah_pencairan: number | string;
  bank_tujuan?: string | null;
  no_rekening_tujuan?: string | null;
  status: string;
  keterangan?: string | null;
}

export interface PinjamanItem {
  pinjaman_id: number;
  nomor_pinjaman: string;
  jenis_pinjaman: 'pertama' | 'berikutnya' | 'perpanjangan' | string;
  jumlah_pinjaman: number | string;
  sisa_pinjaman_lama?: number | string;
  dana_risiko?: number | string;
  jumlah_ditransfer?: number | string | null;
  tenor: number;
  tujuan: string;
  status: string;
  tanggal_pengajuan?: string | null;
  tanggal_persetujuan?: string | null;
  pencairan?: PencairanItem | null;
  summary?: {
    angsuranLunasCount: number;
    angsuranTotalCount: number;
    sisaPokok: number;
    sisaTagihan: number;
    totalDibayar: number;
  };
}

export interface AngsuranItem {
  angsuran_id: number;
  pinjaman_id: number;
  anggota_id: number;
  angsuran_ke: number;
  jumlah_pokok: number | string;
  jumlah_jasa: number | string;
  total_angsuran: number | string;
  jumlah_dibayar: number | string;
  jatuh_tempo?: string | null;
  tanggal_bayar?: string | null;
  status: 'belum_bayar' | 'pending' | 'sebagian' | 'lunas' | 'terlambat' | string;
  metode_pembayaran?: 'potongan_gaji' | 'setoran_tunai' | 'transfer_manual' | string | null;
  keterangan?: string | null;
  sisa_angsuran?: number;
  pinjaman?: {
    pinjaman_id: number;
    nomor_pinjaman: string;
    jumlah_pinjaman: number | string;
    status: string;
  };
}

export interface BukuAnggotaResponse {
  anggota: AnggotaDetail;
  ringkasan: RingkasanBukuAnggota;
  simpanan: SimpananItem[];
  pinjaman: PinjamanItem[];
  angsuran: AngsuranItem[];
}
