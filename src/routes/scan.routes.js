const express = require('express');
const { protect } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');
const { scanPlant } = require('../controllers/scan.controller');
const router = express.Router();

router.post('/', protect, upload.single('image'), scanPlant);

module.exports = router;
