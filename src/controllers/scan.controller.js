const prisma = require('../config/db');
const { analyzePlantImage } = require('../services/ai.service');
const { scanBodySchema } = require('../validators/schemas');

async function scanPlant(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'المرجو إرفاق صورة النبتة.' });
    }

    const { scanTarget, lang, plantId } = scanBodySchema.parse(req.body);
    const userId = req.user.id;

    // النبتة خاصها تكون ديال هاد المستخدم
    let before = null;
    if (plantId) {
      before = await prisma.plant.findFirst({ where: { id: plantId, userId } });
      if (!before) return res.status(404).json({ error: 'النبتة غير موجودة.' });
    }

    // 1. تحليل الصورة بالذكاء الاصطناعي
    const aiResult = await analyzePlantImage(req.file.buffer, req.file.mimetype, scanTarget, lang);

    const photo = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;

    // 2. إنشاء أو تحديث النبتة فـ قاعدة البيانات
    let plant;
    if (plantId) {
      plant = await prisma.plant.update({
        where: { id: plantId },
        data: {
          healthScore: aiResult.healthScore,
          status: aiResult.status,
          photo,
        },
      });
    } else {
      plant = await prisma.plant.create({
        data: {
          userId,
          name: aiResult.plantName,
          scientificName: aiResult.scientificName,
          healthScore: aiResult.healthScore,
          status: aiResult.status,
          waterNeeds: aiResult.waterNeeds,
          lightNeeds: aiResult.lightNeeds,
          photo,
        },
      });
    }

    // 3. تسجيل نقطة فـ منحنى الصحة (Health Graph)
    await prisma.healthLog.create({
      data: {
        plantId: plant.id,
        score: aiResult.healthScore,
      },
    });

    // 4. حفظ سجل السكان
    const scan = await prisma.plantScan.create({
      data: {
        userId,
        plantId: plant.id,
        scanTarget: scanTarget || aiResult.photoShows,
        healthScore: aiResult.healthScore,
        diagnosis: aiResult.diagnosis,
        checksJson: aiResult.checks,
      },
    });

    // 5. إنشاء الـ 3 مهام المقترحة تلقائياً
    const tasksToCreate = aiResult.suggestedTasks.map((t) => {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (t.daysFromNow || 0));
      return {
        userId,
        plantId: plant.id,
        title: t.title,
        category: t.category,
        dueDate,
      };
    });

    // إلا عاودنا السكان لنفس النبتة، المهام الجديدة كتعوض القدام
    await prisma.task.deleteMany({ where: { plantId: plant.id, isCompleted: false } });
    await prisma.task.createMany({ data: tasksToCreate });

    // 6. الأوسمة: أول سكان، ونبتة كانت مريضة وبرات
    const saved = before && before.status !== 'healthy' && plant.status === 'healthy';
    const codes = saved ? ['FIRST_SCAN', 'PLANT_SAVED'] : ['FIRST_SCAN'];
    for (const code of codes) {
      const badge = { userId, code };
      if (!(await prisma.badge.findFirst({ where: badge }))) await prisma.badge.create({ data: badge });
    }

    res.status(201).json({
      success: true,
      scan,
      plant,
      aiDetails: aiResult,
    });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.errors || error.message || 'وقع خطأ أثناء تحليل النبتة.' });
  }
}

module.exports = { scanPlant };
