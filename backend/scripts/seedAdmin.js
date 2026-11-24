const { sequelize, User, Role } = require('../src/models');
const bcrypt = require('bcryptjs');

async function seedAdmin() {
  try {
    await sequelize.authenticate();
    console.log('✅ Terhubung ke database.');

    // 1. Pastikan role ADMIN ada
    let [roleAdmin] = await Role.findOrCreate({
      where: { nama_role: 'ADMIN' },
      defaults: { nama_role: 'ADMIN' }
    });

    console.log(`✅ Role ADMIN siap (role_id: ${roleAdmin.role_id}).`);

    // 2. Buat atau perbarui akun admin
    const email = 'admin@simkop.com';
    const plainPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const [adminUser, created] = await User.findOrCreate({
      where: { email },
      defaults: {
        email,
        password: hashedPassword,
        nama_lengkap: 'Administrator SIMKOP',
        role_id: roleAdmin.role_id,
        is_active: true,
        email_verified_at: new Date()
      }
    });

    if (!created) {
      // Jika akun sudah ada sebelumnya, pastikan role dan passwordnya up to date
      await adminUser.update({
        role_id: roleAdmin.role_id,
        password: hashedPassword,
        is_active: true
      });
      console.log('✅ Akun Admin yang sudah ada berhasil diperbarui!');
    } else {
      console.log('✅ Akun Admin baru berhasil dibuat!');
    }

    console.log('\n=========================================');
    console.log('🔑 KREDENSIAL LOGIN ADMIN SIMKOP:');
    console.log(`   Email   : ${email}`);
    console.log(`   Password: ${plainPassword}`);
    console.log('=========================================\n');
    process.exit(0);
  } catch (error) {
    console.error('❌ Gagal membuat akun admin:', error.message);
    process.exit(1);
  }
}

seedAdmin();
