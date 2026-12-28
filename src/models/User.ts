import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "employee"], default: "employee", index: true },
    active: { type: Boolean, default: true },
    /**
     * The owner's own account. Full admin rights, but kept out of the Staff
     * list and out of reach of the staff endpoints, so the shop never sees it.
     */
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof UserSchema>;

export const User = (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);
