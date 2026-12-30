const express = require('express');
const { protect } = require('../middlewares/auth.middleware');
const { getWeeklyTasks, completeTask } = require('../controllers/task.controller');
const { getSmartWateringAdvice } = require('../services/weather.service');
const router = express.Router();

router.get('/week', protect, getWeeklyTasks);
router.patch('/:id/complete', protect, completeTask);
router.get('/weather-advice', protect, async (req, res) => {
  const { city, lang } = req.query;
  const advice = await getSmartWateringAdvice(city, lang);
  res.json({ success: true, advice });
});

module.exports = router;
