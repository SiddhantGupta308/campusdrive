
const mongoose = require("mongoose");
const Membership = require("../models/Membership");

const checkTenantAccess = async(req,res,next)=>{
    try{
        const tenantId = req.params.tenantId || req.body.tenantId;

        if(!tenantId){
            return res.status(400).json({
                message:"Tenant ID is required."
            });
        }

        if(!mongoose.Types.ObjectId.isValid(tenantId)){
            return res.status(400).json({
                message:"Invalid tenant ID."
            });
        }

        const membership = await Membership.findOne({
            user:req.user._id,
            tenant:tenantId
        });

        if(!membership){
            return res.status(403).json({
                message:"Access denied. You are not a member of this tenant."
            });
        }

        req.membership = membership;
        req.tenantId = tenantId;

        next();

    }catch(error){
        console.error("Tenant middleware error:",error);

        return res.status(500).json({
            message:"Tenant access verification failed.",
            error:error.message
        });
    }
};

module.exports = checkTenantAccess;
