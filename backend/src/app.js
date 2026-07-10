const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userTypeRoutes = require('./routes/userTypeRoutes');
const geoRoutes = require('./routes/geoRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const importerRoutes = require('./routes/importerRoutes');
const marketingAgentRoutes = require('./routes/marketingAgentRoutes');
const userRoutes = require('./routes/userRoutes');
const roleRoutes = require('./routes/roleRoutes');
const moduleRoutes = require('./routes/moduleRoutes');
const permissionRoutes = require('./routes/permissionRoutes');
const warehouseRoutes = require('./routes/warehouseRoutes');
const vehicleTypeRoutes = require('./routes/vehicleTypeRoutes');
const transporterRoutes = require('./routes/transporterRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
}

app.get('/health', (req, res) => {
  res.json({ success: true, message: 'WMS API is running', env: env.nodeEnv });
});

app.use('/api/auth', authRoutes);
app.use('/api/user-types', userTypeRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/importers', importerRoutes);
app.use('/api/marketing-agents', marketingAgentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/vehicle-types', vehicleTypeRoutes);
app.use('/api/transporters', transporterRoutes);
app.use('/api/vehicles', vehicleRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
