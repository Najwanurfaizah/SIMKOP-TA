const { Notifikasi } = require('../models');

// Get notifikasi user
exports.getNotifikasi = async (req, res) => {
  try {
    const notifikasi = await Notifikasi.findAll({
      where: { user_id: req.user.id },
      order: [['created_at', 'DESC']],
      limit: 50
    });

    const unreadCount = await Notifikasi.count({
      where: { user_id: req.user.id, is_read: false }
    });

    res.json({ notifikasi, unreadCount });
  } catch (error) {
    console.error('Get notifikasi error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Mark as read
exports.markAsRead = async (req, res) => {
  try {
    await Notifikasi.update(
      { is_read: true },
      { where: { notifikasi_id: req.params.id, user_id: req.user.id } }
    );
    res.json({ message: 'Notifikasi ditandai sudah dibaca.' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Mark all as read
exports.markAllAsRead = async (req, res) => {
  try {
    await Notifikasi.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );
    res.json({ message: 'Semua notifikasi ditandai sudah dibaca.' });
  } catch (error) {
    console.error('Mark all as read error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
