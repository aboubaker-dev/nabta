const prisma = require('../config/db');

async function getMyPlants(req, res) {
  try {
    const plants = await prisma.plant.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, plants });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في جلب النباتات.' });
  }
}

async function getPlantDetails(req, res) {
  try {
    const plant = await prisma.plant.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        healthLogs: { orderBy: { recordedAt: 'asc' } },
        tasks: { orderBy: { dueDate: 'asc' } },
        scans: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    if (!plant) return res.status(404).json({ error: 'النبتة غير موجودة.' });
    res.json({ success: true, plant });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في جلب تفاصيل النبتة.' });
  }
}

// تصويرة قديمة كانت غير فالتيليفون، كتسجل هنا
async function savePhoto(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'المرجو إرفاق صورة النبتة.' });

    const photo = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const result = await prisma.plant.updateMany({
      where: { id: req.params.id, userId: req.user.id, photo: null },
      data: { photo },
    });
    res.json({ success: true, saved: result.count === 1 });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في حفظ الصورة.' });
  }
}

// كيتمسحو معاها المهام والسكانات ديالها
async function deletePlant(req, res) {
  try {
    const mine = { id: req.params.id, userId: req.user.id };
    const plant = await prisma.plant.findFirst({ where: mine });
    if (!plant) return res.status(404).json({ error: 'النبتة غير موجودة.' });

    await prisma.$transaction([
      prisma.plantScan.deleteMany({ where: { plantId: plant.id } }),
      prisma.plant.delete({ where: { id: plant.id } }),
    ]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في مسح النبتة.' });
  }
}

module.exports = { getMyPlants, getPlantDetails, savePhoto, deletePlant };
