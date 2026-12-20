
const mongoose = require("mongoose");

const shareSchema = new mongoose.Schema({
    token:{type:String,required:true,unique:true},
    file:{type:mongoose.Schema.Types.ObjectId,ref:"File",required:true},
    tenant:{type:mongoose.Schema.Types.ObjectId,ref:"Tenant",required:true},
    createdBy:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},
    expiresAt:{type:Date,required:true}
},{timestamps:true});

module.exports = mongoose.model("Share",shareSchema);
