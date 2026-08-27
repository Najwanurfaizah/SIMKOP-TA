const bcrypt = require('bcryptjs');
const { sequelize, User, SystemSettings, Role } = require('../src/models');

async function getOrCreateRole(namaRole) {
  const roleName = namaRole.toUpperCase();
  let role = await Role.findOne({ where: { nama_role: roleName } });
  if (!role) {
    role = await Role.create({ nama_role: roleName });
  }
  return role;
}

async function seed() {
  try {
    console.log('🌱 Starting database seeding...');

    // ========== SEED ROLES ==========
    const roleBendahara = await getOrCreateRole('BENDAHARA');
    const roleKetua = await getOrCreateRole('KETUA');
    const roleAnggota = await getOrCreateRole('ANGGOTA');

    // ========== SEED USERS ==========
    const hashedPassword = await bcrypt.hash('bendahara123', 10);
    const hashedPasswordKetua = await bcrypt.hash('ketua123', 10);

    // Create Bendahara account
    const [bendahara, bendaharaCreated] = await User.findOrCreate({
      where: { email: 'bendahara@simkop.com' },
      defaults: {
        email: 'bendahara@simkop.com',
        password: hashedPassword,
        role_id: roleBendahara.role_id,
        is_active: true
      }
    });

    if (bendaharaCreated) {
      console.log('✅ Bendahara account created (bendahara@simkop.com / bendahara123)');
    } else {
      console.log('ℹ️  Bendahara account already exists');
    }

    // Create Ketua account
    const [ketua, ketuaCreated] = await User.findOrCreate({
      where: { email: 'ketua@simkop.com' },
      defaults: {
        email: 'ketua@simkop.com',
        password: hashedPasswordKetua,
        role_id: roleKetua.role_id,
        is_active: true
      }
    });

    if (ketuaCreated) {
      console.log('✅ Ketua account created (ketua@simkop.com / ketua123)');
    } else {
      console.log('ℹ️  Ketua account already exists');
    }

    // ========== SEED SYSTEM SETTINGS ==========
    const defaultSettings = [
      { setting_key: 'simpanan_pokok', setting_value: '500000', description: 'Nominal Simpanan Pokok (Rp)' },
      { setting_key: 'simpanan_wajib', setting_value: '100000', description: 'Nominal Simpanan Wajib per bulan (Rp)' },
      { setting_key: 'jasa_pinjaman_persen', setting_value: '1.5', description: 'Persentase jasa pinjaman per bulan (%)' },
      { setting_key: 'max_lama_angsuran', setting_value: '36', description: 'Maksimum lama angsuran (bulan)' },
      { setting_key: 'max_pinjaman', setting_value: '50000000', description: 'Maksimum nominal pinjaman (Rp)' },
      { setting_key: 'nama_koperasi', setting_value: 'Koperasi Simpan Pinjam SIMKOP', description: 'Nama koperasi' },
      { setting_key: 'alamat_koperasi', setting_value: '-', description: 'Alamat koperasi' },
      { setting_key: 'telepon_koperasi', setting_value: '-', description: 'Nomor telepon koperasi' },
      { setting_key: 'email_koperasi', setting_value: '-', description: 'Email koperasi' }
    ];

    for (const setting of defaultSettings) {
      const [record, created] = await SystemSettings.findOrCreate({
        where: { setting_key: setting.setting_key },
        defaults: setting
      });
      if (created) {
        console.log(`✅ Setting "${setting.setting_key}" = ${setting.setting_value}`);
      }
    }

    console.log('\n🎉 Database seeding completed!');
    console.log('\n📋 Default Accounts:');
    console.log('   Bendahara: bendahara@simkop.com / bendahara123');
    console.log('   Ketua:     ketua@simkop.com / ketua123');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

seed();
