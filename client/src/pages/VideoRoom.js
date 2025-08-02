import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import io from "socket.io-client";
import toast from "react-hot-toast";
import {
  createPeerConnection,
  addLocalStreamToPeer,
  setupIceCandidateHandler,
  setupTrackHandler,
  createAndSendOffer,
  handleIncomingOffer,
  handleIncomingAnswer,
  handleIceCandidate,
  replaceVideoTrack,
  closePeerConnection,
} from "../utils/webrtc";

const VideoRoom = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // State
  const [participants, setParticipants] = useState([]);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [showChat, setShowChat] = useState(false);

  // Refs
  const socketRef = useRef();
  const localVideoRef = useRef();
  const peerConnectionsRef = useRef(new Map());
  const localStreamRef = useRef();
  const screenStreamRef = useRef();

  // Initialize socket connection
  useEffect(() => {
    socketRef.current = io(
      process.env.REACT_APP_SERVER_URL || "http://localhost:5000"
    );

    socketRef.current.on("connect", () => {
      console.log("Connected to signaling server");
      joinRoom();
    });

    socketRef.current.on("user-joined", handleUserJoined);
    socketRef.current.on("user-left", handleUserLeft);
    socketRef.current.on("offer", handleOffer);
    socketRef.current.on("answer", handleAnswer);
    socketRef.current.on("ice-candidate", handleIceCandidate);
    socketRef.current.on("new-message", handleNewMessage);
    socketRef.current.on("chat-history", handleChatHistory);
    socketRef.current.on("room-participants", handleRoomParticipants);
    socketRef.current.on("error", handleError);

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Join room function
  const joinRoom = async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

      socketRef.current.emit("join-room", {
        roomId,
        userId: user?._id,
        userName: user?.name || "Anonymous",
      });

      // Get chat history
      socketRef.current.emit("get-chat-history", { roomId });
    } catch (error) {
      console.error("Error accessing media devices:", error);
      toast.error("Unable to access camera/microphone");
    }
  };

  // Handle user joining
  const handleUserJoined = async (data) => {
    console.log("User joined:", data);
    setParticipants((prev) => [...prev, data]);

    // Create peer connection for new user
    if (localStreamRef.current) {
      await createPeerConnectionForUser(data.socketId);
    }
  };

  // Handle user leaving
  const handleUserLeft = (data) => {
    console.log("User left:", data);
    setParticipants((prev) => prev.filter((p) => p.socketId !== data.socketId));

    // Close peer connection
    const peerConnection = peerConnectionsRef.current.get(data.socketId);
    if (peerConnection) {
      closePeerConnection(peerConnection);
      peerConnectionsRef.current.delete(data.socketId);
    }
  };

  // Create peer connection
  const createPeerConnectionForUser = async (targetSocketId) => {
    try {
      const peerConnection = createPeerConnection();
      peerConnectionsRef.current.set(targetSocketId, peerConnection);

      // Add local stream tracks
      addLocalStreamToPeer(peerConnection, localStreamRef.current);

      // Setup handlers
      setupIceCandidateHandler(
        peerConnection,
        socketRef.current,
        targetSocketId
      );
      setupTrackHandler(peerConnection, targetSocketId);

      // Create and send offer
      await createAndSendOffer(
        peerConnection,
        socketRef.current,
        targetSocketId
      );
    } catch (error) {
      console.error("Error creating peer connection:", error);
    }
  };

  // Handle incoming offer
  const handleOffer = async (data) => {
    try {
      const peerConnection = createPeerConnection();
      peerConnectionsRef.current.set(data.from, peerConnection);

      // Add local stream tracks
      addLocalStreamToPeer(peerConnection, localStreamRef.current);

      // Setup handlers
      setupIceCandidateHandler(peerConnection, socketRef.current, data.from);
      setupTrackHandler(peerConnection, data.from);

      // Handle incoming offer
      await handleIncomingOffer(
        peerConnection,
        data.offer,
        socketRef.current,
        data.from
      );
    } catch (error) {
      console.error("Error handling offer:", error);
    }
  };

  // Handle incoming answer
  const handleAnswer = async (data) => {
    try {
      const peerConnection = peerConnectionsRef.current.get(data.from);
      if (peerConnection) {
        await handleIncomingAnswer(peerConnection, data.answer);
      }
    } catch (error) {
      console.error("Error handling answer:", error);
    }
  };

  // Handle ICE candidates
  const handleIceCandidate = async (data) => {
    try {
      const peerConnection = peerConnectionsRef.current.get(data.from);
      if (peerConnection) {
        await handleIceCandidate(peerConnection, data.candidate);
      }
    } catch (error) {
      console.error("Error handling ICE candidate:", error);
    }
  };

  // Handle messages
  const handleNewMessage = (message) => {
    setMessages((prev) => [...prev, message]);
  };

  const handleChatHistory = (history) => {
    setMessages(history);
  };

  const handleRoomParticipants = (participantsList) => {
    setParticipants(participantsList);
  };

  const handleError = (error) => {
    console.error("Socket error:", error);
    toast.error(error.message || "An error occurred");
  };

  // Media controls
  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioMuted(!audioTrack.enabled);

        socketRef.current.emit("toggle-audio", {
          roomId,
          isMuted: !audioTrack.enabled,
        });
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);

        socketRef.current.emit("toggle-video", {
          roomId,
          isVideoOff: !videoTrack.enabled,
        });
      }
    }
  };

  const toggleScreenShare = async () => {
    try {
      if (!isScreenSharing) {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        screenStreamRef.current = screenStream;

        // Replace video track in all peer connections
        const videoTrack = screenStream.getVideoTracks()[0];
        peerConnectionsRef.current.forEach((peerConnection) => {
          replaceVideoTrack(peerConnection, videoTrack);
        });

        setIsScreenSharing(true);
        socketRef.current.emit("screen-share-start", { roomId });

        // Handle screen share stop
        videoTrack.onended = () => {
          stopScreenShare();
        };
      } else {
        stopScreenShare();
      }
    } catch (error) {
      console.error("Error toggling screen share:", error);
      toast.error("Unable to start screen sharing");
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }

    // Restore camera video track
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      peerConnectionsRef.current.forEach((peerConnection) => {
        replaceVideoTrack(peerConnection, videoTrack);
      });
    }

    setIsScreenSharing(false);
    socketRef.current.emit("screen-share-stop", { roomId });
  };

  const toggleHandRaise = () => {
    setIsHandRaised(!isHandRaised);
    socketRef.current.emit("raise-hand", {
      roomId,
      isRaised: !isHandRaised,
    });
  };

  const sendMessage = () => {
    if (newMessage.trim()) {
      socketRef.current.emit("send-message", {
        content: newMessage.trim(),
        roomId,
      });
      setNewMessage("");
    }
  };

  const leaveRoom = () => {
    // Stop all media streams
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
    }

    // Close all peer connections
    peerConnectionsRef.current.forEach((peerConnection) => {
      closePeerConnection(peerConnection);
    });
    peerConnectionsRef.current.clear();

    // Disconnect socket
    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    navigate("/dashboard");
  };

  // Initialize local stream
  useEffect(() => {
    const initializeMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error("Error accessing media devices:", error);
        toast.error("Unable to access camera/microphone");
      }
    };

    initializeMedia();

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 p-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-semibold">Room: {roomId}</h1>
          <p className="text-gray-400">
            {participants.length + 1} participants
          </p>
        </div>
        <button
          onClick={leaveRoom}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
        >
          Leave Room
        </button>
      </div>

      <div className="flex h-[calc(100vh-120px)]">
        {/* Video Grid */}
        <div className="flex-1 p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 h-full">
            {/* Local Video */}
            <div className="relative bg-gray-800 rounded-lg overflow-hidden">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-sm">
                You {isAudioMuted && "🔇"} {isVideoOff && "📹"}
              </div>
            </div>

            {/* Remote Videos */}
            {participants.map((participant) => (
              <div
                key={participant.socketId}
                className="relative bg-gray-800 rounded-lg overflow-hidden"
              >
                <video
                  id={`remote-${participant.socketId}`}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-sm">
                  {participant.userName}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat Sidebar */}
        {showChat && (
          <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="p-4 border-b border-gray-700">
              <h3 className="font-semibold">Chat</h3>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {messages.map((message, index) => (
                <div key={index} className="bg-gray-700 p-2 rounded">
                  <div className="text-sm text-gray-300">
                    {message.sender?.name || "Anonymous"}
                  </div>
                  <div>{message.content}</div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-gray-700">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                  placeholder="Type a message..."
                  className="flex-1 bg-gray-700 text-white px-3 py-2 rounded"
                />
                <button
                  onClick={sendMessage}
                  className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-gray-800 p-4 rounded-lg flex space-x-4">
        <button
          onClick={toggleAudio}
          className={`p-3 rounded-full ${
            isAudioMuted ? "bg-red-600" : "bg-gray-600 hover:bg-gray-700"
          }`}
        >
          {isAudioMuted ? "🔇" : "🎤"}
        </button>

        <button
          onClick={toggleVideo}
          className={`p-3 rounded-full ${
            isVideoOff ? "bg-red-600" : "bg-gray-600 hover:bg-gray-700"
          }`}
        >
          {isVideoOff ? "📹" : "📷"}
        </button>

        <button
          onClick={toggleScreenShare}
          className={`p-3 rounded-full ${
            isScreenSharing ? "bg-red-600" : "bg-gray-600 hover:bg-gray-700"
          }`}
        >
          {isScreenSharing ? "🖥️" : "🖥️"}
        </button>

        <button
          onClick={toggleHandRaise}
          className={`p-3 rounded-full ${
            isHandRaised ? "bg-yellow-600" : "bg-gray-600 hover:bg-gray-700"
          }`}
        >
          ✋
        </button>

        <button
          onClick={() => setShowChat(!showChat)}
          className="p-3 rounded-full bg-gray-600 hover:bg-gray-700"
        >
          💬
        </button>
      </div>
    </div>
  );
};

export default VideoRoom;
