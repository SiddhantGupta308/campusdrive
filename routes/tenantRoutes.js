const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const checkTenantAccess = require("../middleware/tenantMiddleware");
const {getUsage} = require("../controllers/tenantController");

router.get("/:tenantId/usage",protect,checkTenantAccess,getUsage);

module.exports = router;