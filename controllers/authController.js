
const User = require("../models/User");
const Tenant = require("../models/Tenant");
const Membership = require("../models/Membership");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const generateToken = (userId) => {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );
};

const tenantSignup = async (req, res) => {
    try {
        const { name, rollNumber, email, password, tenantName } = req.body;

        if (!name || !rollNumber || !email || !password || !tenantName) {
            return res.status(400).json({ message: "All fields are required" });
        }

        if (password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }

        const existingUser = await User.findOne({
            $or: [{ email }, { rollNumber }]
        });

        if (existingUser) {
            return res.status(409).json({ message: "Email or roll number already registered" });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name,
            rollNumber,
            email,
            password: hashedPassword
        });

        const inviteCode = require("crypto").randomBytes(4).toString("hex").toUpperCase();

        const tenant = await Tenant.create({
            name: tenantName,
            inviteCode
        });

        await Membership.create({
            user: user._id,
            tenant: tenant._id,
            role: "owner"
        });

        const token = generateToken(user._id);

        res.status(201).json({
            message: "Tenant created successfully",
            token,
            user: {
                id: user._id,
                name: user.name,
                rollNumber: user.rollNumber,
                email: user.email
            },
            tenant: {
                id: tenant._id,
                name: tenant.name,
                inviteCode: tenant.inviteCode
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Signup failed", error: error.message });
    }
};

const memberSignup = async (req, res) => {
    try {
        const { name, rollNumber, email, password, inviteCode } = req.body;

        if (!name || !rollNumber || !email || !password || !inviteCode) {
            return res.status(400).json({ message: "All fields are required" });
        }

        if (password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters" });
        }

        const tenant = await Tenant.findOne({
            inviteCode: inviteCode.trim().toUpperCase()
        });

        if (!tenant) {
            return res.status(404).json({ message: "Invalid invite code" });
        }

        const existingUser = await User.findOne({
            $or: [{ email }, { rollNumber }]
        });

        if (existingUser) {
            return res.status(409).json({ message: "Email or roll number already registered" });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name,
            rollNumber,
            email,
            password: hashedPassword
        });

        await Membership.create({
            user: user._id,
            tenant: tenant._id,
            role: "member"
        });

        const token = generateToken(user._id);

        res.status(201).json({
            message: "Joined tenant successfully",
            token,
            user: {
                id: user._id,
                name: user.name,
                rollNumber: user.rollNumber,
                email: user.email
            },
            tenant: {
                id: tenant._id,
                name: tenant.name
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Signup failed", error: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email: email.toLowerCase() });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const memberships = await Membership.find({
            user: user._id
        }).populate("tenant", "name");

        const token = generateToken(user._id);

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                rollNumber: user.rollNumber,
                email: user.email
            },
            memberships
        });
    } catch (error) {
        res.status(500).json({ message: "Login failed", error: error.message });
    }
};

module.exports = { tenantSignup, memberSignup, login };
