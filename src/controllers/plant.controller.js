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

module.exports = { getMyPlants, getPlantDetails };
