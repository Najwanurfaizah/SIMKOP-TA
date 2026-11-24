const { sequelize, User, Anggota, Simpanan, Pendaftaran, Transaksi } = require('../models');
const { Op } = require('sequelize');
const { createTransaction } = require('./midtransService');
const { coreApi } = require('../config/midtrans');
const { sendNotificationEmail, sendTrackingLinkEmail } = require('./emailService');
const tokenService = require('./tokenService');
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

  async requestTrackingAccess(identifier) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) {
      return { message: 'Jika data pendaftaran ditemukan, tautan pelacakan telah dikirimkan ke email terdaftar Anda.' };
    }

    try {
      const pendaftaran = await pendaftaranRepository.findByIdentifier(cleanId);
      if (pendaftaran) {
        const rawToken = tokenService.generateRandomToken();
        const tokenHash = tokenService.hashToken(rawToken);
        const expiresAt = tokenService.generateVerificationExpiresAt();

        await pendaftaranRepository.update(pendaftaran, {
          tracking_token_hash: tokenHash,
          tracking_token_expires_at: expiresAt
        });

        const recipientEmail = pendaftaran.anggota?.user?.email;
        if (recipientEmail) {
          await sendTrackingLinkEmail(recipientEmail, rawToken, pendaftaran.nama_lengkap);
        }
      }
    } catch (err) {
      console.error('Request tracking error:', err);
    }

    return { message: 'Jika data pendaftaran ditemukan, tautan pelacakan telah dikirimkan ke email terdaftar Anda.' };
  }

  async getTrackingStatus(rawToken) {
    if (!rawToken) {
      throw new Error('NOT_FOUND: Token pelacakan tidak valid.');
    }

    const tokenHash = tokenService.hashToken(rawToken);
    const pendaftaran = await pendaftaranRepository.findByTrackingTokenHash(tokenHash);

    if (!pendaftaran) {
      throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa. Silakan minta tautan pelacakan baru.');
    }

    const anggotaId = pendaftaran.anggota_id;
    let simpananPokok = await simpananRepository.findPokokByAnggotaIdAndStatus(anggotaId, 'lunas');
    let pendingSimpanan = null;
    let latestTransaksi = null;

    if (!simpananPokok) {
      pendingSimpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggotaId, 'pending');
      if (pendingSimpanan) {
        latestTransaksi = await Transaksi.findOne({
          where: { simpanan_id: pendingSimpanan.simpanan_id, tipe: 'simpanan_pokok' },
          order: [['created_at', 'DESC']]
        });

        // If there is an active pending transaction, check actual status with Midtrans
        if (latestTransaksi && latestTransaksi.status === 'pending') {
          try {
            const midtransStatus = await coreApi.transaction.status(latestTransaksi.midtrans_order_id);
            const { processPaymentStatus } = require('../controllers/pembayaranController');
            await processPaymentStatus({
              order_id: midtransStatus.order_id,
              transaction_id: midtransStatus.transaction_id,
              transaction_status: midtransStatus.transaction_status,
              payment_type: midtransStatus.payment_type,
              fraud_status: midtransStatus.fraud_status,
              status_code: midtransStatus.status_code,
              gross_amount: midtransStatus.gross_amount
            });

            // Re-check simpanan pokok after sync
            simpananPokok = await simpananRepository.findPokokByAnggotaIdAndStatus(anggotaId, 'lunas');
            if (simpananPokok) {
              pendingSimpanan = null;
            }
          } catch (syncErr) {
            // Midtrans 404 or network issue - retain current DB status
          }
        }
      }
    }

    const setting = await systemSettingsRepository.findByKey('simpanan_pokok');
    const nominal = setting ? parseFloat(setting.setting_value) : 100000;

    // Secure sanitization: strictly scope to owner, omit passwords, tokens, raw docs
    return {
      status_pendaftaran: pendaftaran.status_pendaftaran,
      catatan_verifikasi: pendaftaran.catatan_verifikasi,
      pendaftaran: {
        pendaftaran_id: pendaftaran.pendaftaran_id,
        nama_lengkap: pendaftaran.nama_lengkap,
        nip_nik: pendaftaran.nip_nik,
        jenis_kelamin: pendaftaran.jenis_kelamin,
        tempat_lahir: pendaftaran.tempat_lahir,
        tanggal_lahir: pendaftaran.tanggal_lahir,
        status_kepegawaian: pendaftaran.status_kepegawaian,
        unit_kerja: pendaftaran.unit_kerja,
        jabatan: pendaftaran.jabatan,
        pangkat_golongan: pendaftaran.pangkat_golongan,
        alamat: pendaftaran.alamat,
        no_hp: pendaftaran.no_hp,
        submitted_at: pendaftaran.submitted_at,
        tanggal_verifikasi: pendaftaran.tanggal_verifikasi
      },
      simpanan_pokok: {
        status: simpananPokok ? 'lunas' : (pendingSimpanan ? 'pending' : 'menunggu_pembayaran'),
        nominal,
        order_id: latestTransaksi ? latestTransaksi.midtrans_order_id : null,
        snap_token: latestTransaksi ? latestTransaksi.snap_token : null,
        paid_at: simpananPokok ? simpananPokok.tanggal_pembayaran : null
      },
      dokumen_status: {
        ktp: Boolean(pendaftaran.dokumen?.foto_ktp),
        sk_kerja: Boolean(pendaftaran.dokumen?.dokumen_sk_kerja),
        tanda_tangan: Boolean(pendaftaran.dokumen?.tanda_tangan),
        pendukung: Boolean(pendaftaran.dokumen?.dokumen_pendukung)
      }
    };
  }

  async _processBayarSimpananPokok({ anggota, userEmail, userId, pendaftaran }) {
    // 1. Check if already settled
    let simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'lunas');
    if (simpanan) {
      throw new Error('BAD_REQUEST: Simpanan Pokok sudah dibayar lunas.');
    }

    const setting = await systemSettingsRepository.findByKey('simpanan_pokok');
    const nominal = setting ? parseFloat(setting.setting_value) : 100000;

    // 2. Find or create pending simpanan record
    simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'pending');
    if (!simpanan) {
      simpanan = await simpananRepository.create({
        anggota_id: anggota.anggota_id,
        jenis: 'pokok',
        jumlah: nominal,
        status: 'pending'
      });
    }

    // 3. Check existing pending Transaksi
    const existingTransaksi = await Transaksi.findOne({
      where: {
        simpanan_id: simpanan.simpanan_id,
        tipe: 'simpanan_pokok'
      },
      order: [['created_at', 'DESC']]
    });

    if (existingTransaksi) {
      if (existingTransaksi.status === 'settlement') {
        throw new Error('BAD_REQUEST: Simpanan Pokok sudah dibayar lunas.');
      }

      if (existingTransaksi.status === 'pending') {
        let midtransStatus = null;
        try {
          midtransStatus = await coreApi.transaction.status(existingTransaksi.midtrans_order_id);
        } catch (err) {
          // Midtrans returns 404 if the user hasn't selected a payment channel in Snap yet
        }

        if (midtransStatus) {
          if (midtransStatus.transaction_status === 'settlement' || midtransStatus.transaction_status === 'capture') {
            const { processPaymentStatus } = require('../controllers/pembayaranController');
            await processPaymentStatus({
              order_id: midtransStatus.order_id,
              transaction_id: midtransStatus.transaction_id,
              transaction_status: midtransStatus.transaction_status,
              payment_type: midtransStatus.payment_type,
              fraud_status: midtransStatus.fraud_status,
              status_code: midtransStatus.status_code,
              gross_amount: midtransStatus.gross_amount
            });
            throw new Error('BAD_REQUEST: Simpanan Pokok sudah dibayar lunas.');
          }

          if (midtransStatus.transaction_status === 'pending') {
            // Re-use active snap token
            return {
              snapToken: existingTransaksi.snap_token,
              redirectUrl: existingTransaksi.redirect_url,
              orderId: existingTransaksi.midtrans_order_id,
              status: 'pending'
            };
          }

          if (['expire', 'cancel', 'deny'].includes(midtransStatus.transaction_status)) {
            await existingTransaksi.update({ status: midtransStatus.transaction_status });
            // Continue below to generate a fresh transaction
          }
        } else {
          // Check age: snap tokens are valid for 24 hours
          const ageMs = Date.now() - new Date(existingTransaksi.created_at).getTime();
          if (ageMs < 24 * 60 * 60 * 1000 && existingTransaksi.snap_token) {
            return {
              snapToken: existingTransaksi.snap_token,
              redirectUrl: existingTransaksi.redirect_url,
              orderId: existingTransaksi.midtrans_order_id,
              status: 'pending'
            };
          }
          await existingTransaksi.update({ status: 'expire' });
        }
      }
    }

    // 4. Create new Midtrans transaction with deterministic order ID format
    const orderId = `SIMPKOK-${anggota.anggota_id}-${Date.now()}`;
    const itemDetails = [{
      id: `simpanan-pokok-${anggota.anggota_id}`,
      price: nominal,
      quantity: 1,
      name: 'Simpanan Pokok'
    }];

    const customerDetails = {
      first_name: anggota.nama_lengkap || 'Calon Anggota',
      email: userEmail || 'calon@simkop.com'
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
      orderId,
      status: 'pending'
    };
  }

  async bayarSimpananPokok(userId, userEmail) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    return await this._processBayarSimpananPokok({
      anggota,
      userEmail,
      userId
    });
  }

  async bayarPokokViaToken(rawToken) {
    if (!rawToken) throw new Error('NOT_FOUND: Token pelacakan tidak valid.');

    const tokenHash = tokenService.hashToken(rawToken);
    const pendaftaran = await pendaftaranRepository.findByTrackingTokenHash(tokenHash);

    if (!pendaftaran) {
      throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa. Silakan minta tautan baru.');
    }

    const anggota = pendaftaran.anggota;
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    const user = anggota.user;
    return await this._processBayarSimpananPokok({
      anggota,
      userEmail: user?.email,
      userId: pendaftaran.user_id,
      pendaftaran
    });
  }

  async syncTrackingPayment(rawToken, orderId) {
    if (!rawToken) throw new Error('NOT_FOUND: Token pelacakan tidak valid.');
    if (!orderId) throw new Error('BAD_REQUEST: Order ID dibutuhkan.');

    const tokenHash = tokenService.hashToken(rawToken);
    const pendaftaran = await pendaftaranRepository.findByTrackingTokenHash(tokenHash);

    if (!pendaftaran) {
      throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa.');
    }

    // Verify orderId matches this user's registration
    const transaksi = await Transaksi.findOne({
      where: {
        midtrans_order_id: orderId,
        user_id: pendaftaran.user_id,
        tipe: 'simpanan_pokok'
      }
    });

    if (!transaksi) {
      throw new Error('FORBIDDEN: Transaksi tidak cocok dengan data pendaftaran ini.');
    }

    const midtransStatus = await coreApi.transaction.status(orderId);
    const { processPaymentStatus } = require('../controllers/pembayaranController');
    await processPaymentStatus({
      order_id: midtransStatus.order_id,
      transaction_id: midtransStatus.transaction_id,
      transaction_status: midtransStatus.transaction_status,
      payment_type: midtransStatus.payment_type,
      fraud_status: midtransStatus.fraud_status,
      status_code: midtransStatus.status_code,
      gross_amount: midtransStatus.gross_amount
    });

    return {
      message: 'Sinkronisasi status berhasil.',
      transaction_status: midtransStatus.transaction_status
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
