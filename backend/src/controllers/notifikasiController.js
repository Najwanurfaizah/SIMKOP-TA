const BaseController = require('./BaseController');
const { Notifikasi } = require('../models');

class NotifikasiController extends BaseController {
  constructor() {
    super();
    this.getNotifikasi = this.getNotifikasi.bind(this);
    this.markAsRead = this.markAsRead.bind(this);
    this.markAllAsRead = this.markAllAsRead.bind(this);
  }

  async getNotifikasi(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const notifikasi = await Notifikasi.findAll({
        where: { user_id: userId },
        order: [['created_at', 'DESC']],
        limit: 50
      });

      const unreadCount = await Notifikasi.count({
        where: { user_id: userId, is_read: false }
      });

      return this._sendSuccess(res, { notifikasi, unreadCount });
    } catch (error) {
      console.error('Get notifikasi error:', error);
      return this._sendError(res, error);
    }
  }

  async markAsRead(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      await Notifikasi.update(
        { is_read: true },
        { where: { notifikasi_id: req.params.id, user_id: userId } }
      );
      return this._sendSuccess(res, { message: 'Notifikasi ditandai sudah dibaca.' });
    } catch (error) {
      console.error('Mark as read error:', error);
      return this._sendError(res, error);
    }
  }

  async markAllAsRead(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      await Notifikasi.update(
        { is_read: true },
        { where: { user_id: userId, is_read: false } }
      );
      return this._sendSuccess(res, { message: 'Semua notifikasi ditandai sudah dibaca.' });
    } catch (error) {
      console.error('Mark all as read error:', error);
      return this._sendError(res, error);
    }
  }
}

const notifikasiController = new NotifikasiController();
notifikasiController.NotifikasiController = NotifikasiController;

module.exports = notifikasiController;
