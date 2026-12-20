const BaseController = require('./BaseController');
const { SystemSettings } = require('../models');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class PengaturanController extends BaseController {
  #activityLogHelper;

  constructor({ activityLogHelper = defaultActivityLogHelper } = {}) {
    super();
    this.#activityLogHelper = activityLogHelper;
    this.getPengaturan = this.getPengaturan.bind(this);
    this.getPengumuman = this.getPengumuman.bind(this);
    this.updatePengumuman = this.updatePengumuman.bind(this);
    this.updatePengaturan = this.updatePengaturan.bind(this);
  }

  // Get all pengaturan (parameter operasional, tanpa pengumuman_koperasi)
  async getPengaturan(req, res) {
    try {
      const pengaturan = await SystemSettings.findAll({ order: [['setting_id', 'ASC']] });
      const filtered = pengaturan.filter(p => p.setting_key !== 'pengumuman_koperasi');
      const formatted = filtered.map(p => ({
        id: p.setting_id,
        kunci: p.setting_key,
        nilai: p.setting_value,
        deskripsi: p.description
      }));
      return this._sendSuccess(res, { pengaturan: formatted, raw_settings: filtered });
    } catch (error) {
      console.error('Get pengaturan error:', error);
      return this._sendError(res, error);
    }
  }

  // Get pengumuman koperasi (semua role terautentikasi)
  async getPengumuman(req, res) {
    try {
      const record = await SystemSettings.findByKey('pengumuman_koperasi');
      let pengumuman = [];
      if (record && record.setting_value) {
        try {
          const parsed = JSON.parse(record.setting_value);
          if (Array.isArray(parsed)) pengumuman = parsed;
        } catch {
          pengumuman = [];
        }
      }
      return this._sendSuccess(res, { pengumuman });
    } catch (error) {
      console.error('Get pengumuman error:', error);
      return this._sendError(res, error);
    }
  }

  // Update pengumuman koperasi (Bendahara / Ketua)
  async updatePengumuman(req, res) {
    try {
      const { pengumuman } = req.body;
      if (!Array.isArray(pengumuman)) {
        return this._sendSuccess(res, { message: 'Format daftar pengumuman tidak valid.' }, 400);
      }

      const allowedCategories = ['RAT', 'SHU', 'Info'];
      const sanitized = pengumuman
        .filter(item => item && String(item.judul || '').trim() && String(item.ringkasan || '').trim())
        .map((item, idx) => ({
          id: String(item.id || `ann-${Date.now()}-${idx}`),
          judul: String(item.judul).trim(),
          tanggal: String(item.tanggal || '').trim() || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
          ringkasan: String(item.ringkasan).trim(),
          kategori: allowedCategories.includes(item.kategori) ? item.kategori : 'Info'
        }));

      const existing = await SystemSettings.findByKey('pengumuman_koperasi');
      if (existing) {
        await existing.update({ setting_value: JSON.stringify(sanitized) });
      } else {
        await SystemSettings.create({
          setting_key: 'pengumuman_koperasi',
          setting_value: JSON.stringify(sanitized),
          description: 'Daftar pengumuman resmi KPRI FT UNAND yang tampil di Dashboard Anggota'
        });
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGUMUMAN_UPDATE',
        description: `Pengumuman koperasi diperbarui (${sanitized.length} pengumuman aktif)`,
        referenceType: 'system_settings',
        referenceId: existing ? existing.setting_id : null
      });

      return this._sendSuccess(res, { message: 'Pengumuman koperasi berhasil disimpan.', pengumuman: sanitized });
    } catch (error) {
      console.error('Update pengumuman error:', error);
      return this._sendError(res, error);
    }
  }

  // Update pengaturan (dengan pencatatan nilai sebelum -> sesudah untuk akuntabilitas)
  async updatePengaturan(req, res) {
    try {
      const { settings } = req.body;
      const changes = [];

      for (const setting of settings) {
        const key = setting.kunci || setting.setting_key;
        const val = setting.nilai ?? setting.setting_value;

        const existing = await SystemSettings.findByKey(key);
        const oldVal = existing ? existing.setting_value : null;

        await SystemSettings.update(
          { setting_value: val },
          { where: { setting_key: key } }
        );

        if (String(oldVal) !== String(val)) {
          changes.push(`${key}: ${oldVal ?? '(kosong)'} -> ${val}`);
        }
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGATURAN_UPDATE',
        description: changes.length > 0
          ? `Pengaturan sistem diperbarui [${changes.join('; ')}]`
          : `Pengaturan sistem disimpan tanpa perubahan nilai`,
        referenceType: 'system_settings',
        referenceId: null
      });

      return this._sendSuccess(res, { message: 'Pengaturan berhasil diperbarui.' });
    } catch (error) {
      console.error('Update pengaturan error:', error);
      return this._sendError(res, error);
    }
  }
}

const pengaturanController = new PengaturanController();
pengaturanController.PengaturanController = PengaturanController;

module.exports = pengaturanController;
