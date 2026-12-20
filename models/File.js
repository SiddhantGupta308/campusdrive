
const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema({
    tenant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tenant",
        required: true
    },
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    originalName: {
        type: String,
        required: true
    },
    cloudinaryPublicId: {
        type: String,
        required: true
    },
    secureUrl: {
        type: String,
        required: true
    },
    resourceType: {
        type: String,
        required: true
    },
    mimeType: {
        type: String,
        required: true
    },
    size: {
        type: Number,
        required: true
    },
    version: {
        type: Number,
        required: true,
        default: 1
    },
    isLatest: {
        type: Boolean,
        default: true
    },
    contentHash: {
        type: String
    }
}, { timestamps: true });

fileSchema.index({ tenant: 1, originalName: 1, version: 1 }, { unique: true });

module.exports = mongoose.model("File", fileSchema);
