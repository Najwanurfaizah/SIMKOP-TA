const { sequelize } = require('./src/models');

async function alterTables() {
  try {
    await sequelize.authenticate();
    console.log('✅ Connected to database');

    try {
      await sequelize.query(`
        ALTER TABLE pinjaman
        ADD COLUMN tanda_tangan_ketua LONGTEXT NULL AFTER catatan_ketua;
      `);
      console.log('✅ Added tanda_tangan_ketua to pinjaman');
    } catch(e) { console.log('Warning (might already exist):', e.message); }

    try {
      await sequelize.query(`
        ALTER TABLE pengunduran_diri
        ADD COLUMN bukti_transfer VARCHAR(255) NULL AFTER no_rekening_pengembalian;
      `);
      console.log('✅ Added bukti_transfer to pengunduran_diri');
    } catch(e) { console.log('Warning (might already exist):', e.message); }

  } catch (error) {
    console.error('❌ Error connecting to db:', error);
  } finally {
    await sequelize.close();
  }
}

alterTables();
