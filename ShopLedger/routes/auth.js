var express = require('express');
var config = require('../config');
var auth = require('../lib/auth');

var router = express.Router();

router.post('/login', auth.createLoginHandler(config.adminKey));
router.get('/status', auth.createStatusHandler(config.adminKey));
router.post('/logout', auth.createLogoutHandler);

module.exports = router;
