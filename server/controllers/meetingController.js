const Meeting = require("../models/Meeting");
const User = require("../models/User");
const { validationResult } = require("express-validator");

// Create a new meeting
const createMeeting = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const {
      title,
      description,
      scheduledFor,
      duration,
      participants,
      isInstant,
      settings,
    } = req.body;

    // For instant meetings, set scheduledFor to now
    const meetingTime = isInstant ? new Date() : new Date(scheduledFor);

    const meeting = new Meeting({
      title,
      description,
      scheduledFor: meetingTime,
      duration: duration || 60,
      creator: req.user._id,
      isInstant: isInstant || false,
      participants: participants || [],
      settings: settings || {},
    });

    await meeting.save();

    // Populate creator details
    await meeting.populate("creator", "name email avatar");

    res.status(201).json({
      success: true,
      message: "Meeting created successfully",
      data: { meeting },
    });
  } catch (error) {
    console.error("Create meeting error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Get user's meetings
const getMyMeetings = async (req, res) => {
  try {
    const { status, limit = 20, page = 1 } = req.query;

    const query = { creator: req.user._id };

    if (status) {
      query.status = status;
    }

    const meetings = await Meeting.find(query)
      .populate("creator", "name email avatar")
      .populate("participants.user", "name email avatar")
      .sort({ scheduledFor: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Meeting.countDocuments(query);

    res.json({
      success: true,
      data: {
        meetings,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / parseInt(limit)),
          hasMore: parseInt(page) * parseInt(limit) < total,
        },
      },
    });
  } catch (error) {
    console.error("Get meetings error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Get a specific meeting
const getMeeting = async (req, res) => {
  try {
    const { id } = req.params;

    const meeting = await Meeting.findById(id)
      .populate("creator", "name email avatar")
      .populate("participants.user", "name email avatar");

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Check if user is creator or participant
    const isCreator =
      meeting.creator._id.toString() === req.user._id.toString();
    const isParticipant = meeting.participants.some(
      (p) => p.user && p.user._id.toString() === req.user._id.toString()
    );

    if (!isCreator && !isParticipant) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.json({
      success: true,
      data: { meeting },
    });
  } catch (error) {
    console.error("Get meeting error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Get meeting by room ID
const getMeetingByRoomId = async (req, res) => {
  try {
    const { roomId } = req.params;

    const meeting = await Meeting.findOne({ roomId })
      .populate("creator", "name email avatar")
      .populate("participants.user", "name email avatar");

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    res.json({
      success: true,
      data: { meeting },
    });
  } catch (error) {
    console.error("Get meeting by room ID error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Update meeting
const updateMeeting = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Check if user is the creator
    if (meeting.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the creator can update this meeting",
      });
    }

    // Don't allow updating if meeting has started
    if (meeting.status === "ongoing" || meeting.status === "completed") {
      return res.status(400).json({
        success: false,
        message:
          "Cannot update a meeting that has already started or completed",
      });
    }

    const updatedMeeting = await Meeting.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("creator", "name email avatar")
      .populate("participants.user", "name email avatar");

    res.json({
      success: true,
      message: "Meeting updated successfully",
      data: { meeting: updatedMeeting },
    });
  } catch (error) {
    console.error("Update meeting error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Delete meeting
const deleteMeeting = async (req, res) => {
  try {
    const { id } = req.params;

    const meeting = await Meeting.findById(id);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Check if user is the creator
    if (meeting.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the creator can delete this meeting",
      });
    }

    await Meeting.findByIdAndDelete(id);

    res.json({
      success: true,
      message: "Meeting deleted successfully",
    });
  } catch (error) {
    console.error("Delete meeting error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// Join meeting
const joinMeeting = async (req, res) => {
  try {
    const { roomId } = req.params;

    const meeting = await Meeting.findOne({ roomId });

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Check if meeting is active or upcoming
    if (meeting.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This meeting has been cancelled",
      });
    }

    // Check if user is already a participant
    const isParticipant = meeting.participants.some(
      (p) => p.user && p.user.toString() === req.user._id.toString()
    );

    if (!isParticipant) {
      // Add user as participant
      meeting.participants.push({
        user: req.user._id,
        email: req.user.email,
        name: req.user.name,
        joined: true,
        joinedAt: new Date(),
      });
    } else {
      // Update existing participant's join status
      const participantIndex = meeting.participants.findIndex(
        (p) => p.user && p.user.toString() === req.user._id.toString()
      );
      if (participantIndex !== -1) {
        meeting.participants[participantIndex].joined = true;
        meeting.participants[participantIndex].joinedAt = new Date();
      }
    }

    // Update meeting status to ongoing if it's time
    if (meeting.status === "scheduled" && meeting.isActive) {
      meeting.status = "ongoing";
      meeting.startedAt = new Date();
    }

    await meeting.save();

    res.json({
      success: true,
      message: "Joined meeting successfully",
      data: { meeting },
    });
  } catch (error) {
    console.error("Join meeting error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createMeeting,
  getMyMeetings,
  getMeeting,
  getMeetingByRoomId,
  updateMeeting,
  deleteMeeting,
  joinMeeting,
};
