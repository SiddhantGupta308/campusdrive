
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const path = require("path");
const config = require("./config/config");
const authRoutes = require("./routes/authRoutes");
const fileRoutes = require("./routes/fileRoutes");
const shareRoutes = require("./routes/shareRoutes");
const tenantRoutes = require("./routes/tenantRoutes");

const app = express();

app.use(helmet({
    contentSecurityPolicy:{
        directives:{
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "script-src-attr":["'unsafe-inline'"]
        }
    }
}));
app.use(express.json());
app.use(express.urlencoded({extended:true}));

app.use(express.static(path.join(__dirname,"public")));

app.use("/api/auth", authRoutes);
app.use("/api/files", fileRoutes);
app.use("/s",shareRoutes);
app.use("/api/tenants",tenantRoutes);

app.get("/health",(req,res)=>{
    res.status(200).json({
        status:"ok",
        roll_no:process.env.ROLL_NO || "PENDING",
        problem:config.PROBLEM,
        commit:process.env.RENDER_GIT_COMMIT || "local",
        database:mongoose.connection.readyState === 1 ? "connected" : "disconnected"
    });
});

app.get("/",(req,res)=>{
    res.send("CampusDrive API is running");
});



mongoose.connect(process.env.MONGO_URI)
.then(async()=>{
    console.log("MongoDB connected successfully");
    console.log("DATABASE:", mongoose.connection.name);
    console.log("HOST:", mongoose.connection.host);

    const Tenant = require("./models/Tenant");
    console.log("TENANT COUNT:", await Tenant.countDocuments());
})
.catch(err=>{
    console.log("MongoDB connection error:",err.message);
});
const PORT = process.env.PORT || 3000;

app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`);
});
