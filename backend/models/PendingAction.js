
import mongoose from "mongoose";

const pendingActionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        status: {
            type: String,
            enum: [
                "PENDING",
                "PROCESSING",
                "CONFIRMED",
                "CANCELLED",
                "FAILED",
            ],
            default: "PENDING",
            required: true,
        },

        // Proposed transaction details awaiting user confirmation
        draft: {
            title: {
                type: String,
                trim: true,
                default: "",
            },
            amount: {
                type: Number,
                min: 0,
                default: null,
            },
            type: {
                type: String,
                enum: ["income", "expense"],
                default: null,
            },
            category: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Category",
                default: null,
            },
            categoryName: {
                type: String,
                trim: true,
                default: "",
            },
            paymentMethod: {
                type: String,
                enum: [
                    "Cash",
                    "UPI",
                    "Debit Card",
                    "Credit Card",
                    "Bank Transfer",
                    "Cheque",
                    "ATM",
                    "Other",
                ],
                default: null,
            },
            date: {
                type: Date,
                default: null,
            },
            note: {
                type: String,
                trim: true,
                default: "",
            },
        },

        // Fields the user still needs to provide
        missingFields: {
            type: [String],
            default: [],
        },

        // Optional new category proposal; not created until confirmation
        newCategory: {
            name: {
                type: String,
                trim: true,
                default: "",
            },
            type: {
                type: String,
                enum: ["income", "expense"],
                default: null,
            },
        },

        // Prevent processing the same action more than once
        processingStartedAt: {
            type: Date,
            default: null,
        },
        confirmedAt: {
            type: Date,
            default: null,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

const PendingAction = mongoose.model(
    "PendingAction",
    pendingActionSchema
);

export default PendingAction;
