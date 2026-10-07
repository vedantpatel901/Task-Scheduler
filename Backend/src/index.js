const app = require('./app.js');
const { PORT } = require('./config/server.config.js');
const { sequelize } = require('./config/db.js');

const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connected');
    app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
};

start();