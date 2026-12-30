const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { registerSchema, loginSchema, nameSchema, passwordSchema } = require('../validators/schemas');

function sendUser(res, status, user) {
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.status(status).json({
    success: true,
    token,
    user: { id: user.id, name: user.name, email: user.email },
  });
}

async function register(req, res) {
  const form = registerSchema.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'المعلومات غير صحيحة.' });

  try {
    const { name, email, password } = form.data;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return res.status(409).json({ error: 'هذا البريد مستعمل من قبل.' });

    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10) },
    });
    sendUser(res, 201, user);
  } catch (error) {
    res.status(500).json({ error: 'خطأ في إنشاء الحساب.' });
  }
}

async function login(req, res) {
  const form = loginSchema.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'المعلومات غير صحيحة.' });

  try {
    const user = await prisma.user.findUnique({ where: { email: form.data.email } });
    if (!user) return res.status(404).json({ error: 'هذا البريد غير مسجل.' });

    const ok = await bcrypt.compare(form.data.password, user.password);
    if (!ok) return res.status(401).json({ error: 'كلمة السر غير صحيحة.' });

    sendUser(res, 200, user);
  } catch (error) {
    res.status(500).json({ error: 'خطأ في تسجيل الدخول.' });
  }
}

// شكون اللي داخل دابا + الأرقام ديال الصفحة Profile
async function me(req, res) {
  try {
    const userId = req.user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        createdAt: true,
        streakDays: true,
        lastActiveAt: true,
        badges: { select: { code: true } },
      },
    });
    if (!user) return res.status(401).json({ error: 'المرجو تسجيل الدخول.' });

    const [plants, scans, tasksDone] = await Promise.all([
      prisma.plant.count({ where: { userId } }),
      prisma.plantScan.count({ where: { userId } }),
      prisma.task.count({ where: { userId, isCompleted: true } }),
    ]);
    res.json({ success: true, user, stats: { plants, scans, tasksDone } });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في جلب الحساب.' });
  }
}

async function changeName(req, res) {
  const form = nameSchema.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'الاسم قصير بزاف.' });

  try {
    await prisma.user.update({ where: { id: req.user.id }, data: { name: form.data.name } });
    res.json({ success: true, name: form.data.name });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في تغيير الاسم.' });
  }
}

async function changePassword(req, res) {
  const form = passwordSchema.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'كلمة السر الجديدة قصيرة بزاف.' });

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const ok = user && (await bcrypt.compare(form.data.oldPassword, user.password));
    if (!ok) return res.status(403).json({ error: 'كلمة السر القديمة غير صحيحة.' });

    await prisma.user.update({
      where: { id: user.id },
      data: { password: await bcrypt.hash(form.data.newPassword, 10) },
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في تغيير كلمة السر.' });
  }
}

module.exports = { register, login, me, changeName, changePassword };
