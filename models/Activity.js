
const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
    tenant:{type:mongoose.Schema.Types.ObjectId,ref:"Tenant",required:true},
    user:{type:mongoose.Schema.Types.ObjectId,ref:"User"},
    action:{type:String,required:true},
    file:{type:mongoose.Schema.Types.ObjectId,ref:"File"},
    details:{type:String,default:""}
},{timestamps:true});

module.exports = mongoose.model("Activity",activitySchema);
