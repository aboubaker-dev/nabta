const express = require('express');
const { protect } = require('../middlewares/auth.middleware');
const { register, login, me, changeName, changePassword } = require('../controllers/auth.controller');
const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, me);
router.patch('/me', protect, changeName);
router.patch('/password', protect, changePassword);

module.exports = router;
