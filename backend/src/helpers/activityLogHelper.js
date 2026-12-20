const { ActivityLog } = require('../models');

class ActivityLogHelper {
  #model;

  constructor(model = ActivityLog) {
    this.#model = model;
  }

  /**
   * Mencatat aktivitas pengguna ke tabel activity_log secara non-blocking.
   * Tidak akan mengganggu proses utama apabila terjadi error database.
   */
  async logActivity({
    req = null,
    userId = null,
    activityType,
    description = null,
    referenceType = null,
    referenceId = null
  }) {
    try {
      const resolvedUserId = userId ?? req?.user?.user_id ?? req?.user?.id ?? null;
      const forwardedFor = req?.headers?.['x-forwarded-for'];
      const ipAddress = req
        ? (typeof forwardedFor === 'string'
            ? forwardedFor.split(',')[0].trim()
            : (req.ip || req.socket?.remoteAddress || null))
        : null;
      const userAgent = req?.headers?.['user-agent'] || null;

      await this.#model.create({
        user_id: resolvedUserId,
        activity_type: activityType,
        description,
        reference_type: referenceType,
        reference_id: referenceId !== null && referenceId !== undefined ? parseInt(referenceId, 10) || null : null,
        ip_address: ipAddress ? String(ipAddress).slice(0, 45) : null,
        user_agent: userAgent
      });
    } catch (err) {
      console.error('[ActivityLog] Gagal mencatat aktivitas (non-blocking):', err.message);
    }
  }
}

const activityLogHelper = new ActivityLogHelper();
activityLogHelper.ActivityLogHelper = ActivityLogHelper;

module.exports = activityLogHelper;
