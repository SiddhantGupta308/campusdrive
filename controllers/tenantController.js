const Tenant = require("../models/Tenant");
const File = require("../models/File");
const config = require("../config/config");

const getUsage = async(req,res)=>{
    try{
        const tenant = await Tenant.findById(req.params.tenantId);

        if(!tenant){
            return res.status(404).json({
                message:"Tenant not found."
            });
        }

        const storageUsed = await File.aggregate([
            {$match:{tenant:tenant._id}},
            {$group:{_id:null,total:{$sum:"$size"}}}
        ]);

        const used = storageUsed.length ? storageUsed[0].total : 0;
        const quota = config.TENANT_QUOTA;

        res.status(200).json({
            storageUsed:used,
            quota,
            remaining:quota-used,
            usagePercentage:Number(((used/quota)*100).toFixed(2))
        });

    }catch(error){
        console.error(error);
        res.status(500).json({
            message:"Could not fetch storage usage."
        });
    }
};

module.exports = {getUsage};