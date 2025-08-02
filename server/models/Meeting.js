const mongoose = require("mongoose");

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Meeting title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    participants: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        email: String,
        name: String,
        joined: {
          type: Boolean,
          default: false,
        },
        joinedAt: Date,
      },
    ],
    scheduledFor: {
      type: Date,
      required: true,
    },
    duration: {
      type: Number, // in minutes
      default: 60,
    },
    isInstant: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["scheduled", "ongoing", "completed", "cancelled"],
      default: "scheduled",
    },
    startedAt: Date,
    endedAt: Date,
    maxParticipants: {
      type: Number,
      default: 10,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    settings: {
      allowChat: {
        type: Boolean,
        default: true,
      },
      allowScreenShare: {
        type: Boolean,
        default: true,
      },
      allowRecording: {
        type: Boolean,
        default: false,
      },
      muteOnEntry: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Generate room ID before saving
meetingSchema.pre("save", function (next) {
  if (!this.roomId) {
    this.roomId = generateRoomId();
  }
  next();
});

// Generate a unique room ID
function generateRoomId() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 10; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Virtual for checking if meeting is active
meetingSchema.virtual("isActive").get(function () {
  if (this.isInstant) return this.status === "ongoing";

  const now = new Date();
  const startTime = new Date(this.scheduledFor);
  const endTime = new Date(startTime.getTime() + this.duration * 60000);

  return now >= startTime && now <= endTime && this.status === "ongoing";
});

// Virtual for checking if meeting is upcoming
meetingSchema.virtual("isUpcoming").get(function () {
  if (this.isInstant) return false;

  const now = new Date();
  const startTime = new Date(this.scheduledFor);

  return now < startTime && this.status === "scheduled";
});

// Index for better query performance
meetingSchema.index({ creator: 1, scheduledFor: -1 });
meetingSchema.index({ roomId: 1 });
meetingSchema.index({ status: 1, scheduledFor: 1 });

module.exports = mongoose.model("Meeting", meetingSchema);
