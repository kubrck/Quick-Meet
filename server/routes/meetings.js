const express = require("express");
const { body } = require("express-validator");
const { auth, optionalAuth } = require("../middleware/auth");
const {
  createMeeting,
  getMyMeetings,
  getMeeting,
  getMeetingByRoomId,
  updateMeeting,
  deleteMeeting,
  joinMeeting,
} = require("../controllers/meetingController");

const router = express.Router();

// Validation middleware
const createMeetingValidation = [
  body("title")
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Title must be between 1 and 100 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),
  body("scheduledFor")
    .optional()
    .isISO8601()
    .withMessage("Please enter a valid date"),
  body("duration")
    .optional()
    .isInt({ min: 15, max: 480 })
    .withMessage("Duration must be between 15 and 480 minutes"),
  body("isInstant")
    .optional()
    .isBoolean()
    .withMessage("isInstant must be a boolean"),
  body("maxParticipants")
    .optional()
    .isInt({ min: 2, max: 50 })
    .withMessage("Max participants must be between 2 and 50"),
  body("isPublic")
    .optional()
    .isBoolean()
    .withMessage("isPublic must be a boolean"),
];

const updateMeetingValidation = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Title must be between 1 and 100 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),
  body("scheduledFor")
    .optional()
    .isISO8601()
    .withMessage("Please enter a valid date"),
  body("duration")
    .optional()
    .isInt({ min: 15, max: 480 })
    .withMessage("Duration must be between 15 and 480 minutes"),
  body("maxParticipants")
    .optional()
    .isInt({ min: 2, max: 50 })
    .withMessage("Max participants must be between 2 and 50"),
  body("isPublic")
    .optional()
    .isBoolean()
    .withMessage("isPublic must be a boolean"),
];

// Protected routes (require authentication)
router.post("/", auth, createMeetingValidation, createMeeting);
router.get("/my", auth, getMyMeetings);
router.get("/:id", auth, getMeeting);
router.put("/:id", auth, updateMeetingValidation, updateMeeting);
router.delete("/:id", auth, deleteMeeting);
router.post("/join/:roomId", auth, joinMeeting);

// Public routes (optional authentication)
router.get("/room/:roomId", optionalAuth, getMeetingByRoomId);

module.exports = router;
