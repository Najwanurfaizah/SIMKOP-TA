const pendaftaranService = require('../services/pendaftaranService');
const { logActivity } = require('../services/activityLogService');

exports.getStatus = async (req, res) => {
  try {
    const result = await pendaftaranService.getStatus(req.user.user_id);
    res.json(result);
  } catch (error) {
    console.error('Get status error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.submitForm = async (req, res) => {
  try {
    const anggota = await pendaftaranService.submitForm(req.user.user_id, req.body);
    res.json({ message: 'Data pendaftaran berhasil disimpan.', anggota });
  } catch (error) {
    console.error('Submit form error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.uploadDokumen = async (req, res) => {
  try {
    const pendaftaran = await pendaftaranService.uploadDokumen(req.user.user_id, req.files, req.body);
    res.json({ message: 'Dokumen berhasil diunggah.', pendaftaran });
  } catch (error) {
    console.error('Upload dokumen error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.bayarSimpananPokok = async (req, res) => {
  try {
    const result = await pendaftaranService.bayarSimpananPokok(req.user.user_id, req.user.email);
    res.json({
      message: 'Transaksi pembayaran Simpanan Pokok berhasil dibuat.',
      snapToken: result.snapToken,
      redirectUrl: result.redirectUrl,
      orderId: result.orderId
    });
  } catch (error) {
    console.error('Bayar simpanan pokok error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

exports.requestTracking = async (req, res) => {
  try {
    const result = await pendaftaranService.requestTrackingAccess(req.body.identifier);
    res.json(result);
  } catch (error) {
    console.error('Request tracking error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.getTrackingStatus = async (req, res) => {
  try {
    const result = await pendaftaranService.getTrackingStatus(req.params.token);
    res.json(result);
  } catch (error) {
    console.error('Get tracking status error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.bayarPokokViaToken = async (req, res) => {
  try {
    const result = await pendaftaranService.bayarPokokViaToken(req.params.token);
    res.json({
      message: 'Transaksi pembayaran Simpanan Pokok berhasil diproses.',
      snapToken: result.snapToken,
      redirectUrl: result.redirectUrl,
      orderId: result.orderId,
      status: result.status
    });
  } catch (error) {
    console.error('Bayar pokok via token error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

exports.syncTrackingPayment = async (req, res) => {
  try {
    const result = await pendaftaranService.syncTrackingPayment(req.params.token, req.body.order_id);
    res.json(result);
  } catch (error) {
    console.error('Sync tracking payment error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    if (error.message.startsWith('FORBIDDEN:')) {
      return res.status(403).json({ message: error.message.replace('FORBIDDEN: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server saat sinkronisasi.' });
  }
};

exports.getCalonAnggota = async (req, res) => {
  try {
    const { status, search } = req.query;
    const pendaftaran = await pendaftaranService.getCalonAnggota(status, search);
    res.json({ pendaftaran });
  } catch (error) {
    console.error('Get calon anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.getDetailCalonAnggota = async (req, res) => {
  try {
    const pendaftaran = await pendaftaranService.getDetailCalonAnggota(req.params.id);
    res.json({ pendaftaran });
  } catch (error) {
    console.error('Get detail error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.mintaPerbaikan = async (req, res) => {
  try {
    await pendaftaranService.mintaPerbaikan(req.params.id, req.body.catatan);
    await logActivity({
      req,
      activityType: 'PENDAFTARAN_PERBAIKAN',
      description: `Bendahara meminta perbaikan pendaftaran ID #${req.params.id}: ${req.body.catatan}`,
      referenceType: 'pendaftaran_anggota',
      referenceId: req.params.id
    });
    res.json({ message: 'Permintaan perbaikan berhasil dikirim.' });
  } catch (error) {
    console.error('Minta perbaikan error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.approve = async (req, res) => {
  try {
    const noAnggota = await pendaftaranService.approve(req.params.id, req.user.user_id);
    await logActivity({
      req,
      activityType: 'PENDAFTARAN_APPROVE',
      description: `Bendahara menyetujui pendaftaran ID #${req.params.id} (No. Anggota: ${noAnggota})`,
      referenceType: 'pendaftaran_anggota',
      referenceId: req.params.id
    });
    res.json({ message: 'Pendaftaran berhasil disetujui.', noAnggota });
  } catch (error) {
    console.error('Approve error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
