const cron = require('node-cron');
const { Anggota, Simpanan, Pengaturan } = require('../models');
const { Op } = require('sequelize');

const startCronJobs = () => {
  // Generate Simpanan Wajib bills - runs on the 1st of every month at 00:01
  cron.schedule('1 0 1 * *', async () => {
    try {
      console.log('🔄 [CRON] Generating monthly Simpanan Wajib...');

      // Get nominal simpanan wajib from settings
      const setting = await Pengaturan.findOne({ where: { kunci: 'simpanan_wajib' } });
      const nominal = setting ? parseFloat(setting.nilai) : 100000;

      // Get current period
      const now = new Date();
      const periode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Get all active members
      const anggotaAktif = await Anggota.findAll({
        where: { status_keanggotaan: 'aktif' }
      });

      let created = 0;
      for (const anggota of anggotaAktif) {
        // Check if already created for this period
        const existing = await Simpanan.findOne({
          where: {
            anggota_id: anggota.id,
            jenis: 'wajib',
            periode: periode
          }
        });

        if (!existing) {
          await Simpanan.create({
            anggota_id: anggota.id,
            jenis: 'wajib',
            jumlah: nominal,
            status: 'pending',
            periode: periode
          });
          created++;
        }
      }

      console.log(`✅ [CRON] Created ${created} Simpanan Wajib bills for period ${periode}`);
    } catch (error) {
      console.error('❌ [CRON] Error generating Simpanan Wajib:', error.message);
    }
  });

  console.log('⏰ Cron jobs started');
};

module.exports = { startCronJobs };
