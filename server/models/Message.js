const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    roomId: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: [true, "Message content is required"],
      trim: true,
      maxlength: [1000, "Message cannot exceed 1000 characters"],
    },
    messageType: {
      type: String,
      enum: ["text", "system", "join", "leave"],
      default: "text",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: Date,
    editedAt: Date,
    originalContent: String, // Store original content for edit history
  },
  {
    timestamps: true,
  }
);

// Index for better query performance
messageSchema.index({ roomId: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });

// Virtual for formatted timestamp
messageSchema.virtual("formattedTime").get(function () {
  return this.createdAt.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
});

// Method to mark message as deleted
messageSchema.methods.softDelete = function () {
  this.isDeleted = true;
  this.deletedAt = new Date();
  return this.save();
};

// Method to edit message
messageSchema.methods.edit = function (newContent) {
  this.originalContent = this.content;
  this.content = newContent;
  this.editedAt = new Date();
  return this.save();
};

module.exports = mongoose.model("Message", messageSchema);
