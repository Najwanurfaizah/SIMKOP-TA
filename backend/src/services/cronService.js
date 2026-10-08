const cron = require('node-cron');
const { Anggota, Simpanan, SystemSettings, Angsuran, Pinjaman, User, Notifikasi } = require('../models');
const { Op } = require('sequelize');

/**
 * Generate Simpanan Wajib obligations for active members
 * @param {string|null} targetPeriode - Format YYYY-MM (e.g. '2026-09'). If null, uses current month.
 * @returns {Promise<{created: number, skipped: number, totalActive: number, periode: string, nominal: number}>}
 */
const generateMonthlySimpananWajib = async (targetPeriode = null) => {
  try {
    // 1. Get nominal simpanan wajib from system settings (default: 100000)
    const setting = await SystemSettings.findOne({ where: { setting_key: 'simpanan_wajib' } });
    const nominal = setting ? parseFloat(setting.setting_value) : 100000;

    // 2. Determine target period (YYYY-MM)
    let periode = targetPeriode;
    if (!periode) {
      const now = new Date();
      periode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }

    // 3. Get only active members (status_keanggotaan === 'aktif')
    const anggotaAktif = await Anggota.findAll({
      where: { status_keanggotaan: 'aktif' }
    });

    let created = 0;
    let skipped = 0;

    for (const anggota of anggotaAktif) {
      // 4. Check if a Simpanan Wajib bill already exists for this member & period (duplicate prevention)
      const existing = await Simpanan.findOne({
        where: {
          anggota_id: anggota.anggota_id,
          jenis: 'wajib',
          periode: periode
        }
      });

      if (!existing) {
        await Simpanan.create({
          anggota_id: anggota.anggota_id,
          jenis: 'wajib',
          jumlah: nominal,
          status: 'pending',
          periode: periode,
          keterangan: `Kewajiban Simpanan Wajib periode ${periode}`
        });
        created++;

        // 5. Send in-app notification to member (SIMKOP records obligation, deduction happens outside)
        if (anggota.user_id) {
          const nominalFmt = nominal.toLocaleString('id-ID');
          await Notifikasi.create({
            user_id: anggota.user_id,
            judul: `Kewajiban Simpanan Wajib Periode ${periode}`,
            pesan: `Kewajiban Simpanan Wajib periode ${periode} sebesar Rp ${nominalFmt} telah dicatat. Hasil pemotongan gaji dari instansi akan dikonfirmasi dan dicatat oleh Bendahara di SIMKOP.`,
            tipe: 'simpanan',
            link: '/simpanan'
          }).catch(e => console.log('Notification error (ignored):', e.message));
        }
      } else {
        skipped++;
      }
    }

    console.log(`✅ [CRON] Created ${created} Simpanan Wajib obligations, skipped ${skipped} existing for period ${periode}`);
    return { created, skipped, totalActive: anggotaAktif.length, periode, nominal };
  } catch (error) {
    console.error('❌ [CRON] Error generating Simpanan Wajib:', error.message);
    throw error;
  }
};

const startCronJobs = () => {
  // 1. Generate Simpanan Wajib obligations - runs on the 1st of every month at 00:01
  cron.schedule('1 0 1 * *', async () => {
    try {
      console.log('🔄 [CRON] Running scheduled monthly Simpanan Wajib generator...');
      await generateMonthlySimpananWajib();
    } catch (error) {
      console.error('❌ [CRON] Scheduled Simpanan Wajib job error:', error.message);
    }
  });

  // 2. Check overdue angsuran - runs daily at 01:00 AM
  cron.schedule('0 1 * * *', async () => {
    try {
      console.log('🔄 [CRON] Checking overdue angsuran...');
      const today = new Date().toISOString().split('T')[0];

      const [updatedCount] = await Angsuran.update(
        { status: 'terlambat' },
        {
          where: {
            status: 'belum_bayar',
            jatuh_tempo: { [Op.lt]: today }
          }
        }
      );

      console.log(`✅ [CRON] Marked ${updatedCount} angsuran as terlambat`);
    } catch (error) {
      console.error('❌ [CRON] Error checking overdue angsuran:', error.message);
    }
  });

  // 3. Send due date reminders (H-7 and H-3) - runs daily at 08:00 AM
  cron.schedule('0 8 * * *', async () => {
    try {
      console.log('🔄 [CRON] Checking angsuran due date reminders...');
      const now = new Date();
      
      const targetDates = [7, 3].map(days => {
        const d = new Date(now);
        d.setDate(d.getDate() + days);
        return d.toISOString().split('T')[0];
      });

      const upcomingAngsurans = await Angsuran.findAll({
        where: {
          status: 'belum_bayar',
          jatuh_tempo: { [Op.in]: targetDates }
        },
        include: [
          { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] },
          { model: Anggota, as: 'anggota_angsuran', attributes: ['anggota_id', 'user_id', 'nama_lengkap'] }
        ]
      });

      let remindersSent = 0;
      for (const angsuran of upcomingAngsurans) {
        const userId = angsuran.anggota_angsuran?.user_id;
        if (userId) {
          const tglFmt = new Date(angsuran.jatuh_tempo).toLocaleDateString('id-ID');
          const nominalFmt = parseFloat(angsuran.total_angsuran).toLocaleString('id-ID');

          await Notifikasi.create({
            user_id: userId,
            judul: 'Pengingat Jatuh Tempo Angsuran',
            pesan: `Angsuran ke-${angsuran.angsuran_ke} pinjaman ${angsuran.pinjaman?.nomor_pinjaman || ''} sebesar Rp ${nominalFmt} akan jatuh tempo pada ${tglFmt}.`,
            tipe: 'pengingat',
            link: '/angsuran'
          }).catch(e => console.log('Notification error (ignored):', e.message));

          remindersSent++;
        }
      }

      console.log(`✅ [CRON] Sent ${remindersSent} due date reminders`);
    } catch (error) {
      console.error('❌ [CRON] Error sending due date reminders:', error.message);
    }
  });

  console.log('⏰ Cron jobs started');
};

module.exports = { startCronJobs, generateMonthlySimpananWajib };
