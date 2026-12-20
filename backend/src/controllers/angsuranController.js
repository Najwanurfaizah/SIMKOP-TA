const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { Angsuran, Pinjaman, Anggota, User, Notifikasi, sequelize } = require('../models');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class AngsuranController extends BaseController {
  #emailAdapter;
  #activityLogHelper;

  constructor({
    emailAdapter = defaultEmailAdapter,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#emailAdapter = emailAdapter;
    this.#activityLogHelper = activityLogHelper;
    this.getJadwal = this.getJadwal.bind(this);
    this.bayarAngsuran = this.bayarAngsuran.bind(this);
    this.getRiwayat = this.getRiwayat.bind(this);
    this.getMonitoring = this.getMonitoring.bind(this);
    this.catatPembayaranManual = this.catatPembayaranManual.bind(this);
    this.bulkUpdateAngsuran = this.bulkUpdateAngsuran.bind(this);
  }

  #normalizePaymentType(paymentType, defaultType) {
    const validPaymentTypes = ['potongan_gaji', 'setoran_tunai', 'transfer_manual'];
    const normalizedType = paymentType === 'manual_tunai' ? 'setoran_tunai' : paymentType;
    return (normalizedType && validPaymentTypes.includes(normalizedType)) ? normalizedType : defaultType;
  }

  async getJadwal(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { angsuran: [] });
      }

      const { pinjaman_id } = req.query;
      const where = { anggota_id: anggota.anggota_id };
      if (pinjaman_id) where.pinjaman_id = pinjaman_id;

      const angsuran = await Angsuran.findAll({
        where,
        include: [
          { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman', 'jumlah_pinjaman'] }
        ],
        order: [['angsuran_ke', 'ASC'], ['jatuh_tempo', 'ASC']]
      });

      return this._sendSuccess(res, { angsuran });
    } catch (error) {
      console.error('Get jadwal error:', error);
      return this._sendError(res, error);
    }
  }

  async bayarAngsuran(req, res) {
    return this._sendSuccess(res, {
      message: 'Pembayaran angsuran mandiri via Midtrans tidak aktif. Pembayaran angsuran dicatat langsung oleh Bendahara melalui potongan gaji, setoran tunai, atau transfer manual.'
    }, 403);
  }

  async getRiwayat(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { angsuran: [] });
      }

      const angsuran = await Angsuran.findAll({
        where: { anggota_id: anggota.anggota_id, status: 'lunas' },
        include: [
          { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] }
        ],
        order: [['tanggal_bayar', 'DESC']]
      });

      return this._sendSuccess(res, { angsuran });
    } catch (error) {
      console.error('Get riwayat error:', error);
      return this._sendError(res, error);
    }
  }

  async getMonitoring(req, res) {
    try {
      const { status, search, page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      const where = {};
      if (status) where.status = status;

      const include = [
        {
          model: Pinjaman,
          as: 'pinjaman',
          attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'tenor', 'status', 'jenis_pinjaman']
        },
        {
          model: Anggota,
          as: 'anggota_angsuran',
          attributes: ['anggota_id', 'nama_lengkap', 'no_anggota']
        }
      ];

      if (search) {
        include[1].where = {
          [Op.or]: [
            { nama_lengkap: { [Op.like]: `%${search}%` } },
            { no_anggota: { [Op.like]: `%${search}%` } }
          ]
        };
      }

      const { count, rows } = await Angsuran.findAndCountAll({
        where,
        include,
        order: [['jatuh_tempo', 'ASC']],
        limit: parseInt(limit),
        offset
      });

      return this._sendSuccess(res, {
        angsuran: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get monitoring error:', error);
      return this._sendError(res, error);
    }
  }

  async catatPembayaranManual(req, res) {
    const angsuranId = req.params.id || req.body.angsuran_id;
    if (!angsuranId) {
      return this._sendSuccess(res, { message: 'ID angsuran wajib disertakan.' }, 400);
    }

    const { jumlah, payment_type, tanggal_bayar, keterangan } = req.body;

    try {
      const angsuran = await Angsuran.findByPk(angsuranId, {
        include: [
          { model: Pinjaman, as: 'pinjaman' },
          {
            model: Anggota,
            as: 'anggota_angsuran',
            attributes: ['anggota_id', 'user_id', 'nama_lengkap'],
            include: [{ model: User, as: 'user', attributes: ['user_id', 'email'] }]
          }
        ]
      });

      if (!angsuran) {
        return this._sendSuccess(res, { message: 'Data angsuran tidak ditemukan.' }, 404);
      }

      if (angsuran.isLunas()) {
        return this._sendSuccess(res, { message: 'Angsuran sudah lunas, tidak dapat menerima pembayaran lagi.' }, 400);
      }

      const totalAngsuran = parseFloat(angsuran.total_angsuran);
      const sudahDibayar = parseFloat(angsuran.jumlah_dibayar || 0);
      const sisaKewajiban = Math.max(0, Math.round((totalAngsuran - sudahDibayar) * 100) / 100);
      const nominalBayar = jumlah !== undefined && jumlah !== null ? parseFloat(jumlah) : sisaKewajiban;

      if (isNaN(nominalBayar) || nominalBayar <= 0) {
        return this._sendSuccess(res, { message: 'Jumlah pembayaran harus lebih besar dari 0.' }, 400);
      }

      if (nominalBayar > sisaKewajiban) {
        return this._sendSuccess(res, {
          message: `Jumlah pembayaran (Rp ${nominalBayar.toLocaleString('id-ID')}) melebihi sisa kewajiban angsuran (Rp ${sisaKewajiban.toLocaleString('id-ID')}).`
        }, 400);
      }

      const payType = this.#normalizePaymentType(payment_type, 'setoran_tunai');
      const t = await sequelize.transaction();

      try {
        const now = tanggal_bayar ? new Date(tanggal_bayar) : new Date();
        const totalDibayarBaru = Math.round((sudahDibayar + nominalBayar) * 100) / 100;
        const isLunas = totalDibayarBaru >= totalAngsuran;
        const newStatus = isLunas ? 'lunas' : 'sebagian';

        const defaultKeterangan = isLunas
          ? (payType === 'potongan_gaji' ? 'Lunas melalui potongan gaji' : `Lunas melalui ${payType.replace(/_/g, ' ')}`)
          : `Dibayar sebagian (${payType.replace(/_/g, ' ')})`;

        const finalKeterangan = (keterangan && keterangan.trim()) ? keterangan.trim() : defaultKeterangan;

        await angsuran.update({
          jumlah_dibayar: totalDibayarBaru,
          status: newStatus,
          tanggal_bayar: now,
          metode_pembayaran: payType,
          keterangan: finalKeterangan
        }, { transaction: t });

        let pinjamanStatusUpdated = false;
        if (isLunas && angsuran.pinjaman_id) {
          const sisaBelumLunas = await Angsuran.count({
            where: {
              pinjaman_id: angsuran.pinjaman_id,
              angsuran_id: { [Op.ne]: angsuran.angsuran_id },
              status: { [Op.ne]: 'lunas' }
            },
            transaction: t
          });

          if (sisaBelumLunas === 0) {
            await Pinjaman.update(
              { status: 'selesai' },
              { where: { pinjaman_id: angsuran.pinjaman_id }, transaction: t }
            );
            pinjamanStatusUpdated = true;
          }
        }

        await t.commit();

        const memberUserId = angsuran.anggota_angsuran?.user_id || angsuran.anggota_angsuran?.user?.user_id;
        const nominalFmt = nominalBayar.toLocaleString('id-ID');
        const sisaBaru = Math.max(0, Math.round((totalAngsuran - totalDibayarBaru) * 100) / 100);

        if (memberUserId) {
          await Notifikasi.create({
            user_id: memberUserId,
            judul: `Pembayaran Angsuran Dicatat (${isLunas ? 'Lunas' : 'Sebagian'})`,
            pesan: `Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar Rp ${nominalFmt} telah dicatat oleh Bendahara melalui ${payType.replace(/_/g, ' ')}. Sisa tagihan: Rp ${sisaBaru.toLocaleString('id-ID')}.`,
            tipe: 'pembayaran',
            link: `/pinjaman/${angsuran.pinjaman_id}`
          }).catch(err => console.error('Notifikasi DB error:', err.message));

          const memberEmail = angsuran.anggota_angsuran?.user?.email;
          if (memberEmail) {
            this.#emailAdapter.sendNotificationEmail(
              memberEmail,
              `Pembayaran Angsuran Dicatat (${isLunas ? 'Lunas' : 'Sebagian'})`,
              `<p>Halo <strong>${angsuran.anggota_angsuran?.nama_lengkap || 'Anggota'}</strong>,</p>
             <p>Pembayaran angsuran ke-<strong>${angsuran.angsuran_ke}</strong> untuk pinjaman <strong>${angsuran.pinjaman?.nomor_pinjaman || ''}</strong> sebesar <strong>Rp ${nominalFmt}</strong> telah dicatat oleh Bendahara.</p>
             <p>Metode: <strong>${payType.replace(/_/g, ' ')}</strong><br/>
             Status: <strong>${isLunas ? 'Lunas' : 'Sebagian'}</strong><br/>
             Sisa Tagihan Bulan Ini: <strong>Rp ${sisaBaru.toLocaleString('id-ID')}</strong></p>`
            ).catch(e => console.log('Email notification non-blocking ignore error:', e.message));
          }
        }

        await this.#activityLogHelper.logActivity({
          req,
          activityType: 'ANGSURAN_CATAT_MANUAL',
          description: `Bendahara mencatat pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar Rp ${nominalFmt} (${payType}, status: ${newStatus})`,
          referenceType: 'angsuran',
          referenceId: angsuran.angsuran_id
        });

        return this._sendSuccess(res, {
          message: `Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar Rp ${nominalFmt} berhasil dicatat (${isLunas ? 'Lunas' : 'Sebagian'}).`,
          angsuran: {
            angsuran_id: angsuran.angsuran_id,
            pinjaman_id: angsuran.pinjaman_id,
            angsuran_ke: angsuran.angsuran_ke,
            total_angsuran: totalAngsuran,
            jumlah_dibayar: totalDibayarBaru,
            sisa: sisaBaru,
            status: newStatus,
            tanggal_bayar: now,
            metode_pembayaran: payType,
            keterangan: finalKeterangan
          },
          pinjamanSelesai: pinjamanStatusUpdated
        });
      } catch (txError) {
        await t.rollback();
        console.error('Catat pembayaran manual transaction error:', txError);
        return this._sendError(res, txError, 'Terjadi kesalahan server saat mencatat pembayaran angsuran.');
      }
    } catch (error) {
      console.error('Catat pembayaran manual error:', error);
      return this._sendError(res, error);
    }
  }

  async bulkUpdateAngsuran(req, res) {
    try {
      const { angsuran_ids, payment_type, tanggal_bayar, keterangan } = req.body;
      if (!angsuran_ids || !Array.isArray(angsuran_ids) || angsuran_ids.length === 0) {
        return this._sendSuccess(res, { message: 'Tidak ada data angsuran yang dipilih.' }, 400);
      }

      const angsurans = await Angsuran.findAll({
        where: {
          angsuran_id: { [Op.in]: angsuran_ids },
          status: { [Op.ne]: 'lunas' }
        },
        include: [
          { model: Pinjaman, as: 'pinjaman', attributes: ['pinjaman_id', 'nomor_pinjaman'] },
          {
            model: Anggota,
            as: 'anggota_angsuran',
            attributes: ['anggota_id', 'user_id', 'nama_lengkap'],
            include: [{ model: User, as: 'user', attributes: ['user_id', 'email'] }]
          }
        ]
      });

      const skippedCount = angsuran_ids.length - angsurans.length;
      if (angsurans.length === 0) {
        return this._sendSuccess(res, {
          message: 'Seluruh angsuran yang dipilih sudah berstatus lunas sebelumnya.',
          processedCount: 0,
          skippedCount
        }, 400);
      }

      const payType = this.#normalizePaymentType(payment_type, 'potongan_gaji');
      const now = tanggal_bayar ? new Date(tanggal_bayar) : new Date();
      const t = await sequelize.transaction();

      let processedCount = 0;
      const pinjamanIdsToCheck = new Set();
      const notificationsToSend = [];

      try {
        for (const angsuran of angsurans) {
          const totalAngsuran = parseFloat(angsuran.total_angsuran);
          const sudahDibayar = parseFloat(angsuran.jumlah_dibayar || 0);
          const sisaTagihan = Math.max(0, Math.round((totalAngsuran - sudahDibayar) * 100) / 100);
          if (sisaTagihan <= 0) continue;

          const desc = (keterangan && keterangan.trim())
            ? keterangan.trim()
            : (payType === 'potongan_gaji' ? 'Lunas melalui potongan gaji' : `Lunas melalui ${payType.replace(/_/g, ' ')}`);

          await angsuran.update({
            status: 'lunas',
            jumlah_dibayar: totalAngsuran,
            tanggal_bayar: now,
            metode_pembayaran: payType,
            keterangan: desc
          }, { transaction: t });

          processedCount++;
          if (angsuran.pinjaman_id) {
            pinjamanIdsToCheck.add(angsuran.pinjaman_id);
          }

          notificationsToSend.push({
            memberUserId: angsuran.anggota_angsuran?.user_id || angsuran.anggota_angsuran?.user?.user_id,
            memberEmail: angsuran.anggota_angsuran?.user?.email,
            namaLengkap: angsuran.anggota_angsuran?.nama_lengkap || 'Anggota',
            angsuranKe: angsuran.angsuran_ke,
            nomorPinjaman: angsuran.pinjaman?.nomor_pinjaman || '',
            nominalFmt: sisaTagihan.toLocaleString('id-ID')
          });
        }

        for (const pinjamanId of pinjamanIdsToCheck) {
          const sisaBelumLunas = await Angsuran.count({
            where: {
              pinjaman_id: pinjamanId,
              status: { [Op.ne]: 'lunas' }
            },
            transaction: t
          });

          if (sisaBelumLunas === 0) {
            await Pinjaman.update(
              { status: 'selesai' },
              { where: { pinjaman_id: pinjamanId }, transaction: t }
            );
          }
        }

        await t.commit();
      } catch (txError) {
        await t.rollback();
        console.error('Bulk update angsuran transaction error:', txError);
        return this._sendError(res, txError, 'Terjadi kesalahan server saat mencatat pembayaran angsuran massal.');
      }

      for (const notif of notificationsToSend) {
        if (notif.memberUserId) {
          Notifikasi.create({
            user_id: notif.memberUserId,
            judul: 'Pembayaran Angsuran Dicatat',
            pesan: `Pembayaran angsuran ke-${notif.angsuranKe} sebesar Rp ${notif.nominalFmt} telah dicatat sebagai lunas melalui ${payType.replace(/_/g, ' ')}.`,
            tipe: 'pembayaran',
            link: '/angsuran'
          }).catch(err => console.error('Notifikasi DB error:', err.message));

          if (notif.memberEmail) {
            this.#emailAdapter.sendNotificationEmail(
              notif.memberEmail,
              'Pembayaran Angsuran Dicatat Lunas',
              `<p>Halo <strong>${notif.namaLengkap}</strong>,</p>
             <p>Pembayaran angsuran ke-<strong>${notif.angsuranKe}</strong> untuk pinjaman <strong>${notif.nomorPinjaman}</strong> sebesar <strong>Rp ${notif.nominalFmt}</strong> telah dicatat sebagai lunas melalui ${payType.replace(/_/g, ' ')}.</p>
             <p>Terima kasih atas kedisiplinan Anda dalam bertransaksi bersama Koperasi.</p>`
            ).catch(e => console.log('Email notification non-blocking ignore error:', e.message));
          }
        }
      }

      let message = `Berhasil mencatat ${processedCount} pembayaran angsuran sebagai lunas.`;
      if (skippedCount > 0) {
        message += ` (${skippedCount} angsuran dilewati karena sudah lunas).`;
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ANGSURAN_BULK_UPDATE',
        description: `Bendahara mencatat pembayaran massal ${processedCount} angsuran (${payType})`,
        referenceType: 'angsuran',
        referenceId: angsurans[0]?.angsuran_id || null
      });

      return this._sendSuccess(res, { message, processedCount, skippedCount });
    } catch (error) {
      console.error('Bulk update angsuran error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat mencatat pembayaran angsuran.');
    }
  }
}

const angsuranController = new AngsuranController();
angsuranController.AngsuranController = AngsuranController;

module.exports = angsuranController;
