const Activity = require("../models/Activity");

const getActivities = async(req,res)=>{
    try{
        const activities = await Activity.find({
            tenant:req.tenantId
        })
        .populate("user","name rollNumber")
        .populate("file","originalName")
        .sort({createdAt:-1})
        .limit(100);

        res.status(200).json({
            count:activities.length,
            activities
        });

    }catch(error){
        console.error(error);
        res.status(500).json({
            message:"Could not fetch activity history."
        });
    }
};

module.exports = {getActivities};