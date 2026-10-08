const xlsx = require('xlsx');

function generateTemplateAnggota() {
  const data = [
    {
      '// PETUNJUK': '=== Hapus baris ini sebelum import ===',
      nip_nik: '',
      no_anggota: '',
      nama_lengkap: '',
      status_kepegawaian: 'pns / non_pns',
      tanggal_bergabung: 'YYYY-MM-DD',
      tempat_lahir: '',
      tanggal_lahir: 'YYYY-MM-DD (opsional)',
      alamat: 'opsional',
      no_hp: 'opsional',
      unit_kerja: 'opsional',
      jabatan: 'opsional',
      pangkat_golongan: 'opsional',
      tanggal_keluar: 'YYYY-MM-DD (opsional)',
    },
    {
      '// PETUNJUK': '=== CONTOH DATA ===',
      nip_nik: '198501012010011001',
      no_anggota: '00452',
      nama_lengkap: 'Dr. Ir. Contoh Anggota, M.T.',
      status_kepegawaian: 'pns',
      tanggal_bergabung: '2010-01-01',
      tempat_lahir: 'Padang',
      tanggal_lahir: '1985-01-01',
      alamat: 'Jl. Kampus Unand',
      no_hp: '081234567890',
      unit_kerja: 'Jurusan Teknik Sipil',
      jabatan: 'Dosen',
      pangkat_golongan: 'Pembina / IVa',
      tanggal_keluar: '',
    },
  ];

  const wb = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet(data);
  xlsx.utils.book_append_sheet(wb, ws, 'ANGGOTA');
  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function generateTemplateSimpanan() {
  const data = [
    {
      '// PETUNJUK': '=== Hapus baris ini ===',
      nip_nik: 'NIP/NIK anggota (wajib)',
      jenis: 'pokok / wajib',
      periode: 'YYYY-MM (wajib untuk wajib, kosongkan untuk pokok)',
      nominal: 'angka',
      due_date: 'YYYY-MM-DD (opsional)',
      tanggal_bayar: 'YYYY-MM-DD (opsional jika belum_bayar)',
      status: 'belum_bayar / pending / lunas / gagal',
      keterangan: 'opsional',
    },
    {
      '// PETUNJUK': '=== CONTOH POKOK ===',
      nip_nik: '198501012010011001',
      jenis: 'pokok',
      periode: '',
      nominal: 100000,
      due_date: '',
      tanggal_bayar: '2010-01-15',
      status: 'lunas',
      keterangan: 'Simpanan pokok awal masuk',
    },
    {
      '// PETUNJUK': '=== CONTOH WAJIB ===',
      nip_nik: '198501012010011001',
      jenis: 'wajib',
      periode: '2024-01',
      nominal: 50000,
      due_date: '2024-01-31',
      tanggal_bayar: '2024-01-25',
      status: 'lunas',
      keterangan: '',
    },
  ];

  const wb = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet(data);
  xlsx.utils.book_append_sheet(wb, ws, 'SIMPANAN');
  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function generateTemplatePinjaman() {
  const sheetPinjaman = [
    {
      '// PETUNJUK': '=== Hapus baris ini ===',
      nip_nik: 'NIP/NIK anggota',
      nomor_pinjaman: 'unik, contoh: PJM-2020-001',
      jenis_pinjaman: 'pertama / berikutnya / perpanjangan',
      jumlah_pinjaman: 'angka',
      tenor: 'bulan',
      tujuan: 'teks',
      status: 'diajukan / dicairkan / selesai / dll',
      tanggal_pengajuan: 'YYYY-MM-DD',
      tanggal_persetujuan: 'YYYY-MM-DD (opsional)',
      pinjaman_sebelumnya: 'nomor_pinjaman (wajib jika perpanjangan)',
      sisa_pinjaman_lama: '0 (wajib jika perpanjangan)',
      dana_risiko: '1% dari jumlah_pinjaman (wajib jika perpanjangan)',
      jumlah_ditransfer: 'jumlah_pinjaman - sisa_pinjaman_lama - dana_risiko',
    },
  ];

  const sheetAngsuran = [
    {
      '// PETUNJUK': '=== Hapus baris ini ===',
      nomor_pinjaman: 'nomor pinjaman (wajib)',
      angsuran_ke: 'angka (1, 2, 3, ...)',
      jumlah_pokok: 'angka',
      jumlah_jasa: 'angka',
      total_angsuran: 'jumlah_pokok + jumlah_jasa',
      jumlah_dibayar: 'angka (0 jika belum bayar)',
      jatuh_tempo: 'YYYY-MM-DD',
      tanggal_bayar: 'YYYY-MM-DD (kosong jika belum bayar)',
      status: 'belum_bayar / sebagian / lunas / terlambat',
      denda: '0 (opsional)',
      keterangan: 'opsional',
    },
  ];

  const sheetPencairan = [
    {
      '// PETUNJUK': '=== Hapus baris ini. Sheet PENCAIRAN opsional ===',
      nomor_pinjaman: 'nomor pinjaman',
      tanggal_pencairan: 'YYYY-MM-DD',
      jumlah_pencairan: 'angka',
      bank_tujuan: 'nama bank (opsional)',
      no_rekening_tujuan: 'no rekening (opsional)',
      status: 'menunggu / dicairkan / gagal',
      keterangan: 'opsional',
    },
  ];

  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, xlsx.utils.json_to_sheet(sheetPinjaman), 'PINJAMAN');
  xlsx.utils.book_append_sheet(wb, xlsx.utils.json_to_sheet(sheetAngsuran), 'ANGSURAN');
  xlsx.utils.book_append_sheet(wb, xlsx.utils.json_to_sheet(sheetPencairan), 'PENCAIRAN');
  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  generateTemplateAnggota,
  generateTemplateSimpanan,
  generateTemplatePinjaman,
};
