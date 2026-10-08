module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('transaksi', {
      transaksi_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      simpanan_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'simpanan',
          key: 'simpanan_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      angsuran_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'angsuran',
          key: 'angsuran_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tipe: {
        type: Sequelize.ENUM('simpanan_pokok', 'simpanan_wajib', 'simpanan_sukarela', 'angsuran'),
        allowNull: false,
      },
      jumlah: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      midtrans_order_id: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true,
      },
      midtrans_transaction_id: {
        type: Sequelize.STRING(100),
      },
      payment_type: {
        type: Sequelize.STRING(50),
      },
      transaction_status: {
        type: Sequelize.STRING(50),
      },
      fraud_status: {
        type: Sequelize.STRING(50),
      },
      status_code: {
        type: Sequelize.STRING(10),
      },
      snap_token: {
        type: Sequelize.TEXT,
      },
      redirect_url: {
        type: Sequelize.TEXT,
      },
      status: {
        type: Sequelize.ENUM('pending', 'settlement', 'expire', 'cancel', 'deny', 'failure'),
        defaultValue: 'pending',
      },
      paid_at: {
        type: Sequelize.DATE,
      },
      raw_response: {
        type: Sequelize.TEXT,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('transaksi');
  }
};
