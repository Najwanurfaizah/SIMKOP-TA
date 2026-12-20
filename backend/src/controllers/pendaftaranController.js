const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { sequelize, User, Anggota, Simpanan, Pendaftaran, Dokumen, Transaksi, Notifikasi, SystemSettings } = require('../models');
const defaultMidtransAdapter = require('../adapters/midtransAdapter');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultTokenHelper = require('../helpers/tokenHelper');
const defaultPembayaranHelper = require('../helpers/pembayaranHelper');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class PendaftaranController extends BaseController {
  #midtransAdapter;
  #emailAdapter;
  #tokenHelper;
  #pembayaranHelper;
  #activityLogHelper;

  constructor({
    midtransAdapter = defaultMidtransAdapter,
    emailAdapter = defaultEmailAdapter,
    tokenHelper = defaultTokenHelper,
    pembayaranHelper = defaultPembayaranHelper,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#midtransAdapter = midtransAdapter;
    this.#emailAdapter = emailAdapter;
    this.#tokenHelper = tokenHelper;
    this.#pembayaranHelper = pembayaranHelper;
    this.#activityLogHelper = activityLogHelper;

    const methods = [
      'getStatus', 'submitForm', 'uploadDokumen', 'bayarSimpananPokok',
      'requestTracking', 'getTrackingStatus', 'bayarPokokViaToken', 'syncTrackingPayment',
      'getCalonAnggota', 'getDetailCalonAnggota', 'mintaPerbaikan', 'approve',
      '_processBayarSimpananPokok'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  async #getInitialPaymentAmounts() {
    const settingPokok = await SystemSettings.findOne({ where: { setting_key: 'simpanan_pokok' } });
    const settingWajib = await SystemSettings.findOne({ where: { setting_key: 'simpanan_wajib' } });
    const nominalPokok = settingPokok ? parseFloat(settingPokok.setting_value) : 100000;
    const nominalWajib = settingWajib ? parseFloat(settingWajib.setting_value) : 50000;
    const totalPembayaranAwal = Math.round((nominalPokok + nominalWajib) * 100) / 100;
    return { nominalPokok, nominalWajib, totalPembayaranAwal };
  }

  #getCurrentPeriode() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  async _processBayarSimpananPokok({ anggota, userEmail, userId }) {
    let simpanan = await Simpanan.findOne({
      where: { anggota_id: anggota.anggota_id, jenis: 'pokok', status: 'lunas' }
    });
    if (simpanan) {
      throw new Error('BAD_REQUEST: Pembayaran awal pendaftaran (Simpanan Pokok & Simpanan Wajib bulan pertama) sudah dibayar lunas.');
    }

    const { nominalPokok, nominalWajib, totalPembayaranAwal } = await this.#getInitialPaymentAmounts();
    const periodeAwal = this.#getCurrentPeriode();

    simpanan = await Simpanan.findOne({
      where: { anggota_id: anggota.anggota_id, jenis: 'pokok', status: 'pending' }
    });
    if (!simpanan) {
      simpanan = await Simpanan.create({
        anggota_id: anggota.anggota_id,
        jenis: 'pokok',
        jumlah: nominalPokok,
        status: 'pending',
        keterangan: 'Simpanan Pokok pendaftaran anggota'
      }, { transaction: null });
    }

    let simpananWajibAwal = await Simpanan.findOne({
      where: { anggota_id: anggota.anggota_id, jenis: 'wajib', periode: periodeAwal }
    });
    if (!simpananWajibAwal) {
      simpananWajibAwal = await Simpanan.findOne({
        where: { anggota_id: anggota.anggota_id, jenis: 'wajib', status: 'pending' },
        order: [['created_at', 'DESC']]
      });
    }
    if (!simpananWajibAwal) {
      simpananWajibAwal = await Simpanan.create({
        anggota_id: anggota.anggota_id,
        jenis: 'wajib',
        jumlah: nominalWajib,
        periode: periodeAwal,
        status: 'pending',
        keterangan: `Simpanan Wajib bulan pertama (pendaftaran periode ${periodeAwal})`
      }, { transaction: null });
    }

    const existingTransaksi = await Transaksi.findOne({
      where: { simpanan_id: simpanan.simpanan_id, tipe: 'simpanan_pokok' },
      order: [['created_at', 'DESC']]
    });

    if (existingTransaksi) {
      if (existingTransaksi.status === 'settlement') {
        throw new Error('BAD_REQUEST: Pembayaran awal pendaftaran sudah dibayar lunas.');
      }

      if (existingTransaksi.status === 'pending') {
        const existingAmount = Math.round(parseFloat(existingTransaksi.jumlah || 0));
        const expectedAmount = Math.round(totalPembayaranAwal);

        if (existingAmount !== expectedAmount) {
          await existingTransaksi.update({ status: 'expire' });
        } else {
          let midtransStatus = null;
          try {
            midtransStatus = await this.#midtransAdapter.getTransactionStatus(existingTransaksi.midtrans_order_id);
          } catch (err) {
            // Midtrans returns 404 if user hasn't picked a channel yet
          }

          if (midtransStatus) {
            if (midtransStatus.transaction_status === 'settlement' || midtransStatus.transaction_status === 'capture') {
              await this.#pembayaranHelper.processPaymentStatus({
                order_id: midtransStatus.order_id,
                transaction_id: midtransStatus.transaction_id,
                transaction_status: midtransStatus.transaction_status,
                payment_type: midtransStatus.payment_type,
                fraud_status: midtransStatus.fraud_status,
                status_code: midtransStatus.status_code,
                gross_amount: midtransStatus.gross_amount
              });
              throw new Error('BAD_REQUEST: Pembayaran awal pendaftaran sudah dibayar lunas.');
            }

            if (midtransStatus.transaction_status === 'pending') {
              return {
                snapToken: existingTransaksi.snap_token,
                redirectUrl: existingTransaksi.redirect_url,
                orderId: existingTransaksi.midtrans_order_id,
                status: 'pending'
              };
            }

            if (['expire', 'cancel', 'deny'].includes(midtransStatus.transaction_status)) {
              await existingTransaksi.update({ status: midtransStatus.transaction_status });
            }
          } else {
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
    }

    const orderId = `SIMPKOK-${anggota.anggota_id}-${Date.now()}`;
    const itemDetails = [
      {
        id: `simpanan-pokok-${anggota.anggota_id}`,
        price: nominalPokok,
        quantity: 1,
        name: 'Simpanan Pokok'
      },
      {
        id: `simpanan-wajib-awal-${anggota.anggota_id}`,
        price: nominalWajib,
        quantity: 1,
        name: `Simpanan Wajib Bulan Pertama (${simpananWajibAwal.periode || periodeAwal})`
      }
    ];

    const customerDetails = {
      first_name: anggota.nama_lengkap || 'Calon Anggota',
      email: userEmail || 'calon@simkop.com'
    };

    const midtransResult = await this.#midtransAdapter.createTransaction(orderId, totalPembayaranAwal, itemDetails, customerDetails);

    await Transaksi.create({
      user_id: userId,
      simpanan_id: simpanan.simpanan_id,
      tipe: 'simpanan_pokok',
      jumlah: totalPembayaranAwal,
      midtrans_order_id: orderId,
      snap_token: midtransResult.token,
      redirect_url: midtransResult.redirect_url,
      status: 'pending'
    }, { transaction: null });

    return {
      snapToken: midtransResult.token,
      redirectUrl: midtransResult.redirect_url,
      orderId,
      status: 'pending',
      nominalPokok,
      nominalWajib,
      totalPembayaranAwal
    };
  }

  async getStatus(req, res) {
    try {
      const anggota = await Anggota.findByUserId(this._getCurrentUserId(req));
      if (!anggota) throw new Error('NOT_FOUND: Data tidak ditemukan.');

      const { nominalPokok, nominalWajib, totalPembayaranAwal } = await this.#getInitialPaymentAmounts();
      return this._sendSuccess(res, {
        pendaftaran: anggota.pendaftaran,
        anggota,
        nominal_simpanan_pokok: nominalPokok,
        nominal_simpanan_wajib: nominalWajib,
        total_pembayaran_awal: totalPembayaranAwal
      });
    } catch (error) {
      console.error('Get status error:', error);
      return this._sendError(res, error);
    }
  }

  async submitForm(req, res) {
    try {
      const anggota = await Anggota.findByUserId(this._getCurrentUserId(req));
      if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

      const fields = [
        'nama_lengkap', 'nip_nik', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin',
        'alamat', 'pangkat_golongan', 'unit_kerja', 'jabatan', 'status_kepegawaian'
      ];
      const updateData = {};
      fields.forEach((f) => {
        if (req.body[f] !== undefined) updateData[f] = req.body[f];
      });
      if (req.body.no_hp !== undefined || req.body.no_telepon !== undefined) {
        updateData.no_hp = req.body.no_hp || req.body.no_telepon;
      }

      await anggota.update(updateData);

      const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });
      if (pendaftaran) {
        const pendaftaranUpdate = { ...updateData };
        if (pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
          const simpanan = await Simpanan.findPokokByAnggotaAndStatus(anggota.anggota_id, 'lunas');
          pendaftaranUpdate.status_pendaftaran = simpanan ? 'menunggu_verifikasi' : 'menunggu_pembayaran';
          pendaftaranUpdate.submitted_at = new Date();
        }
        await pendaftaran.update(pendaftaranUpdate);
      }

      return this._sendSuccess(res, { message: 'Data pendaftaran berhasil disimpan.', anggota });
    } catch (error) {
      console.error('Submit form error:', error);
      return this._sendError(res, error);
    }
  }

  async uploadDokumen(req, res) {
    try {
      const anggota = await Anggota.findByUserId(this._getCurrentUserId(req));
      if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

      const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

      let dokumen = await Dokumen.findByPendaftaranId(pendaftaran.pendaftaran_id);
      if (!dokumen) dokumen = await Dokumen.create({ pendaftaran_id: pendaftaran.pendaftaran_id });

      const docUpdate = {};
      if (req.files?.dokumen_ktp) docUpdate.foto_ktp = req.files.dokumen_ktp[0].filename;
      if (req.files?.dokumen_sk_kerja) docUpdate.dokumen_sk_kerja = req.files.dokumen_sk_kerja[0].filename;
      if (req.files?.dokumen_pendukung) docUpdate.dokumen_pendukung = req.files.dokumen_pendukung[0].filename;
      await dokumen.update(docUpdate);

      if (pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
        const simpanan = await Simpanan.findPokokByAnggotaAndStatus(anggota.anggota_id, 'lunas');
        await pendaftaran.update({
          status_pendaftaran: simpanan ? 'menunggu_verifikasi' : 'menunggu_pembayaran',
          submitted_at: new Date()
        });
      }

      return this._sendSuccess(res, { message: 'Dokumen berhasil diunggah.', pendaftaran });
    } catch (error) {
      console.error('Upload dokumen error:', error);
      return this._sendError(res, error);
    }
  }

  async bayarSimpananPokok(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findByUserId(userId);
      if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

      const result = await this._processBayarSimpananPokok({
        anggota,
        userEmail: req.user.email,
        userId
      });

      return this._sendSuccess(res, {
        message: 'Transaksi pembayaran Simpanan Pokok berhasil dibuat.',
        snapToken: result.snapToken,
        redirectUrl: result.redirectUrl,
        orderId: result.orderId
      });
    } catch (error) {
      console.error('Bayar simpanan pokok error:', error);
      return this._sendError(res, error);
    }
  }

  async requestTracking(req, res) {
    const genericMsg = { message: 'Jika data pendaftaran ditemukan, tautan pelacakan telah dikirimkan ke email terdaftar Anda.' };
    try {
      const cleanId = String(req.body.identifier || '').trim();
      if (!cleanId) return this._sendSuccess(res, genericMsg);

      const pendaftaran = await Pendaftaran.findByIdentifier(cleanId);
      if (pendaftaran) {
        const rawToken = this.#tokenHelper.generateRandomToken();
        const tokenHash = this.#tokenHelper.hashToken(rawToken);
        const expiresAt = this.#tokenHelper.generateVerificationExpiresAt();

        await pendaftaran.update({
          tracking_token_hash: tokenHash,
          tracking_token_expires_at: expiresAt
        });

        const recipientEmail = pendaftaran.anggota?.user?.email;
        if (recipientEmail) {
          await this.#emailAdapter.sendTrackingLinkEmail(recipientEmail, rawToken, pendaftaran.nama_lengkap);
        }
      }
      return this._sendSuccess(res, genericMsg);
    } catch (error) {
      console.error('Request tracking error:', error);
      return this._sendSuccess(res, genericMsg);
    }
  }

  async getTrackingStatus(req, res) {
    try {
      const rawToken = req.params.token;
      if (!rawToken) throw new Error('NOT_FOUND: Token pelacakan tidak valid.');

      const tokenHash = this.#tokenHelper.hashToken(rawToken);
      const pendaftaran = await Pendaftaran.findByTrackingTokenHash(tokenHash);
      if (!pendaftaran) {
        throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa. Silakan minta tautan pelacakan baru.');
      }

      const anggotaId = pendaftaran.anggota_id;
      let simpananPokok = await Simpanan.findPokokByAnggotaAndStatus(anggotaId, 'lunas');
      let pendingSimpanan = null;
      let latestTransaksi = null;

      if (!simpananPokok) {
        pendingSimpanan = await Simpanan.findPokokByAnggotaAndStatus(anggotaId, 'pending');
        if (pendingSimpanan) {
          latestTransaksi = await Transaksi.findOne({
            where: { simpanan_id: pendingSimpanan.simpanan_id, tipe: 'simpanan_pokok' },
            order: [['created_at', 'DESC']]
          });

          if (latestTransaksi && latestTransaksi.status === 'pending') {
            try {
              const midtransStatus = await this.#midtransAdapter.getTransactionStatus(latestTransaksi.midtrans_order_id);
              await this.#pembayaranHelper.processPaymentStatus({
                order_id: midtransStatus.order_id,
                transaction_id: midtransStatus.transaction_id,
                transaction_status: midtransStatus.transaction_status,
                payment_type: midtransStatus.payment_type,
                fraud_status: midtransStatus.fraud_status,
                status_code: midtransStatus.status_code,
                gross_amount: midtransStatus.gross_amount
              });

              simpananPokok = await Simpanan.findPokokByAnggotaAndStatus(anggotaId, 'lunas');
              if (simpananPokok) pendingSimpanan = null;
            } catch (syncErr) {
              // Midtrans 404 / network issue — retain DB status
            }
          }
        }
      }

      const { nominalPokok, nominalWajib, totalPembayaranAwal } = await this.#getInitialPaymentAmounts();
      const simpananWajibLunas = await Simpanan.findWajibByAnggotaAndStatus(anggotaId, 'lunas');
      const simpananWajibPending = !simpananWajibLunas
        ? await Simpanan.findWajibByAnggotaAndStatus(anggotaId, 'pending')
        : null;

      return this._sendSuccess(res, {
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
          nominal: totalPembayaranAwal,
          nominal_pokok: nominalPokok,
          nominal_wajib: nominalWajib,
          total_pembayaran_awal: totalPembayaranAwal,
          order_id: latestTransaksi ? latestTransaksi.midtrans_order_id : null,
          snap_token: latestTransaksi ? latestTransaksi.snap_token : null,
          paid_at: simpananPokok ? simpananPokok.tanggal_pembayaran : null
        },
        simpanan_wajib_awal: {
          status: simpananWajibLunas ? 'lunas' : (simpananWajibPending ? 'pending' : 'menunggu_pembayaran'),
          nominal: nominalWajib,
          periode: simpananWajibLunas?.periode || simpananWajibPending?.periode || this.#getCurrentPeriode(),
          paid_at: simpananWajibLunas ? simpananWajibLunas.tanggal_pembayaran : null
        },
        dokumen_status: {
          ktp: Boolean(pendaftaran.dokumen?.foto_ktp),
          sk_kerja: Boolean(pendaftaran.dokumen?.dokumen_sk_kerja),
          pendukung: Boolean(pendaftaran.dokumen?.dokumen_pendukung)
        }
      });
    } catch (error) {
      console.error('Get tracking status error:', error);
      return this._sendError(res, error);
    }
  }

  async bayarPokokViaToken(req, res) {
    try {
      const rawToken = req.params.token;
      if (!rawToken) throw new Error('NOT_FOUND: Token pelacakan tidak valid.');

      const tokenHash = this.#tokenHelper.hashToken(rawToken);
      const pendaftaran = await Pendaftaran.findByTrackingTokenHash(tokenHash);
      if (!pendaftaran) {
        throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa. Silakan minta tautan baru.');
      }

      const anggota = pendaftaran.anggota;
      if (!anggota) throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');

      const result = await this._processBayarSimpananPokok({
        anggota,
        userEmail: anggota.user?.email,
        userId: pendaftaran.user_id
      });

      return this._sendSuccess(res, {
        message: 'Transaksi pembayaran Simpanan Pokok berhasil diproses.',
        snapToken: result.snapToken,
        redirectUrl: result.redirectUrl,
        orderId: result.orderId,
        status: result.status
      });
    } catch (error) {
      console.error('Bayar pokok via token error:', error);
      return this._sendError(res, error);
    }
  }

  async syncTrackingPayment(req, res) {
    try {
      const rawToken = req.params.token;
      const orderId = req.body.order_id;
      if (!rawToken) throw new Error('NOT_FOUND: Token pelacakan tidak valid.');
      if (!orderId) throw new Error('BAD_REQUEST: Order ID dibutuhkan.');

      const tokenHash = this.#tokenHelper.hashToken(rawToken);
      const pendaftaran = await Pendaftaran.findByTrackingTokenHash(tokenHash);
      if (!pendaftaran) {
        throw new Error('NOT_FOUND: Tautan pelacakan tidak valid atau telah kedaluwarsa.');
      }

      const transaksi = await Transaksi.findOne({
        where: { midtrans_order_id: orderId, user_id: pendaftaran.user_id, tipe: 'simpanan_pokok' }
      });
      if (!transaksi) {
        throw new Error('FORBIDDEN: Transaksi tidak cocok dengan data pendaftaran ini.');
      }

      const midtransStatus = await this.#midtransAdapter.getTransactionStatus(orderId);
      await this.#pembayaranHelper.processPaymentStatus({
        order_id: midtransStatus.order_id,
        transaction_id: midtransStatus.transaction_id,
        transaction_status: midtransStatus.transaction_status,
        payment_type: midtransStatus.payment_type,
        fraud_status: midtransStatus.fraud_status,
        status_code: midtransStatus.status_code,
        gross_amount: midtransStatus.gross_amount
      });

      return this._sendSuccess(res, {
        message: 'Sinkronisasi status berhasil.',
        transaction_status: midtransStatus.transaction_status
      });
    } catch (error) {
      console.error('Sync tracking payment error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat sinkronisasi.');
    }
  }

  async getCalonAnggota(req, res) {
    try {
      const { status, search } = req.query;
      const where = status
        ? { status_pendaftaran: status }
        : { status_pendaftaran: { [Op.notIn]: ['disetujui'] } };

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

      const pendaftaran = await Pendaftaran.findAll({
        where,
        include,
        order: [['created_at', 'DESC']]
      });
      return this._sendSuccess(res, { pendaftaran });
    } catch (error) {
      console.error('Get calon anggota error:', error);
      return this._sendError(res, error);
    }
  }

  async getDetailCalonAnggota(req, res) {
    try {
      const pendaftaran = await Pendaftaran.findByIdWithDetails(req.params.id);
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');
      return this._sendSuccess(res, { pendaftaran });
    } catch (error) {
      console.error('Get detail error:', error);
      return this._sendError(res, error);
    }
  }

  async mintaPerbaikan(req, res) {
    try {
      const { catatan } = req.body;
      if (!catatan || !String(catatan).trim()) {
        throw new Error('VALIDATION_ERROR: Catatan perbaikan wajib diisi.');
      }

      const pendaftaran = await Pendaftaran.findByIdWithDetails(req.params.id);
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

      await pendaftaran.markPerluPerbaikan(String(catatan).trim());

      const user = pendaftaran.anggota.user;
      if (user) {
        await Notifikasi.create({
          user_id: user.user_id,
          judul: 'Perbaikan Data Diperlukan',
          pesan: `Bendahara meminta perbaikan data pendaftaran Anda. Catatan: ${catatan}`,
          tipe: 'pendaftaran',
          link: '/pendaftaran/status'
        });

        if (user.email) {
          await this.#emailAdapter.sendNotificationEmail(
            user.email,
            'Perbaikan Data Pendaftaran',
            `<p>Data pendaftaran Anda memerlukan perbaikan.</p><p><strong>Catatan:</strong> ${catatan}</p>`
          );
        }
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENDAFTARAN_PERBAIKAN',
        description: `Bendahara meminta perbaikan pendaftaran ID #${req.params.id}: ${catatan}`,
        referenceType: 'pendaftaran_anggota',
        referenceId: req.params.id
      });

      return this._sendSuccess(res, { message: 'Permintaan perbaikan berhasil dikirim.' });
    } catch (error) {
      console.error('Minta perbaikan error:', error);
      return this._sendError(res, error);
    }
  }

  async approve(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const verifierId = this._getCurrentUserId(req);
      const pendaftaran = await Pendaftaran.findByIdWithDetails(req.params.id, transaction);
      if (!pendaftaran) throw new Error('NOT_FOUND: Data pendaftaran tidak ditemukan.');

      const user = pendaftaran.anggota?.user;
      if (!user) throw new Error('BAD_REQUEST: Data user tidak ditemukan.');

      const simpananPokok = await Simpanan.findPokokByAnggotaAndStatus(pendaftaran.anggota.anggota_id, 'lunas', transaction);
      if (!simpananPokok) throw new Error('BAD_REQUEST: Pembayaran awal pendaftaran (Simpanan Pokok & Simpanan Wajib bulan pertama) belum lunas.');

      const pendingWajibAwal = await Simpanan.findWajibByAnggotaAndStatus(pendaftaran.anggota.anggota_id, 'pending', transaction);
      const lunasWajibAwal = await Simpanan.findWajibByAnggotaAndStatus(pendaftaran.anggota.anggota_id, 'lunas', transaction);
      if (pendingWajibAwal && !lunasWajibAwal) {
        throw new Error('BAD_REQUEST: Simpanan Wajib bulan pertama belum berstatus lunas.');
      }

      const dokumen = await Dokumen.findByPendaftaranId(pendaftaran.pendaftaran_id, transaction);
      if (!dokumen || !dokumen.isWajibLengkap()) {
        throw new Error('BAD_REQUEST: Dokumen wajib (KTP dan SK Kerja) belum lengkap.');
      }

      const noAnggota = pendaftaran.anggota.generateNoAnggota();
      const existingAnggota = await Anggota.findByNoAnggota(noAnggota, transaction);
      if (existingAnggota && existingAnggota.anggota_id !== pendaftaran.anggota.anggota_id) {
        throw new Error('CONFLICT: Nomor anggota sudah digunakan.');
      }

      await pendaftaran.markDisetujui(verifierId, transaction);
      await pendaftaran.anggota.update({
        no_anggota: noAnggota,
        status_keanggotaan: 'aktif',
        tanggal_bergabung: new Date()
      }, { transaction });
      await user.update({ is_active: true }, { transaction });

      await transaction.commit();

      await Notifikasi.create({
        user_id: user.user_id,
        judul: 'Pendaftaran Disetujui',
        pesan: `Selamat! Pendaftaran Anda telah disetujui. Nomor anggota Anda: ${noAnggota}. Anda dapat login menggunakan NIP/NIK dan password Anda.`,
        tipe: 'pendaftaran',
        link: '/dashboard'
      });

      if (user.email) {
        await this.#emailAdapter.sendNotificationEmail(
          user.email,
          'Pendaftaran Keanggotaan Disetujui',
          `<p>Selamat! Pendaftaran keanggotaan Anda telah disetujui.</p><p><strong>Nomor Anggota:</strong> ${noAnggota}</p><p>Silakan login menggunakan NIP/NIK dan password yang Anda buat saat pendaftaran.</p>`
        );
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENDAFTARAN_APPROVE',
        description: `Bendahara menyetujui pendaftaran ID #${req.params.id} (No. Anggota: ${noAnggota})`,
        referenceType: 'pendaftaran_anggota',
        referenceId: req.params.id
      });

      return this._sendSuccess(res, { message: 'Pendaftaran berhasil disetujui.', noAnggota });
    } catch (error) {
      if (transaction && !transaction.finished) await transaction.rollback();
      console.error('Approve error:', error);
      return this._sendError(res, error);
    }
  }
}

const pendaftaranController = new PendaftaranController();
pendaftaranController.PendaftaranController = PendaftaranController;

module.exports = pendaftaranController;
