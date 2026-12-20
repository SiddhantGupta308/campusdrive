
const mongoose = require("mongoose");

const tenantSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    inviteCode: {
        type: String,
        required: true,
        unique: true
    },
    storageUsed: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

module.exports = mongoose.model("Tenant", tenantSchema);
