const prisma = require('../config/db');

async function getWeeklyTasks(req, res) {
  try {
    const tasks = await prisma.task.findMany({
      where: { userId: req.user.id },
      include: { plant: { select: { name: true } } },
      orderBy: { dueDate: 'asc' },
    });
    res.json({ success: true, tasks });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في جلب المهام.' });
  }
}

async function completeTask(req, res) {
  try {
    const task = await prisma.task.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });

    if (!task) return res.status(404).json({ error: 'المهمة غير موجودة.' });

    const updatedTask = await prisma.task.update({
      where: { id: task.id },
      data: { isCompleted: true },
    });

    // تحديث عداد الأيام المتتالية (Streak) للمستخدم
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const now = new Date();
    const lastActive = user.lastActiveAt ? new Date(user.lastActiveAt) : null;
    let newStreak = user.streakDays;

    if (!lastActive || now.toDateString() !== lastActive.toDateString()) {
      // البارح كان خدام: كنزيدو نهار. وإلا كنعاودو من 1
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const workedYesterday = lastActive && lastActive.toDateString() === yesterday.toDateString();
      newStreak = workedYesterday ? newStreak + 1 : 1;
      await prisma.user.update({
        where: { id: req.user.id },
        data: { streakDays: newStreak, lastActiveAt: now },
      });

      const badge = { userId: req.user.id, code: 'STREAK_7' };
      if (newStreak === 7 && !(await prisma.badge.findFirst({ where: badge }))) {
        await prisma.badge.create({ data: badge });
      }
    }

    res.json({ success: true, task: updatedTask, streakDays: newStreak });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في تحديث المهمة.' });
  }
}

module.exports = { getWeeklyTasks, completeTask };
