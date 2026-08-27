const { SystemSettings, Notifikasi, sequelize } = require('../models');
const { createTransaction } = require('./midtransService');
const { sendNotificationEmail } = require('./emailService');
const pendaftaranRepository = require('../repositories/pendaftaranRepository');
const simpananRepository = require('../repositories/simpananRepository');
const transaksiRepository = require('../repositories/transaksiRepository');
const anggotaRepository = require('../repositories/anggotaRepository');
const userRepository = require('../repositories/userRepository');

class PendaftaranService {
  async bayarSimpananPokok(userId, userEmail) {
    const anggota = await anggotaRepository.findByUserId(userId);
    if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

    let simpanan = await simpananRepository.findPokokByAnggotaIdAndStatus(anggota.anggota_id, 'lunas');
    if (simpanan) throw new Error('BAD_REQUEST: Simpanan Pokok sudah dibayar lunas.');

    const setting = await SystemSettings.findOne({ where: { setting_key: 'simpanan_pokok' } });
    const nominal = setting ? parseFloat(setting.setting_value) : 500000;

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

  async approve(pendaftaranId, verifierId) {
    const transaction = await sequelize.transaction();
    try {
      const pendaftaran = await pendaftaranRepository.findByIdWithDetails(pendaftaranId, transaction);
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

      const simpananPokok = pendaftaran.anggota.simpanan?.[0];
      if (!simpananPokok) throw new Error('BAD_REQUEST: Simpanan Pokok belum dibayar lunas.');

      // Generate nomor anggota with deterministic format A000X
      const noAnggota = `A${String(pendaftaran.anggota.anggota_id).padStart(4, '0')}`;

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

      if (pendaftaran.anggota.user) {
        await userRepository.update(pendaftaran.anggota.user, {
          is_active: true
        }, transaction);
      }

      await transaction.commit();

      // Create notification
      await Notifikasi.create({
        user_id: pendaftaran.anggota.user.user_id,
        judul: 'Pendaftaran Disetujui',
        pesan: `Selamat! Pendaftaran Anda telah disetujui. Nomor anggota Anda: ${noAnggota}. Anda dapat login menggunakan NIP/NIK dan password Anda.`,
        tipe: 'pendaftaran',
        link: '/dashboard'
      });

      // Send email
      if (pendaftaran.anggota.user.email) {
        await sendNotificationEmail(
          pendaftaran.anggota.user.email,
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
