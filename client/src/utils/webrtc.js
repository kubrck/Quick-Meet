// WebRTC Configuration optimized for 5-10 participants
export const rtcConfiguration = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
        "stun:stun2.l.google.com:19302",
        "stun:stun3.l.google.com:19302",
        "stun:stun4.l.google.com:19302",
      ],
    },
    // Future TURN servers for better connectivity in restrictive networks
    // {
    //   urls: 'turn:your-turn-server.com:3478',
    //   username: 'username',
    //   credential: 'password'
    // }
  ],
  iceCandidatePoolSize: 10, // Optimized for 5-10 participants
  bundlePolicy: "max-bundle",
  rtcpMuxPolicy: "require",
  iceTransportPolicy: "all",
};

// Create a new RTCPeerConnection with optimized settings
export const createPeerConnection = () => {
  return new RTCPeerConnection(rtcConfiguration);
};

// Add local stream tracks to peer connection
export const addLocalStreamToPeer = (peerConnection, localStream) => {
  if (localStream) {
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });
  }
};

// Handle ICE candidate events
export const setupIceCandidateHandler = (
  peerConnection,
  socket,
  targetSocketId
) => {
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        target: targetSocketId,
        candidate: event.candidate,
      });
    }
  };
};

// Handle remote stream
export const setupTrackHandler = (peerConnection, targetSocketId) => {
  peerConnection.ontrack = (event) => {
    const remoteVideo = document.getElementById(`remote-${targetSocketId}`);
    if (remoteVideo && event.streams[0]) {
      remoteVideo.srcObject = event.streams[0];
    }
  };
};

// Create and send offer
export const createAndSendOffer = async (
  peerConnection,
  socket,
  targetSocketId
) => {
  try {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    socket.emit("offer", {
      target: targetSocketId,
      offer,
    });
  } catch (error) {
    console.error("Error creating offer:", error);
    throw error;
  }
};

// Handle incoming offer
export const handleIncomingOffer = async (
  peerConnection,
  offer,
  socket,
  fromSocketId
) => {
  try {
    await peerConnection.setRemoteDescription(offer);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);

    socket.emit("answer", {
      target: fromSocketId,
      answer,
    });
  } catch (error) {
    console.error("Error handling offer:", error);
    throw error;
  }
};

// Handle incoming answer
export const handleIncomingAnswer = async (peerConnection, answer) => {
  try {
    await peerConnection.setRemoteDescription(answer);
  } catch (error) {
    console.error("Error handling answer:", error);
    throw error;
  }
};

// Handle ICE candidate
export const handleIceCandidate = async (peerConnection, candidate) => {
  try {
    await peerConnection.addIceCandidate(candidate);
  } catch (error) {
    console.error("Error handling ICE candidate:", error);
    throw error;
  }
};

// Replace video track (for screen sharing)
export const replaceVideoTrack = (peerConnection, newVideoTrack) => {
  const sender = peerConnection
    .getSenders()
    .find((s) => s.track && s.track.kind === "video");
  if (sender && newVideoTrack) {
    sender.replaceTrack(newVideoTrack);
  }
};

// Close peer connection and cleanup
export const closePeerConnection = (peerConnection) => {
  if (peerConnection) {
    peerConnection.close();
  }
};

// Get connection statistics
export const getConnectionStats = async (peerConnection) => {
  try {
    const stats = await peerConnection.getStats();
    const statsArray = [];
    stats.forEach((report) => {
      statsArray.push(report);
    });
    return statsArray;
  } catch (error) {
    console.error("Error getting connection stats:", error);
    return [];
  }
};

// Check if peer connection is connected
export const isPeerConnected = (peerConnection) => {
  return (
    peerConnection.connectionState === "connected" ||
    peerConnection.connectionState === "completed"
  );
};

// Get connection state
export const getConnectionState = (peerConnection) => {
  return peerConnection.connectionState;
};

// Get ICE connection state
export const getIceConnectionState = (peerConnection) => {
  return peerConnection.iceConnectionState;
};
