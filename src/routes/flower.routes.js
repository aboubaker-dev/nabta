const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { getFlowers, plantFlower } = require('../controllers/flower.controller');
const router = express.Router();

// بلا حساب: أي واحد سكانا الـ QR يقدر يزرع. داكشي علاش كاين حد
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, message: { error: 'محاولات كثيرة، حاول لاحقاً.' } });

router.get('/', getFlowers);
router.post('/', limiter, plantFlower);

module.exports = router;
