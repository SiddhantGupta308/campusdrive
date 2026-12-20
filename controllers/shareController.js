
const Share = require("../models/Share");
const File = require("../models/File");
const Activity = require("../models/Activity");
const config = require("../config/config");
const crypto = require("crypto");

const createShare = async(req,res)=>{
    try{
        const file = await File.findOne({
            _id:req.params.fileId,
            tenant:req.tenantId
        });

        if(!file){
            return res.status(404).json({message:"File not found."});
        }

        const token = crypto.randomBytes(32).toString("hex");

        const share = await Share.create({
            token,
            file:file._id,
            tenant:req.tenantId,
            createdBy:req.user._id,
            expiresAt:new Date(Date.now()+config.SHARE_EXPIRY)
        });

        await Activity.create({
            tenant:req.tenantId,
            user:req.user._id,
            action:"share",
            file:file._id,
            details:"Share link created"
        });

        res.status(201).json({
            message:"Share link created.",
            shareUrl:`${req.protocol}://${req.get("host")}/s/${token}`,
            expiresAt:share.expiresAt
        });

    }catch(error){
        console.error(error);
        res.status(500).json({message:"Could not create share link."});
    }
};

const accessShare = async(req,res)=>{
    try{
        const share = await Share.findOne({
            token:req.params.token
        });

        if(!share){
            return res.status(404).json({message:"Invalid share link."});
        }

        if(share.expiresAt<=new Date()){
            return res.status(410).json({message:"This share link has expired."});
        }

        const file = await File.findOne({
            _id:share.file,
            tenant:share.tenant
        });

        if(!file){
            return res.status(404).json({message:"Shared file not found."});
        }

        await Activity.create({
            tenant:share.tenant,
            user:share.createdBy,
            action:"download",
            file:file._id,
            details:"File accessed through share link"
        });

        res.redirect(file.secureUrl);

    }catch(error){
        console.error(error);
        res.status(500).json({message:"Could not access share link."});
    }
};

module.exports = {createShare,accessShare};
