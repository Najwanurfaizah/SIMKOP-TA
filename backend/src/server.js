const app = require('./app');
const { sequelize } = require('./models');
const { startCronJobs } = require('./services/cronService');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Database connected successfully');

    // Start cron jobs
    startCronJobs();

    app.listen(PORT, () => {
      console.log(`\n🚀 SIMKOP Server running on http://localhost:${PORT}`);
      console.log(`📋 API Endpoints:`);
      console.log(`   POST   /api/auth/register`);
      console.log(`   POST   /api/auth/login`);
      console.log(`   GET    /api/dashboard`);
      console.log(`   GET    /api/health`);
      console.log(`\n💡 Midtrans Client Key: ${process.env.MIDTRANS_CLIENT_KEY}`);
    });
  } catch (error) {
    console.error('❌ Server startup failed:', error.message);
    process.exit(1);
  }
};

startServer();
