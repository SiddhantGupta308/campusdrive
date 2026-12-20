
const File = require("../models/File");
const Tenant = require("../models/Tenant");
const cloudinary = require("../config/cloudinary");
const config = require("../config/config");
const {Readable} = require("stream");
const {randomUUID} = require("crypto");
const Activity = require("../models/Activity");

const uploadFile = async(req,res)=>{
    let reserved = false;
    let uploadedAsset = null;
    let savedFile = null;

    try{
        if(!req.file){
            return res.status(400).json({message:"Please select a file."});
        }

        const file = req.file;

        if(!config.ALLOWED_TYPES.includes(file.mimetype)){
            return res.status(400).json({message:"Only PDF, PNG, JPG and DOCX files are allowed."});
        }

        const tenantId = req.tenantId;

        const tenant = await Tenant.findOneAndUpdate(
            {
                _id:tenantId,
                storageUsed:{$lte:config.TENANT_QUOTA-file.size}
            },
            {$inc:{storageUsed:file.size}},
            {new:true}
        );

        if(!tenant){
            const current = await Tenant.findById(tenantId);
            if(!current){
                return res.status(404).json({message:"Tenant not found."});
            }

            return res.status(413).json({
                message:"Storage quota exceeded.",
                quota:config.TENANT_QUOTA,
                used:current.storageUsed,
                fileSize:file.size,
                available:Math.max(0,config.TENANT_QUOTA-current.storageUsed)
            });
        }

        reserved = true;

        const previous = await File.find({
            tenant:tenantId,
            originalName:file.originalname
        }).sort({version:-1}).limit(1);

        const version = previous.length ? previous[0].version+1 : 1;

        const resourceType = file.mimetype.startsWith("image/") ? "image" : "raw";
        const publicId = `campusdrive/${tenantId}/${randomUUID()}`;

        uploadedAsset = await new Promise((resolve,reject)=>{
            const stream = cloudinary.uploader.upload_stream(
                {public_id:publicId,resource_type:resourceType},
                (error,result)=>{
                    if(error) reject(error);
                    else resolve(result);
                }
            );
            Readable.from(file.buffer).pipe(stream);
        });

        const newFile = new File({
            tenant:tenantId,
            uploadedBy:req.user._id,
            originalName:file.originalname,
            cloudinaryPublicId:uploadedAsset.public_id,
            secureUrl:uploadedAsset.secure_url,
            resourceType,
            mimeType:file.mimetype,
            size:file.size,
            version,
            isLatest:true
        });

        savedFile = await newFile.save();

        await File.updateMany(
            {
                _id:{$ne:savedFile._id},
                tenant:tenantId,
                originalName:file.originalname,
                isLatest:true
            },
            {$set:{isLatest:false}}
        );

        const oldVersions = await File.find({
            tenant:tenantId,
            originalName:file.originalname,
            _id:{$ne:savedFile._id}
        }).sort({version:-1}).skip(config.MAX_VERSIONS);

        for(const oldFile of oldVersions){
            await cloudinary.uploader.destroy(
                oldFile.cloudinaryPublicId,
                {resource_type:oldFile.resourceType}
            );
            await File.findByIdAndDelete(oldFile._id);
            await Tenant.findByIdAndUpdate(tenantId,{
                $inc:{storageUsed:-oldFile.size}
            });
        }

        const finalTenant = await Tenant.findById(tenantId);

        res.status(201).json({
            message:"File uploaded successfully.",
            file:savedFile,
            storageUsed:finalTenant.storageUsed,
            quota:config.TENANT_QUOTA
        });

    }catch(error){
        console.error("Upload error:",error);

        if(savedFile){
            await File.findByIdAndDelete(savedFile._id);
        }

        if(uploadedAsset){
            try{
                await cloudinary.uploader.destroy(
                    uploadedAsset.public_id,
                    {resource_type:uploadedAsset.resource_type}
                );
            }catch(e){
                console.error("Cloudinary cleanup failed:",e.message);
            }
        }

        if(reserved){
            await Tenant.findByIdAndUpdate(req.tenantId,{
                $inc:{storageUsed:-req.file.size}
            });
        }

        res.status(500).json({
    message:"File upload failed.",
    error:error.message
});
    }
};

const listFiles = async(req,res)=>{
    try{
        const files = await File.find({
            tenant:req.tenantId,
            isLatest:true
        }).sort({createdAt:-1}).select("-secureUrl -cloudinaryPublicId");

        res.json({files});
    }catch(error){
        res.status(500).json({message:"Could not retrieve files."});
    }
};


const downloadFile = async(req,res)=>{
    try{
        const file = await File.findOne({
            _id:req.params.fileId,
            tenant:req.tenantId
        });

        if(!file){
            return res.status(404).json({
                message:"File not found."
            });
        }

        await Activity.create({
            tenant:req.tenantId,
            user:req.user._id,
            action:"download",
            file:file._id
        });

        res.status(200).json({
            message:"Download link generated.",
            url:file.secureUrl
        });

    }catch(error){
        console.error("Download error:",error);
        res.status(500).json({
            message:"Download failed."
        });
    }
};


const deleteFile = async(req,res)=>{
    try{
        const file = await File.findOne({
            _id:req.params.fileId,
            tenant:req.tenantId
        });

        if(!file){
            return res.status(404).json({message:"File not found."});
        }

        const versions = await File.find({
            tenant:req.tenantId,
            originalName:file.originalName
        });

        let freedBytes = 0;

        for(const version of versions){
            await cloudinary.uploader.destroy(
                version.cloudinaryPublicId,
                {resource_type:version.resourceType}
            );

            freedBytes += version.size;
        }

        await File.deleteMany({
            tenant:req.tenantId,
            originalName:file.originalName
        });

        await Tenant.findByIdAndUpdate(req.tenantId,{
            $inc:{storageUsed:-freedBytes}
        });

        await Activity.create({
            tenant:req.tenantId,
            user:req.user._id,
            action:"delete",
            details:`Deleted ${versions.length} version(s) of ${file.originalName}`
        });

        res.json({
            message:"File and all its versions deleted successfully.",
            deletedVersions:versions.length,
            freedBytes
        });

    }catch(error){
        console.error("Delete error:",error);
        res.status(500).json({message:"File deletion failed."});
    }
};

const getVersions = async(req,res)=>{
    try{
        const file = await File.findOne({
            _id:req.params.fileId,
            tenant:req.tenantId
        });

        if(!file){
            return res.status(404).json({message:"File not found."});
        }

        const versions = await File.find({
            tenant:req.tenantId,
            originalName:file.originalName
        }).sort({version:-1}).select("-secureUrl -cloudinaryPublicId");

        res.json({versions});

    }catch(error){
        console.error(error);
        res.status(500).json({message:"Could not retrieve versions."});
    }
};

const restoreVersion = async(req,res)=>{
    try{
        const currentFile = await File.findOne({
            _id:req.params.fileId,
            tenant:req.tenantId
        });

        if(!currentFile){
            return res.status(404).json({message:"File not found."});
        }

        const targetVersion = await File.findOne({
            _id:req.params.versionId,
            tenant:req.tenantId,
            originalName:currentFile.originalName
        });

        if(!targetVersion){
            return res.status(404).json({message:"Version not found."});
        }

        await File.updateMany(
            {
                tenant:req.tenantId,
                originalName:currentFile.originalName
            },
            {$set:{isLatest:false}}
        );

        targetVersion.isLatest = true;
        await targetVersion.save();

        await Activity.create({
            tenant:req.tenantId,
            user:req.user._id,
            action:"restore",
            file:targetVersion._id,
            details:`Restored version ${targetVersion.version}`
        });

        res.json({
            message:"File version restored successfully.",
            restoredVersion:targetVersion.version
        });

    }catch(error){
        console.error(error);
        res.status(500).json({message:"Could not restore version."});
    }
};

module.exports = {
    uploadFile,
    listFiles,
    downloadFile,
    deleteFile,
    getVersions,
    restoreVersion
};
