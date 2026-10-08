/**
 * migrasiValidator.js
 * Validator untuk modul Migrasi Data Anggota Lama.
 * Digunakan oleh: import Excel, tambah manual anggota lama, tambah histori manual.
 * Membedakan ERROR (import tidak boleh dilanjutkan) dan WARNING (dapat dilanjutkan setelah review).
 */

const { normalizeStr, normalizeDate, normalizeNumber } = require('../utils/excelParser');

const VALID_STATUS_KEPEGAWAIAN = ['pns', 'non_pns'];
const VALID_JENIS_SIMPANAN     = ['pokok', 'wajib'];
const VALID_STATUS_SIMPANAN    = ['belum_bayar', 'pending', 'lunas', 'gagal'];
const VALID_JENIS_PINJAMAN     = ['pertama', 'berikutnya', 'perpanjangan'];
const VALID_STATUS_PINJAMAN    = ['diajukan', 'ditinjau', 'disetujui_ketua', 'ditolak_bendahara', 'ditolak_ketua', 'dicairkan', 'selesai'];
const VALID_STATUS_ANGSURAN    = ['belum_bayar', 'pending', 'sebagian', 'lunas', 'terlambat'];
const VALID_STATUS_PENCAIRAN   = ['menunggu', 'dicairkan', 'gagal'];
const DANA_RISIKO_PERSEN       = 1; // 1% dari jumlah pinjaman

/**
 * Membuat objek error
 */
function makeError(file, sheet, row, field, message) {
  return { type: 'ERROR', file, sheet, row, field, message };
}

/**
 * Membuat objek warning
 */
function makeWarning(file, sheet, row, field, message) {
  return { type: 'WARNING', file, sheet, row, field, message };
}

/**
 * Validasi satu baris anggota lama (digunakan oleh Excel dan manual)
 * @param {object} row - data baris
 * @param {Set} seenNipNik - NIP/NIK yang sudah terlihat dalam batch ini (untuk deteksi duplikat)
 * @param {Set} seenNoAnggota - No anggota yang sudah terlihat dalam batch ini
 * @param {Set} existingNipNik - NIP/NIK yang sudah ada di database
 * @param {Set} existingNoAnggota - No anggota yang sudah ada di database
 * @param {number} rowIndex - nomor baris (1-based untuk user)
 * @param {string} [file='01_data_anggota.xlsx']
 * @returns {{ errors: object[], warnings: object[], data: object|null }}
 */
function validateAnggotaRow(row, seenNipNik, seenNoAnggota, existingNipNik, existingNoAnggota, rowIndex, file = '01_data_anggota.xlsx') {
  const errors   = [];
  const warnings = [];
  const sheet    = 'DATA_ANGGOTA';

  const nip_nik           = normalizeStr(row.nip_nik || row['NIP/NIK'] || row['nip_nik']);
  const no_anggota        = normalizeStr(row.no_anggota || row['No Anggota'] || row['no_anggota']);
  const nama_lengkap      = normalizeStr(row.nama_lengkap || row['Nama Lengkap'] || row['nama_lengkap']);
  const status_kepegawaian = normalizeStr(row.status_kepegawaian || row['Status Kepegawaian'] || row['status_kepegawaian']);
  const tanggal_bergabung = normalizeDate(row.tanggal_bergabung || row['Tanggal Bergabung'] || row['tanggal_bergabung']);

  // Optional
  const tempat_lahir    = normalizeStr(row.tempat_lahir     || row['Tempat Lahir']);
  const tanggal_lahir   = normalizeDate(row.tanggal_lahir   || row['Tanggal Lahir']);
  const alamat          = normalizeStr(row.alamat            || row['Alamat']);
  const no_hp           = normalizeStr(row.no_hp             || row['No HP'] || row['No. HP']);
  const unit_kerja      = normalizeStr(row.unit_kerja        || row['Unit Kerja']);
  const jabatan         = normalizeStr(row.jabatan           || row['Jabatan']);
  const pangkat_golongan= normalizeStr(row.pangkat_golongan  || row['Pangkat/Golongan'] || row['Pangkat Golongan']);
  const tanggal_keluar  = normalizeDate(row.tanggal_keluar   || row['Tanggal Keluar']);

  // === VALIDASI WAJIB ===
  if (!nip_nik) {
    errors.push(makeError(file, sheet, rowIndex, 'nip_nik', 'NIP/NIK wajib diisi dan tidak boleh kosong.'));
  } else {
    if (seenNipNik.has(nip_nik)) {
      errors.push(makeError(file, sheet, rowIndex, 'nip_nik', `NIP/NIK "${nip_nik}" duplikat dalam file Excel.`));
    } else {
      seenNipNik.add(nip_nik);
    }

    if (existingNipNik.has(nip_nik)) {
      errors.push(makeError(file, sheet, rowIndex, 'nip_nik', `NIP/NIK "${nip_nik}" sudah terdaftar di database.`));
    }
  }

  if (!no_anggota) {
    errors.push(makeError(file, sheet, rowIndex, 'no_anggota', 'Nomor Anggota wajib diisi untuk anggota lama.'));
  } else {
    if (seenNoAnggota.has(no_anggota)) {
      errors.push(makeError(file, sheet, rowIndex, 'no_anggota', `Nomor Anggota "${no_anggota}" duplikat dalam file Excel.`));
    } else {
      seenNoAnggota.add(no_anggota);
    }

    if (existingNoAnggota.has(no_anggota)) {
      errors.push(makeError(file, sheet, rowIndex, 'no_anggota', `Nomor Anggota "${no_anggota}" sudah terdaftar di database.`));
    }
  }

  if (!nama_lengkap) {
    errors.push(makeError(file, sheet, rowIndex, 'nama_lengkap', 'Nama Lengkap wajib diisi.'));
  }

  if (!status_kepegawaian) {
    errors.push(makeError(file, sheet, rowIndex, 'status_kepegawaian', 'Status Kepegawaian wajib diisi.'));
  } else if (!VALID_STATUS_KEPEGAWAIAN.includes(status_kepegawaian.toLowerCase())) {
    errors.push(makeError(file, sheet, rowIndex, 'status_kepegawaian', `Status Kepegawaian "${status_kepegawaian}" tidak valid. Gunakan: ${VALID_STATUS_KEPEGAWAIAN.join(', ')}.`));
  }

  if (!tanggal_bergabung) {
    errors.push(makeError(file, sheet, rowIndex, 'tanggal_bergabung', 'Tanggal Bergabung wajib diisi dan harus berupa tanggal valid (YYYY-MM-DD).'));
  } else if (isNaN(new Date(tanggal_bergabung).getTime())) {
    errors.push(makeError(file, sheet, rowIndex, 'tanggal_bergabung', `Format Tanggal Bergabung "${tanggal_bergabung}" tidak valid.`));
  }

  if (errors.length > 0) return { errors, warnings, data: null };

  return {
    errors,
    warnings,
    data: {
      nip_nik,
      no_anggota,
      nama_lengkap,
      status_kepegawaian: status_kepegawaian.toLowerCase(),
      tanggal_bergabung,
      tempat_lahir,
      tanggal_lahir,
      alamat,
      no_hp,
      unit_kerja,
      jabatan,
      pangkat_golongan,
      tanggal_keluar
    }
  };
}

/**
 * Validasi satu baris simpanan historis
 * @param {object} row
 * @param {Set} validNipNik - NIP/NIK yang valid dari file anggota
 * @param {Map} nipNikToPokokCount - track jumlah simpanan pokok per anggota
 * @param {Set} seenWajibPeriode - track duplikasi anggota+jenis+periode (nip+wajib+periode)
 * @param {number} rowIndex
 * @param {string} [file='02_histori_simpanan.xlsx']
 */
function validateSimpananRow(row, validNipNik, nipNikToPokokCount, seenWajibPeriode, rowIndex, file = '02_histori_simpanan.xlsx') {
  const errors   = [];
  const warnings = [];
  const sheet    = 'SIMPANAN';

  const nip_nik       = normalizeStr(row.nip_nik   || row['NIP/NIK'] || row['nip_nik']);
  const jenis         = normalizeStr(row.jenis      || row['Jenis'])?.toLowerCase();
  const periode       = normalizeStr(row.periode    || row['Periode']);
  const nominal       = normalizeNumber(row.nominal  || row['Nominal']);
  const due_date      = normalizeDate(row.due_date   || row['Due Date'] || row['Jatuh Tempo'] || row['due_date']);
  const tanggal_bayar = normalizeDate(row.tanggal_bayar || row['Tanggal Bayar'] || row['tanggal_bayar']);
  const status        = normalizeStr(row.status      || row['Status'])?.toLowerCase();
  const keterangan    = normalizeStr(row.keterangan  || row['Keterangan']);

  if (!nip_nik) {
    errors.push(makeError(file, sheet, rowIndex, 'nip_nik', 'NIP/NIK wajib diisi.'));
  } else if (validNipNik && !validNipNik.has(nip_nik)) {
    errors.push(makeError(file, sheet, rowIndex, 'nip_nik', `Anggota dengan NIP/NIK "${nip_nik}" tidak ditemukan.`));
  }

  if (!jenis) {
    errors.push(makeError(file, sheet, rowIndex, 'jenis', 'Jenis simpanan wajib diisi.'));
  } else if (!VALID_JENIS_SIMPANAN.includes(jenis)) {
    errors.push(makeError(file, sheet, rowIndex, 'jenis', `Jenis simpanan "${jenis}" tidak valid. Hanya: ${VALID_JENIS_SIMPANAN.join(', ')}.`));
  }

  if (nominal === null || isNaN(nominal) || nominal <= 0) {
    errors.push(makeError(file, sheet, rowIndex, 'nominal', 'Nominal simpanan wajib diisi dan harus lebih besar dari 0.'));
  }

  if (status && !VALID_STATUS_SIMPANAN.includes(status)) {
    errors.push(makeError(file, sheet, rowIndex, 'status', `Status simpanan "${status}" tidak valid. Gunakan: ${VALID_STATUS_SIMPANAN.join(', ')}.`));
  }

  if (errors.length === 0) {
    // Validasi jenis-spesifik
    if (jenis === 'wajib') {
      if (!periode) {
        errors.push(makeError(file, sheet, rowIndex, 'periode', 'Simpanan Wajib membutuhkan kolom periode (format: YYYY-MM).'));
      } else if (!/^\d{4}-\d{2}$/.test(periode)) {
        errors.push(makeError(file, sheet, rowIndex, 'periode', `Format periode "${periode}" tidak valid. Gunakan format YYYY-MM (contoh: 2024-01).`));
      } else if (nip_nik) {
        const wajibKey = `${nip_nik}|wajib|${periode}`;
        if (seenWajibPeriode.has(wajibKey)) {
          errors.push(makeError(file, sheet, rowIndex, 'periode', `Duplikat: Simpanan Wajib periode "${periode}" untuk NIP/NIK "${nip_nik}" sudah ada.`));
        } else {
          seenWajibPeriode.add(wajibKey);
        }
      }

      // BELUM_BAYAR boleh tanpa tanggal_bayar
      if (status === 'lunas' && !tanggal_bayar) {
        warnings.push(makeWarning(file, sheet, rowIndex, 'tanggal_bayar', 'Simpanan Wajib berstatus LUNAS tetapi tanggal_bayar tidak tersedia. Data dapat diterima untuk review Bendahara.'));
      }
    }

    if (jenis === 'pokok') {
      if (periode) {
        warnings.push(makeWarning(file, sheet, rowIndex, 'periode', 'Simpanan Pokok tidak memerlukan periode. Nilai periode akan diabaikan.'));
      }

      // Track: max 1 POKOK per anggota
      if (nip_nik) {
        const count = nipNikToPokokCount.get(nip_nik) || 0;
        if (count >= 1) {
          errors.push(makeError(file, sheet, rowIndex, 'jenis', `Anggota dengan NIP/NIK "${nip_nik}" sudah memiliki Simpanan Pokok.`));
        } else {
          nipNikToPokokCount.set(nip_nik, count + 1);
        }
      }
    }
  }

  if (errors.length > 0) return { errors, warnings, data: null };

  return {
    errors,
    warnings,
    data: {
      nip_nik,
      jenis,
      periode: jenis === 'pokok' ? null : periode,
      nominal,
      due_date,
      tanggal_bayar,
      status: status || 'belum_bayar',
      keterangan
    }
  };
}

/**
 * Validasi satu baris pinjaman historis
 * @param {object} row
 * @param {Set} validNipNik
 * @param {Set} seenNomorPinjaman
 * @param {Set} existingNomorPinjaman
 * @param {number} rowIndex
 * @param {string} [file='03_histori_pinjaman.xlsx']
 */
function validatePinjamanRow(row, validNipNik, seenNomorPinjaman, existingNomorPinjaman, rowIndex, file = '03_histori_pinjaman.xlsx') {
  const errors   = [];
  const warnings = [];
  const sheet    = 'PINJAMAN';

  const nip_nik              = normalizeStr(row.nip_nik            || row['NIP/NIK']);
  const nomor_pinjaman       = normalizeStr(row.nomor_pinjaman      || row['Nomor Pinjaman']);
  const jenis_pinjaman       = normalizeStr(row.jenis_pinjaman      || row['Jenis Pinjaman'])?.toLowerCase();
  const jumlah_pinjaman      = normalizeNumber(row.jumlah_pinjaman  || row['Jumlah Pinjaman']);
  const tenor                = normalizeNumber(row.tenor             || row['Tenor']);
  const tujuan               = normalizeStr(row.tujuan               || row['Tujuan']);
  const status               = normalizeStr(row.status               || row['Status'])?.toLowerCase();
  const tanggal_pengajuan    = normalizeDate(row.tanggal_pengajuan   || row['Tanggal Pengajuan']);
  const tanggal_persetujuan  = normalizeDate(row.tanggal_persetujuan || row['Tanggal Persetujuan']);
  const pinjaman_sebelumnya  = normalizeStr(row.pinjaman_sebelumnya  || row['Pinjaman Sebelumnya']);
  const sisa_pinjaman_lama   = normalizeNumber(row.sisa_pinjaman_lama|| row['Sisa Pinjaman Lama']) || 0;
  const dana_risiko          = normalizeNumber(row.dana_risiko        || row['Dana Risiko']) || 0;
  const jumlah_ditransfer    = normalizeNumber(row.jumlah_ditransfer  || row['Jumlah Ditransfer']);

  if (!nip_nik) {
    errors.push(makeError(file, sheet, rowIndex, 'nip_nik', 'NIP/NIK wajib diisi.'));
  } else if (validNipNik && !validNipNik.has(nip_nik)) {
    errors.push(makeError(file, sheet, rowIndex, 'nip_nik', `Anggota dengan NIP/NIK "${nip_nik}" tidak ditemukan.`));
  }

  if (!nomor_pinjaman) {
    errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', 'Nomor Pinjaman wajib diisi.'));
  } else {
    if (seenNomorPinjaman.has(nomor_pinjaman)) {
      errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', `Nomor Pinjaman "${nomor_pinjaman}" duplikat dalam file Excel.`));
    } else {
      seenNomorPinjaman.add(nomor_pinjaman);
    }
    if (existingNomorPinjaman && existingNomorPinjaman.has(nomor_pinjaman)) {
      errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', `Nomor Pinjaman "${nomor_pinjaman}" sudah ada di database.`));
    }
  }

  if (!jenis_pinjaman) {
    errors.push(makeError(file, sheet, rowIndex, 'jenis_pinjaman', 'Jenis Pinjaman wajib diisi.'));
  } else if (!VALID_JENIS_PINJAMAN.includes(jenis_pinjaman)) {
    errors.push(makeError(file, sheet, rowIndex, 'jenis_pinjaman', `Jenis Pinjaman "${jenis_pinjaman}" tidak valid. Gunakan: ${VALID_JENIS_PINJAMAN.join(', ')}.`));
  }

  if (jumlah_pinjaman === null || jumlah_pinjaman <= 0) {
    errors.push(makeError(file, sheet, rowIndex, 'jumlah_pinjaman', 'Jumlah Pinjaman wajib diisi dan harus lebih besar dari 0.'));
  }

  if (tenor === null || tenor <= 0 || !Number.isInteger(tenor)) {
    errors.push(makeError(file, sheet, rowIndex, 'tenor', 'Tenor wajib diisi dan harus bilangan bulat positif.'));
  }

  if (!tujuan) {
    errors.push(makeError(file, sheet, rowIndex, 'tujuan', 'Tujuan pinjaman wajib diisi.'));
  }

  if (!status) {
    errors.push(makeError(file, sheet, rowIndex, 'status', 'Status pinjaman wajib diisi.'));
  } else if (!VALID_STATUS_PINJAMAN.includes(status)) {
    errors.push(makeError(file, sheet, rowIndex, 'status', `Status pinjaman "${status}" tidak valid. Gunakan: ${VALID_STATUS_PINJAMAN.join(', ')}.`));
  }

  if (errors.length === 0) {
    // Validasi relasi jenis pinjaman
    if (jenis_pinjaman === 'pertama' && pinjaman_sebelumnya) {
      errors.push(makeError(file, sheet, rowIndex, 'pinjaman_sebelumnya', 'Pinjaman Pertama tidak boleh memiliki pinjaman_sebelumnya.'));
    }

    if (jenis_pinjaman === 'perpanjangan') {
      if (!pinjaman_sebelumnya) {
        errors.push(makeError(file, sheet, rowIndex, 'pinjaman_sebelumnya', 'Pinjaman Perpanjangan wajib mengisi nomor pinjaman sebelumnya.'));
      }

      // Validasi formula: jumlah_ditransfer = jumlah_pinjaman - sisa_pinjaman_lama - dana_risiko
      if (jumlah_pinjaman && jumlah_ditransfer !== null) {
        const expectedDanaRisiko = Math.round(jumlah_pinjaman * (DANA_RISIKO_PERSEN / 100) * 100) / 100;
        const expectedTransfer   = Math.round((jumlah_pinjaman - sisa_pinjaman_lama - dana_risiko) * 100) / 100;
        
        if (Math.abs(dana_risiko - expectedDanaRisiko) > 1) {
          warnings.push(makeWarning(file, sheet, rowIndex, 'dana_risiko',
            `Dana risiko ${dana_risiko} tidak sesuai formula 1% (expected: ${expectedDanaRisiko}). Perlu review Bendahara.`));
        }

        if (Math.abs(jumlah_ditransfer - expectedTransfer) > 1) {
          errors.push(makeError(file, sheet, rowIndex, 'jumlah_ditransfer',
            `Formula jumlah_ditransfer salah. Expected: ${jumlah_pinjaman} - ${sisa_pinjaman_lama} - ${dana_risiko} = ${expectedTransfer}. Actual: ${jumlah_ditransfer}.`));
        }
      }
    }
  }

  if (errors.length > 0) return { errors, warnings, data: null };

  return {
    errors,
    warnings,
    data: {
      nip_nik,
      nomor_pinjaman,
      jenis_pinjaman,
      jumlah_pinjaman,
      tenor,
      tujuan,
      status,
      tanggal_pengajuan,
      tanggal_persetujuan,
      pinjaman_sebelumnya, // nomor pinjaman (bukan ID), resolve di service
      sisa_pinjaman_lama,
      dana_risiko,
      jumlah_ditransfer
    }
  };
}

/**
 * Validasi satu baris angsuran historis
 * @param {object} row
 * @param {Set} validNomorPinjaman - nomor pinjaman valid dari file pinjaman + DB
 * @param {Map} nomorPinjamanToTenor - map nomor_pinjaman -> tenor
 * @param {Map} seenAngsuranKe - map nomor_pinjaman -> Set(angsuran_ke) untuk detect duplikat
 * @param {number} rowIndex
 * @param {string} [file='03_histori_pinjaman.xlsx']
 */
function validateAngsuranRow(row, validNomorPinjaman, nomorPinjamanToTenor, seenAngsuranKe, rowIndex, file = '03_histori_pinjaman.xlsx') {
  const errors   = [];
  const warnings = [];
  const sheet    = 'ANGSURAN';

  const nomor_pinjaman = normalizeStr(row.nomor_pinjaman || row['Nomor Pinjaman']);
  const angsuran_ke    = normalizeNumber(row.angsuran_ke   || row['Angsuran Ke']);
  const jumlah_pokok   = normalizeNumber(row.jumlah_pokok  || row['Jumlah Pokok']);
  const jumlah_jasa    = normalizeNumber(row.jumlah_jasa   || row['Jumlah Jasa']);
  const total_angsuran = normalizeNumber(row.total_angsuran|| row['Total Angsuran']);
  const jumlah_dibayar = normalizeNumber(row.jumlah_dibayar|| row['Jumlah Dibayar']) || 0;
  const jatuh_tempo    = normalizeDate(row.jatuh_tempo     || row['Jatuh Tempo']);
  const tanggal_bayar  = normalizeDate(row.tanggal_bayar   || row['Tanggal Bayar']);
  const status         = normalizeStr(row.status            || row['Status'])?.toLowerCase();
  const denda          = normalizeNumber(row.denda           || row['Denda']) || 0;
  const keterangan     = normalizeStr(row.keterangan         || row['Keterangan']);

  if (!nomor_pinjaman) {
    errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', 'Nomor Pinjaman wajib diisi.'));
  } else if (validNomorPinjaman && !validNomorPinjaman.has(nomor_pinjaman)) {
    errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', `Pinjaman dengan nomor "${nomor_pinjaman}" tidak ditemukan.`));
  }

  if (angsuran_ke === null || angsuran_ke <= 0) {
    errors.push(makeError(file, sheet, rowIndex, 'angsuran_ke', 'Angsuran Ke wajib diisi dan harus lebih besar dari 0.'));
  } else if (nomor_pinjaman) {
    // Cek tenor
    const tenor = nomorPinjamanToTenor && nomorPinjamanToTenor.get(nomor_pinjaman);
    if (tenor && angsuran_ke > tenor) {
      errors.push(makeError(file, sheet, rowIndex, 'angsuran_ke', `Angsuran ke-${angsuran_ke} melebihi tenor pinjaman (${tenor}).`));
    }

    // Cek duplikat angsuran_ke untuk nomor_pinjaman yang sama
    if (!seenAngsuranKe.has(nomor_pinjaman)) {
      seenAngsuranKe.set(nomor_pinjaman, new Set());
    }
    const keSet = seenAngsuranKe.get(nomor_pinjaman);
    if (keSet.has(angsuran_ke)) {
      errors.push(makeError(file, sheet, rowIndex, 'angsuran_ke', `Duplikat: Angsuran ke-${angsuran_ke} untuk pinjaman "${nomor_pinjaman}" sudah ada.`));
    } else {
      keSet.add(angsuran_ke);
    }
  }

  if (jumlah_pokok === null || jumlah_pokok < 0) {
    errors.push(makeError(file, sheet, rowIndex, 'jumlah_pokok', 'Jumlah Pokok wajib diisi dan tidak boleh negatif.'));
  }

  if (jumlah_jasa === null || jumlah_jasa < 0) {
    errors.push(makeError(file, sheet, rowIndex, 'jumlah_jasa', 'Jumlah Jasa wajib diisi dan tidak boleh negatif.'));
  }

  if (total_angsuran === null || total_angsuran <= 0) {
    errors.push(makeError(file, sheet, rowIndex, 'total_angsuran', 'Total Angsuran wajib diisi dan harus lebih besar dari 0.'));
  }

  if (!status) {
    errors.push(makeError(file, sheet, rowIndex, 'status', 'Status angsuran wajib diisi.'));
  } else if (!VALID_STATUS_ANGSURAN.includes(status)) {
    errors.push(makeError(file, sheet, rowIndex, 'status', `Status angsuran "${status}" tidak valid. Gunakan: ${VALID_STATUS_ANGSURAN.join(', ')}.`));
  }

  if (errors.length === 0) {
    // Validasi total_angsuran = jumlah_pokok + jumlah_jasa
    if (jumlah_pokok !== null && jumlah_jasa !== null && total_angsuran !== null) {
      const expectedTotal = Math.round((jumlah_pokok + jumlah_jasa) * 100) / 100;
      if (Math.abs(total_angsuran - expectedTotal) > 1) {
        errors.push(makeError(file, sheet, rowIndex, 'total_angsuran',
          `Total angsuran salah. jumlah_pokok (${jumlah_pokok}) + jumlah_jasa (${jumlah_jasa}) = ${expectedTotal}, bukan ${total_angsuran}.`));
      }
    }

    // Validasi jumlah_dibayar
    if (total_angsuran !== null) {
      if (jumlah_dibayar < 0) {
        errors.push(makeError(file, sheet, rowIndex, 'jumlah_dibayar', 'Jumlah Dibayar tidak boleh negatif.'));
      }
      if (jumlah_dibayar > total_angsuran) {
        errors.push(makeError(file, sheet, rowIndex, 'jumlah_dibayar', `Jumlah Dibayar (${jumlah_dibayar}) melebihi Total Angsuran (${total_angsuran}).`));
      }
    }

    // Konsistensi status vs jumlah_dibayar
    if (status === 'lunas') {
      if (!tanggal_bayar) {
        warnings.push(makeWarning(file, sheet, rowIndex, 'tanggal_bayar', 'Status LUNAS tetapi tanggal_bayar tidak tersedia. Data dapat diterima untuk review Bendahara.'));
      }
    }

    if (status === 'belum_bayar' && jumlah_dibayar > 0) {
      warnings.push(makeWarning(file, sheet, rowIndex, 'jumlah_dibayar', `Status BELUM_BAYAR tetapi jumlah_dibayar=${jumlah_dibayar}. Perlu review.`));
    }

    if (status === 'sebagian' && (jumlah_dibayar <= 0 || jumlah_dibayar >= total_angsuran)) {
      warnings.push(makeWarning(file, sheet, rowIndex, 'jumlah_dibayar', `Status SEBAGIAN tetapi jumlah_dibayar tidak konsisten (${jumlah_dibayar} dari ${total_angsuran}).`));
    }
  }

  if (errors.length > 0) return { errors, warnings, data: null };

  return {
    errors,
    warnings,
    data: {
      nomor_pinjaman,
      angsuran_ke: Math.round(angsuran_ke),
      jumlah_pokok,
      jumlah_jasa,
      total_angsuran,
      jumlah_dibayar,
      jatuh_tempo,
      tanggal_bayar,
      status,
      denda,
      keterangan
    }
  };
}

/**
 * Validasi satu baris pencairan historis
 * @param {object} row
 * @param {Set} validNomorPinjaman
 * @param {Set} seenPencairanPinjaman - track 1 pencairan per pinjaman
 * @param {number} rowIndex
 * @param {string} [file='03_histori_pinjaman.xlsx']
 */
function validatePencairanRow(row, validNomorPinjaman, seenPencairanPinjaman, rowIndex, file = '03_histori_pinjaman.xlsx') {
  const errors   = [];
  const warnings = [];
  const sheet    = 'PENCAIRAN';

  const nomor_pinjaman    = normalizeStr(row.nomor_pinjaman    || row['Nomor Pinjaman']);
  const tanggal_pencairan = normalizeDate(row.tanggal_pencairan || row['Tanggal Pencairan']);
  const jumlah_pencairan  = normalizeNumber(row.jumlah_pencairan || row['Jumlah Pencairan']);
  const bank_tujuan       = normalizeStr(row.bank_tujuan        || row['Bank Tujuan']);
  const no_rekening_tujuan= normalizeStr(row.no_rekening_tujuan || row['No Rekening Tujuan']);
  const status            = normalizeStr(row.status              || row['Status'])?.toLowerCase();
  const keterangan        = normalizeStr(row.keterangan          || row['Keterangan']);

  if (!nomor_pinjaman) {
    errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', 'Nomor Pinjaman wajib diisi.'));
  } else if (validNomorPinjaman && !validNomorPinjaman.has(nomor_pinjaman)) {
    errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', `Pinjaman "${nomor_pinjaman}" tidak ditemukan.`));
  } else {
    if (seenPencairanPinjaman.has(nomor_pinjaman)) {
      errors.push(makeError(file, sheet, rowIndex, 'nomor_pinjaman', `Duplikat: Sudah ada pencairan untuk pinjaman "${nomor_pinjaman}".`));
    } else {
      seenPencairanPinjaman.add(nomor_pinjaman);
    }
  }

  if (!tanggal_pencairan) {
    warnings.push(makeWarning(file, sheet, rowIndex, 'tanggal_pencairan', 'Tanggal Pencairan tidak tersedia. Histori pencairan akan tetap diimport.'));
  }

  if (jumlah_pencairan === null || jumlah_pencairan <= 0) {
    errors.push(makeError(file, sheet, rowIndex, 'jumlah_pencairan', 'Jumlah Pencairan wajib diisi dan harus lebih besar dari 0.'));
  }

  if (status && !VALID_STATUS_PENCAIRAN.includes(status)) {
    errors.push(makeError(file, sheet, rowIndex, 'status', `Status pencairan "${status}" tidak valid. Gunakan: ${VALID_STATUS_PENCAIRAN.join(', ')}.`));
  }

  if (errors.length > 0) return { errors, warnings, data: null };

  return {
    errors,
    warnings,
    data: {
      nomor_pinjaman,
      tanggal_pencairan,
      jumlah_pencairan,
      bank_tujuan,
      no_rekening_tujuan,
      status: status || 'dicairkan',
      keterangan
    }
  };
}

/**
 * Validasi seluruh dataset hasil parsing 3 file Excel
 * @param {object[]} dataAnggota
 * @param {object[]} dataSimpanan
 * @param {object[]} dataPinjaman
 * @param {object[]} dataAngsuran
 * @param {object[]} dataPencairan
 * @param {object} dbSets - { existingNipNik: Set, existingNoAnggota: Set, existingNomorPinjaman: Set }
 * @returns {{ errors: object[], warnings: object[], validData: object }}
 */
function validateAllData(dataAnggota, dataSimpanan, dataPinjaman, dataAngsuran, dataPencairan, dbSets = {}) {
  const allErrors   = [];
  const allWarnings = [];

  const seenNipNik         = new Set();
  const seenNoAnggota      = new Set();
  const validNipNik        = new Set();
  const nipNikToPokokCount = new Map();
  const seenWajibPeriode   = new Set();
  const seenNomorPinjaman  = new Set();
  const validNomorPinjaman = new Set();
  const nomorPinjamanToTenor = new Map();
  const seenAngsuranKe     = new Map();
  const seenPencairanPinjaman = new Set();

  const existingNipNik       = dbSets.existingNipNik       || new Set();
  const existingNoAnggota    = dbSets.existingNoAnggota    || new Set();
  const existingNomorPinjaman= dbSets.existingNomorPinjaman|| new Set();

  // Gabungkan nomor pinjaman existing (DB) dengan yang akan diimport
  existingNomorPinjaman.forEach(n => validNomorPinjaman.add(n));

  // === VALIDATE ANGGOTA ===
  const validAnggotaData = [];
  dataAnggota.forEach((row, i) => {
    const result = validateAnggotaRow(row, seenNipNik, seenNoAnggota, existingNipNik, existingNoAnggota, i + 2);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
    if (result.data) {
      validAnggotaData.push(result.data);
      validNipNik.add(result.data.nip_nik);
    }
  });

  // === VALIDATE SIMPANAN ===
  const validSimpananData = [];
  // Juga perlu cek NIP/NIK dari DB (anggota lama yang sudah ada sebelumnya)
  const allValidNipNik = new Set([...validNipNik, ...existingNipNik]);
  dataSimpanan.forEach((row, i) => {
    const result = validateSimpananRow(row, allValidNipNik, nipNikToPokokCount, seenWajibPeriode, i + 2);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
    if (result.data) validSimpananData.push(result.data);
  });

  // === VALIDATE PINJAMAN ===
  const validPinjamanData = [];
  dataPinjaman.forEach((row, i) => {
    const result = validatePinjamanRow(row, allValidNipNik, seenNomorPinjaman, existingNomorPinjaman, i + 2);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
    if (result.data) {
      validPinjamanData.push(result.data);
      validNomorPinjaman.add(result.data.nomor_pinjaman);
      if (result.data.tenor) {
        nomorPinjamanToTenor.set(result.data.nomor_pinjaman, result.data.tenor);
      }
    }
  });

  // Validasi pinjaman_sebelumnya reference (setelah semua pinjaman divalidasi)
  validPinjamanData.forEach((pinjaman, i) => {
    if (pinjaman.jenis_pinjaman === 'perpanjangan' && pinjaman.pinjaman_sebelumnya) {
      if (!validNomorPinjaman.has(pinjaman.pinjaman_sebelumnya)) {
        allErrors.push(makeError('03_histori_pinjaman.xlsx', 'PINJAMAN', i + 2, 'pinjaman_sebelumnya',
          `Pinjaman sebelumnya "${pinjaman.pinjaman_sebelumnya}" tidak ditemukan dalam file Excel maupun database.`));
      }
    }
  });

  // === VALIDATE ANGSURAN ===
  const validAngsuranData = [];
  dataAngsuran.forEach((row, i) => {
    const result = validateAngsuranRow(row, validNomorPinjaman, nomorPinjamanToTenor, seenAngsuranKe, i + 2);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
    if (result.data) validAngsuranData.push(result.data);
  });

  // === VALIDATE PENCAIRAN ===
  const validPencairanData = [];
  dataPencairan.forEach((row, i) => {
    const result = validatePencairanRow(row, validNomorPinjaman, seenPencairanPinjaman, i + 2);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
    if (result.data) validPencairanData.push(result.data);
  });

  return {
    errors: allErrors,
    warnings: allWarnings,
    validData: {
      anggota:  validAnggotaData,
      simpanan: validSimpananData,
      pinjaman: validPinjamanData,
      angsuran: validAngsuranData,
      pencairan: validPencairanData
    },
    summary: {
      totalAnggota:  dataAnggota.length,
      totalSimpanan: dataSimpanan.length,
      totalPinjaman: dataPinjaman.length,
      totalAngsuran: dataAngsuran.length,
      totalPencairan: dataPencairan.length,
      totalErrors:   allErrors.length,
      totalWarnings: allWarnings.length
    }
  };
}

module.exports = {
  validateAnggotaRow,
  validateSimpananRow,
  validatePinjamanRow,
  validateAngsuranRow,
  validatePencairanRow,
  validateAllData,
  makeError,
  makeWarning,
  VALID_STATUS_KEPEGAWAIAN,
  VALID_JENIS_SIMPANAN,
  VALID_JENIS_PINJAMAN,
  VALID_STATUS_ANGSURAN,
  VALID_STATUS_PINJAMAN,
  VALID_STATUS_PENCAIRAN
};
