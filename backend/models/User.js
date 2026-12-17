import mongoose from "mongoose";

const userSchema = mongoose.Schema(
  {
    name: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    passwordHash: {
        type: String,
        required: function () {
            return !this.googleId;
        },
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true,
    },
},
{
    timestamps: true,
}
);

const user = mongoose.model("User", userSchema);
export default user;