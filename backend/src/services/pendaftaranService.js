const { sequelize, User, Anggota, Simpanan } = require('../models');
const { Op } = require('sequelize');
const { createTransaction } = require('./midtransService');
const { sendNotificationEmail } = require('./emailService');
const pendaftaranRepository = require('../repositories/pendaftaranRepository');
const simpananRepository = require('../repositories/simpananRepository');
const transaksiRepository = require('../repositories/transaksiRepository');
const anggotaRepository = require('../repositories/anggotaRepository');
const userRepository = require('../repositories/userRepository');
const systemSettingsRepository = require('../repositories/systemSettingsRepository');
const notifikasiRepository = require('../repositories/notifikasiRepository');
const dokumenRepository = require('../repositories/dokumenRepository');

class PendaftaranService {
  async getStatus(userId) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data tidak ditemukan.');

    const setting = await systemSettingsRepository.findByKey('simpanan_pokok');
    const nominal_simpanan_pokok = setting ? parseFloat(setting.setting_value) : 100000;

    return {
      pendaftaran: anggota.pendaftaran,
      anggota,
      nominal_simpanan_pokok
    };
  }

  async submitForm(userId, data) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    const { 
      nama_lengkap, nip_nik, tempat_lahir, tanggal_lahir, jenis_kelamin, 
      alamat, no_hp, no_telepon, pangkat_golongan, unit_kerja, jabatan, status_kepegawaian 
    } = data;

    const anggotaUpdate = {};
    if (nama_lengkap !== undefined) anggotaUpdate.nama_lengkap = nama_lengkap;
    if (nip_nik !== undefined) anggotaUpdate.nip_nik = nip_nik;
    if (tempat_lahir !== undefined) anggotaUpdate.tempat_lahir = tempat_lahir;
    if (tanggal_lahir !== undefined) anggotaUpdate.tanggal_lahir = tanggal_lahir;
    if (jenis_kelamin !== undefined) anggotaUpdate.jenis_kelamin = jenis_kelamin;
    if (alamat !== undefined) anggotaUpdate.alamat = alamat;
    if (no_hp !== undefined || no_telepon !== undefined) anggotaUpdate.no_hp = no_hp || no_telepon;
    if (pangkat_golongan !== undefined) anggotaUpdate.pangkat_golongan = pangkat_golongan;
    if (unit_kerja !== undefined) anggotaUpdate.unit_kerja = unit_kerja;
    if (jabatan !== undefined) anggotaUpdate.jabatan = jabatan;
    if (status_kepegawaian !== undefined) anggotaUpdate.status_kepegawaian = status_kepegawaian;

    await anggotaRepository.update(anggota, anggotaUpdate);

    const pendaftaran = await pendaftaranRepository.findByAnggotaId(anggota.anggota_id);
    if (pendaftaran) {
      const pendaftaranUpdate = {};
      if (nama_lengkap !== undefined) pendaftaranUpdate.nama_lengkap = nama_lengkap;
      if (nip_nik !== undefined) pendaftaranUpdate.nip_nik = nip_nik;
      if (tempat_lahir !== undefined) pendaftaranUpdate.tempat_lahir = tempat_lahir;
      if (tanggal_lahir !== undefined) pendaftaranUpdate.tanggal_lahir = tanggal_lahir;
      if (jenis_kelamin !== undefined) pendaftaranUpdate.jenis_kelamin = jenis_kelamin;
      if (alamat !== undefined) pendaftaranUpdate.alamat = alamat;
      if (no_hp !== undefined || no_telepon !== undefined) pendaftaranUpdate.no_hp = no_hp || no_telepon;
      if (pangkat_golongan !== undefined) pendaftaranUpdate.pangkat_golongan = pangkat_golongan;
      if (unit_kerja !== undefined) pendaftaranUpdate.unit_kerja = unit_kerja;
      if (jabatan !== undefined) pendaftaranUpdate.jabatan = jabatan;
      if (status_kepegawaian !== undefined) pendaftaranUpdate.status_kepegawaian = status_kepegawaian;

      if (pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
        const simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'lunas');
        const newStatus = simpanan ? 'menunggu_verifikasi' : 'menunggu_pembayaran';
        pendaftaranUpdate.status_pendaftaran = newStatus;
        pendaftaranUpdate.submitted_at = new Date();
      }

      await pendaftaranRepository.update(pendaftaran, pendaftaranUpdate);
    }

    return anggota;
  }

  async uploadDokumen(userId, files, body = {}) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    const pendaftaran = await pendaftaranRepository.findByAnggotaId(anggota.anggota_id);
    if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

    const updateData = {};
    if (files) {
      if (files.dokumen_ktp) updateData.dokumen_ktp = files.dokumen_ktp[0].filename;
      if (files.dokumen_sk_kerja) updateData.dokumen_sk_kerja = files.dokumen_sk_kerja[0].filename;
      if (files.dokumen_pendukung) updateData.dokumen_pendukung = files.dokumen_pendukung[0].filename;
    }

    let dokumen = await dokumenRepository.findByPendaftaranId(pendaftaran.pendaftaran_id);
    if (!dokumen) dokumen = await dokumenRepository.create({ pendaftaran_id: pendaftaran.pendaftaran_id });
    
    const docUpdate = {};
    if (updateData.dokumen_ktp) docUpdate.foto_ktp = updateData.dokumen_ktp;
    if (updateData.dokumen_sk_kerja) docUpdate.dokumen_sk_kerja = updateData.dokumen_sk_kerja; 
    if (updateData.dokumen_pendukung) docUpdate.dokumen_pendukung = updateData.dokumen_pendukung;
    
    if (body.tanda_tangan) {
      docUpdate.tanda_tangan = body.tanda_tangan;
    }
    
    await dokumenRepository.update(dokumen, docUpdate);

    if (pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
      const simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'lunas');
      const newStatus = simpanan ? 'menunggu_verifikasi' : 'menunggu_pembayaran';
      await pendaftaranRepository.update(pendaftaran, { 
        status_pendaftaran: newStatus,
        submitted_at: new Date()
      });
    }

    return pendaftaran;
  }

  async bayarSimpananPokok(userId, userEmail) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    let simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'lunas');
    if (simpanan) throw new Error('BAD_REQUEST: Simpanan Pokok sudah dibayar lunas.');

    const setting = await systemSettingsRepository.findByKey('simpanan_pokok');
    const nominal = setting ? parseFloat(setting.setting_value) : 100000;

    simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'pending');
    if (!simpanan) {
      simpanan = await simpananRepository.create({
        anggota_id: anggota.anggota_id,
        jenis: 'pokok',
        jumlah: nominal,
        status: 'pending'
      });
    }

    const orderId = `SIMPKOK-${anggota.anggota_id}-${Date.now()}`;

    const itemDetails = [{
      id: `simpanan-pokok-${anggota.anggota_id}`,
      price: nominal,
      quantity: 1,
      name: 'Simpanan Pokok'
    }];

    const customerDetails = {
      first_name: anggota.nama_lengkap || 'Calon Anggota',
      email: userEmail
    };

    const midtransResult = await createTransaction(orderId, nominal, itemDetails, customerDetails);

    await transaksiRepository.create({
      user_id: userId,
      simpanan_id: simpanan.simpanan_id,
      tipe: 'simpanan_pokok',
      jumlah: nominal,
      midtrans_order_id: orderId,
      snap_token: midtransResult.token,
      redirect_url: midtransResult.redirect_url,
      status: 'pending'
    });

    return {
      snapToken: midtransResult.token,
      redirectUrl: midtransResult.redirect_url,
      orderId
    };
  }

  async getCalonAnggota(status, search) {
    const where = {};
    if (status) {
      where.status_pendaftaran = status;
    } else {
      where.status_pendaftaran = { [Op.notIn]: ['disetujui'] };
    }

    const include = [{
      model: Anggota,
      as: 'anggota',
      where: { status_keanggotaan: 'menunggu_pembayaran' }, 
      include: [{ model: User, as: 'user', attributes: ['email'] }]
    }];

    if (search) {
      include[0].where = {
        [Op.or]: [
          { nama_lengkap: { [Op.like]: `%${search}%` } },
          { nip_nik: { [Op.like]: `%${search}%` } }
        ]
      };
    }

    return await pendaftaranRepository.findAll({
      where,
      include,
      order: [['created_at', 'DESC']]
    });
  }

  async getDetailCalonAnggota(pendaftaranId) {
    const pendaftaran = await pendaftaranRepository.findByIdWithDetails(pendaftaranId);
    if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');
    return pendaftaran;
  }

  async mintaPerbaikan(pendaftaranId, catatan) {
    if (!catatan || !String(catatan).trim()) {
      throw new Error('VALIDATION_ERROR: Catatan perbaikan wajib diisi.');
    }
    const pendaftaran = await pendaftaranRepository.findByIdWithDetails(pendaftaranId);
    if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

    const cleanCatatan = String(catatan).trim();
    await pendaftaranRepository.update(pendaftaran, {
      status_pendaftaran: 'perlu_perbaikan',
      catatan_verifikasi: cleanCatatan
    });

    const user = pendaftaran.anggota.user;
    if (user) {
      await notifikasiRepository.create({
        user_id: user.user_id,
        judul: 'Perbaikan Data Diperlukan',
        pesan: `Bendahara meminta perbaikan data pendaftaran Anda. Catatan: ${catatan}`,
        tipe: 'pendaftaran',
        link: '/pendaftaran/status'
      });

      if (user.email) {
        await sendNotificationEmail(
          user.email,
          'Perbaikan Data Pendaftaran',
          `<p>Data pendaftaran Anda memerlukan perbaikan.</p><p><strong>Catatan:</strong> ${catatan}</p>`
        );
      }
    }
  }

  async approve(pendaftaranId, verifierId) {
    const transaction = await sequelize.transaction();
    try {
      const pendaftaran = await pendaftaranRepository.findByIdWithDetails(pendaftaranId, transaction);
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

      const user = pendaftaran.anggota?.user;
      if (!user) throw new Error('BAD_REQUEST: Data user tidak ditemukan.');

      // 1. Pastikan Simpanan Pokok lunas
      const simpananPokok = await simpananRepository.findPokokByAnggotaIdAndStatus(pendaftaran.anggota.anggota_id, 'lunas', transaction);
      if (!simpananPokok) throw new Error('BAD_REQUEST: Simpanan Pokok belum dibayar lunas.');

      // 2. Pastikan kelengkapan dokumen wajib (KTP, SK Kerja, dan Tanda Tangan) tersedia
      const dokumen = await dokumenRepository.findByPendaftaranId(pendaftaran.pendaftaran_id, transaction);
      if (!dokumen || !dokumen.foto_ktp || !dokumen.dokumen_sk_kerja || !dokumen.tanda_tangan) {
        throw new Error('BAD_REQUEST: Dokumen wajib (KTP, SK Kerja, dan Tanda Tangan) belum lengkap.');
      }

      // 3. Generate nomor anggota with deterministic format A + anggota_id padded 4 digit
      const noAnggota = `A${String(pendaftaran.anggota.anggota_id).padStart(4, '0')}`;
      
      const existingAnggota = await anggotaRepository.findByNoAnggota(noAnggota, transaction);
      if (existingAnggota && existingAnggota.anggota_id !== pendaftaran.anggota.anggota_id) {
         throw new Error('CONFLICT: Nomor anggota sudah digunakan.');
      }

      await pendaftaranRepository.update(pendaftaran, {
        status_pendaftaran: 'disetujui',
        diverifikasi_oleh: verifierId,
        tanggal_verifikasi: new Date()
      }, transaction);

      await anggotaRepository.update(pendaftaran.anggota, {
        no_anggota: noAnggota,
        status_keanggotaan: 'aktif',
        tanggal_bergabung: new Date()
      }, transaction);

      await userRepository.update(user, {
        is_active: true
      }, transaction);

      await transaction.commit();

      // Eksekusi Side Effects (Notifikasi & Email) diluar transaction agar tidak menghalangi proses database jika SMTP error
      await notifikasiRepository.create({
        user_id: user.user_id,
        judul: 'Pendaftaran Disetujui',
        pesan: `Selamat! Pendaftaran Anda telah disetujui. Nomor anggota Anda: ${noAnggota}. Anda dapat login menggunakan NIP/NIK dan password Anda.`,
        tipe: 'pendaftaran',
        link: '/dashboard'
      });

      if (user.email) {
        await sendNotificationEmail(
          user.email,
          'Pendaftaran Keanggotaan Disetujui',
          `<p>Selamat! Pendaftaran keanggotaan Anda telah disetujui.</p><p><strong>Nomor Anggota:</strong> ${noAnggota}</p><p>Silakan login menggunakan NIP/NIK dan password yang Anda buat saat pendaftaran.</p>`
        );
      }

      return noAnggota;
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      throw error;
    }
  }
}

module.exports = new PendaftaranService();
