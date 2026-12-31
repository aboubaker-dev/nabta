const os = require('os');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');

const authRoutes = require('./routes/auth.routes');
const scanRoutes = require('./routes/scan.routes');
const plantRoutes = require('./routes/plant.routes');
const taskRoutes = require('./routes/task.routes');
const flowerRoutes = require('./routes/flower.routes');

const app = express();
app.set('trust proxy', 'loopback'); // باش يخدم مع رابط https ديال VS Code

// 1. Security Middlewares
// upgradeInsecureRequests: null باش الموقع يتحل من التيليفون بـ http
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(cors());
app.use(express.json({ limit: '10kb' })); // حماية من إرسال بيانات JSON ضخمة

// قبل الحد ديال الطلبات: الـ PC كيسول على الورود كل جوج ثواني
app.use('/api/flowers', flowerRoutes);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600, // كل صفحة كتدير 2 ولا 3 ديال الطلبات
  message: { error: 'تجاوزت الحد المسموح به من الطلبات، حاول لاحقاً.' },
});
app.use('/api/', limiter);

// ضد اللي كيجرب بزاف ديال المودباسات
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/password'], rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { error: 'محاولات كثيرة، حاول لاحقاً.' } }));

// 2. Routes
app.use('/api/auth', authRoutes);
app.use('/api/scans', scanRoutes);
app.use('/api/plants', plantRoutes);
app.use('/api/tasks', taskRoutes);

// العنوان ديال هاد الـ PC فالويفي، باش التيليفون يحل التطبيق (QR)
app.get('/api/address', (req, res) => {
  // الرابط ديال https من Ports، مكتوب فـ .env
  if (process.env.APP_URL) return res.json({ address: process.env.APP_URL });

  const networks = Object.entries(os.networkInterfaces())
    .filter(([name]) => !/virtual|vethernet|vmware|vbox|wsl|docker/i.test(name))
    .flatMap(([, addresses]) => addresses)
    .filter(address => address.family === 'IPv4' && !address.internal);
  const wifi = networks.find(address => address.address.startsWith('192.168.')) || networks[0];
  res.json({ address: wifi ? `http://${wifi.address}:${req.socket.localPort}` : null });
});

// الـ front
app.use(express.static(path.join(__dirname, '../public')));

// 3. Global Error Handler (لأخطاء Multer وغيرها)
app.use((err, req, res, next) => {
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

module.exports = app;
