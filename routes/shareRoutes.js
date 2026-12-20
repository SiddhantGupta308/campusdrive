
const express = require("express");
const router = express.Router();

const {accessShare} = require("../controllers/shareController");

router.get("/:token",accessShare);

module.exports = router;
