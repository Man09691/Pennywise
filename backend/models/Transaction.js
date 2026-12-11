import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
    {
        user: {

            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        sourceActionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PendingAction",
            default: null,
        },
        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        amount: {
            type: Number,
            required: true,
            min: 0,
        },
        type: {
            type: String,
            enum: ["income", "expense"],
            required: true,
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
            required: true,
        },
        date: {
            type: Date,
            default: Date.now,
        },

        // Optional note
        note: {
            type: String,
            trim: true,
            default: "",
        },// Soft delete
        isDeleted: {
            type: Boolean,
            default: false,
        },

        deletedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
)

// Prevent duplicate transactions from same AI action
transactionSchema.index(
  { sourceActionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      sourceActionId: { $type: "objectId" },
    },
  }
);

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1 });

const Transaction = mongoose.model(
  "Transaction",
  transactionSchema
);



export default Transaction;