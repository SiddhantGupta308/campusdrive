
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const checkTenantAccess = require("../middleware/tenantMiddleware");
const upload = require("../middleware/uploadMiddleware");
const {createShare} = require("../controllers/shareController");
const {getActivities} = require("../controllers/activityController");

const {
    uploadFile,
    listFiles,
    downloadFile,
    deleteFile,
    getVersions,
    restoreVersion
} = require("../controllers/fileController");

router.use("/:tenantId",protect,checkTenantAccess);

router.post("/:tenantId",(req,res,next)=>{
    upload.single("file")(req,res,(err)=>{
        if(err){
            if(err.code==="LIMIT_FILE_SIZE"){
                return res.status(413).json({
                    message:"File exceeds the 15 MB upload limit."
                });
            }
            return res.status(400).json({message:err.message});
        }
        next();
    });
},uploadFile);

router.get("/:tenantId",listFiles);

router.get("/:tenantId/:fileId/download",downloadFile);

router.delete("/:tenantId/:fileId",deleteFile);
router.post("/:tenantId/:fileId/share",createShare);
router.get("/:tenantId/activities",getActivities);
router.get("/:tenantId/:fileId/versions",getVersions);

router.post("/:tenantId/:fileId/restore/:versionId",restoreVersion);
module.exports = router;
