import mongoose from "mongoose";
import { toJsonPlugin } from "#db/toJsonPlugin.js";

const certificateSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 64,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        orgId: { type: mongoose.Schema.Types.ObjectId, ref: "Organisation" },
        courseId: { type: String, required: true, trim: true, maxlength: 64 },
        courseTitle: {
            type: String,
            required: true,
            trim: true,
            maxlength: 300,
        },
        learnerName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },
        issuedAt: { type: Date, default: Date.now },
        revokedAt: { type: Date },
    },
    { timestamps: true, collection: "certificates" }
);

// The public verification lookup, and one certificate per learner and course (issuing is idempotent).
certificateSchema.index(
    { code: 1 },
    { unique: true, name: "certificates_code_uq" }
);
certificateSchema.index(
    { userId: 1, courseId: 1 },
    { unique: true, name: "certificates_userId_courseId_uq" }
);
certificateSchema.plugin(toJsonPlugin);

export const Certificate = mongoose.model("Certificate", certificateSchema);
