const prisma = require('../config/db');
const { flowerSchema } = require('../validators/schemas');

// آخر 24 وردة، باش الـ PC يرسمهم فالجنينة
async function getFlowers(req, res) {
  try {
    const flowers = await prisma.flower.findMany({ orderBy: { createdAt: 'desc' }, take: 24 });
    const total = await prisma.flower.count();
    res.json({ success: true, total, flowers });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في جلب الورود.' });
  }
}

async function plantFlower(req, res) {
  const form = flowerSchema.safeParse(req.body);
  if (!form.success) return res.status(400).json({ error: 'المرجو كتابة اسم من 1 إلى 16 حرفا واختيار لون.' });

  try {
    const flower = await prisma.flower.create({ data: form.data });
    res.status(201).json({ success: true, flower });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في زرع الوردة.' });
  }
}

module.exports = { getFlowers, plantFlower };
