const Message = require("./models/Message");
const Meeting = require("./models/Meeting");
const User = require("./models/User");

const setupSocketHandlers = (io) => {
  // Store active rooms and their participants
  const activeRooms = new Map();

  io.on("connection", (socket) => {
    console.log(`🔌 User connected: ${socket.id}`);

    // Join a room
    socket.on("join-room", async (data) => {
      try {
        const { roomId, userId, userName } = data;

        // Join the socket room
        socket.join(roomId);

        // Store user info in socket
        socket.userId = userId;
        socket.userName = userName;
        socket.roomId = roomId;

        // Initialize room if it doesn't exist
        if (!activeRooms.has(roomId)) {
          activeRooms.set(roomId, new Map());
        }

        const room = activeRooms.get(roomId);
        room.set(socket.id, {
          userId,
          userName,
          socketId: socket.id,
        });

        // Update user's online status
        if (userId) {
          await User.findByIdAndUpdate(userId, {
            isOnline: true,
            lastSeen: new Date(),
          });
        }

        // Notify others in the room
        socket.to(roomId).emit("user-joined", {
          userId,
          userName,
          socketId: socket.id,
          timestamp: new Date(),
        });

        // Send current participants to the new user
        const participants = Array.from(room.values()).filter(
          (p) => p.socketId !== socket.id
        );
        socket.emit("room-participants", participants);

        // Send room info
        socket.emit("room-info", {
          roomId,
          participantCount: room.size,
        });

        console.log(`👥 User ${userName} joined room ${roomId}`);

        // Save join message to database
        if (userId) {
          const joinMessage = new Message({
            sender: userId,
            roomId,
            content: `${userName} joined the meeting`,
            messageType: "join",
          });
          await joinMessage.save();
        }
      } catch (error) {
        console.error("Join room error:", error);
        socket.emit("error", { message: "Failed to join room" });
      }
    });

    // WebRTC Signaling
    socket.on("offer", (data) => {
      const { target, offer } = data;
      socket.to(target).emit("offer", {
        offer,
        from: socket.id,
      });
    });

    socket.on("answer", (data) => {
      const { target, answer } = data;
      socket.to(target).emit("answer", {
        answer,
        from: socket.id,
      });
    });

    socket.on("ice-candidate", (data) => {
      const { target, candidate } = data;
      socket.to(target).emit("ice-candidate", {
        candidate,
        from: socket.id,
      });
    });

    // Chat messages
    socket.on("send-message", async (data) => {
      try {
        const { content, roomId } = data;

        if (!socket.userId || !content.trim()) {
          return;
        }

        // Save message to database
        const message = new Message({
          sender: socket.userId,
          roomId,
          content: content.trim(),
          messageType: "text",
        });
        await message.save();

        // Populate sender info
        await message.populate("sender", "name avatar");

        // Broadcast message to room
        io.to(roomId).emit("new-message", {
          id: message._id,
          content: message.content,
          sender: {
            id: message.sender._id,
            name: message.sender.name,
            avatar: message.sender.avatar,
          },
          timestamp: message.createdAt,
          messageType: message.messageType,
        });
      } catch (error) {
        console.error("Send message error:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // Get chat history
    socket.on("get-chat-history", async (data) => {
      try {
        const { roomId } = data;

        const messages = await Message.find({
          roomId,
          messageType: "text",
          isDeleted: false,
        })
          .populate("sender", "name avatar")
          .sort({ createdAt: -1 })
          .limit(50);

        socket.emit("chat-history", messages.reverse());
      } catch (error) {
        console.error("Get chat history error:", error);
        socket.emit("error", { message: "Failed to load chat history" });
      }
    });

    // Screen sharing
    socket.on("screen-share-start", (data) => {
      const { roomId } = data;
      socket.to(roomId).emit("screen-share-started", {
        from: socket.id,
        userName: socket.userName,
      });
    });

    socket.on("screen-share-stop", (data) => {
      const { roomId } = data;
      socket.to(roomId).emit("screen-share-stopped", {
        from: socket.id,
        userName: socket.userName,
      });
    });

    // Mute/unmute
    socket.on("toggle-audio", (data) => {
      const { roomId, isMuted } = data;
      socket.to(roomId).emit("user-audio-toggled", {
        from: socket.id,
        userName: socket.userName,
        isMuted,
      });
    });

    // Video on/off
    socket.on("toggle-video", (data) => {
      const { roomId, isVideoOff } = data;
      socket.to(roomId).emit("user-video-toggled", {
        from: socket.id,
        userName: socket.userName,
        isVideoOff,
      });
    });

    // Raise hand
    socket.on("raise-hand", (data) => {
      const { roomId, isRaised } = data;
      socket.to(roomId).emit("user-hand-raised", {
        from: socket.id,
        userName: socket.userName,
        isRaised,
      });
    });

    // Disconnect handling
    socket.on("disconnect", async () => {
      try {
        const roomId = socket.roomId;
        const userId = socket.userId;
        const userName = socket.userName;

        if (roomId && activeRooms.has(roomId)) {
          const room = activeRooms.get(roomId);
          room.delete(socket.id);

          // Remove room if empty
          if (room.size === 0) {
            activeRooms.delete(roomId);
          }

          // Notify others in the room
          socket.to(roomId).emit("user-left", {
            userId,
            userName,
            socketId: socket.id,
            timestamp: new Date(),
          });

          // Save leave message to database
          if (userId) {
            const leaveMessage = new Message({
              sender: userId,
              roomId,
              content: `${userName} left the meeting`,
              messageType: "leave",
            });
            await leaveMessage.save();
          }
        }

        // Update user's online status
        if (userId) {
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeen: new Date(),
          });
        }

        console.log(`🔌 User disconnected: ${socket.id}`);
      } catch (error) {
        console.error("Disconnect error:", error);
      }
    });

    // Error handling
    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });
  });

  // Cleanup function for graceful shutdown
  const cleanup = () => {
    activeRooms.clear();
    console.log("🧹 Socket.io cleanup completed");
  };

  return { cleanup };
};

module.exports = { setupSocketHandlers };
