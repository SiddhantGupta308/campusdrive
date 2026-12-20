
const express = require("express");
const router = express.Router();

const {
    tenantSignup,
    memberSignup,
    login
} = require("../controllers/authController");

router.post("/tenant-signup", tenantSignup);
router.post("/member-signup", memberSignup);
router.post("/login", login);

module.exports = router;

