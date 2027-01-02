const express = require('express');
const controller = require('./debt.controller');

const router = express.Router();

router.get('/summary', controller.summary);

module.exports = router;