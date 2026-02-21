
const userName = Math.floor(Math.random() * 10000);
console.log(userName)

const localVideo = document.getElementById('local-video');
const remoteVideo = document.getElementById('remote-video');

let localStream = null;
let remoteStream = null;

let localPeerConnection = null;
let remotePeerConnection = null;

let localSDP = null;
let remoteSDP = null;

// разрешить аудио и видео
const mediaStreamConstraints = {
    audio: true,
    video: true,
};

const peerConfiguration = {
    iceServers:[
        {
            urls:[
                'stun:stun.l.google.com:19302',
                'stun:stun1.l.google.com:19302'
            ]
        }
    ]
}

// Define action buttons.
const callButton = document.getElementById('call-button');
const hangupButton = document.getElementById('hangup-button');
const answerButton = document.getElementById('answer-button');

// Set up initial action buttons status: disable call and hangup.
callButton.disabled = true;
hangupButton.disabled = true;
answerButton.disabled = true;
// Handles start button action: creates local MediaStream.


let isRestartNeeded = false;


const start = async () => {
    console.log('start')
    await navigator.mediaDevices.getUserMedia(mediaStreamConstraints)
        .then((mediaStream) => {
            localVideo.srcObject = mediaStream;
            localStream = mediaStream;
            callButton.disabled = false;
        })
        .catch(() => console.error('Ошибка получения GetUserMedia'));

    // Create peer connections and add behavior.
    localPeerConnection = new RTCPeerConnection(peerConfiguration);


    // Get local media stream tracks.

    const videoTrack = localStream.getVideoTracks()[0];
    const audioTrack = localStream.getAudioTracks()[0];

    // add media stream tracks to peer connection
    localPeerConnection.addTrack(videoTrack,localStream);
    localPeerConnection.addTrack(audioTrack,localStream);

    localPeerConnection.addEventListener('icecandidate', event=>{
        socket.emit('onIceCandidate',{
            iceCandidate: event.candidate,
            iceUserName: userName,
        })
    });

    remoteStream = new MediaStream()
    remoteVideo.srcObject = remoteStream;

    localPeerConnection.addEventListener('track',e=> {
        console.log('TRACK', remoteStream);
        e.streams[0].getTracks().forEach(track=>{
            remoteStream.addTrack(track);
        })
    })

    isRestartNeeded = false;
}

const call = async () => {

    if (isRestartNeeded) {
        await start();
    }

    console.log('call')

    callButton.disabled = true;
    hangupButton.disabled = false;

    // create offer
    localSDP = await localPeerConnection.createOffer();
    console.log(localSDP)

    await localPeerConnection.setLocalDescription(localSDP);
    // didIOffer = true;
    socket.emit('offerCreated',localSDP); //send offer to signalingServer
}

const answer = async (remoteSDP) => {

    if (isRestartNeeded) {
        await start();
    }

    console.log('answer')
    answerButton.disabled = true;
    callButton.disabled = true;
    hangupButton.disabled = false;
    // console.log('answer', remoteSDP.sdp);

    await localPeerConnection.setRemoteDescription(remoteSDP);
    localSDP = await localPeerConnection.createAnswer();
    await localPeerConnection.setLocalDescription(localSDP);
    const callerIceCandidates = await socket.emitWithAck('answerCreated',localSDP)
    callerIceCandidates.forEach((iceCandidate)=> {
    localPeerConnection.addIceCandidate(iceCandidate)
    })
    console.log(callerIceCandidates)
    socket.emit('callerIceCandidatesReceived');
}

const hangup = () => {
    localPeerConnection.close();
    localPeerConnection = null;
    remotePeerConnection = null;
    hangupButton.disabled = true;
    callButton.disabled = false;
    isRestartNeeded = true;
    socket.emit('hangup');
}

callButton.addEventListener('click', call);
hangupButton.addEventListener('click', hangup);
answerButton.addEventListener('click', () => answer(remoteSDP))



const socket = io.connect(
    'https://127.0.0.0:8181/', // указать свой ip
    {
    auth: {
        userName
    }
});

socket.on("connect", async () => {
    await start();
});

socket.on('offerReceived', async (callerSDP) => {
    console.log('offerReceived');
    remoteSDP = callerSDP;
    callButton.disabled = true;
    answerButton.disabled = false;
})

socket.on('answerReceived', async answerSDP => {
    console.log('answerReceived')
    await localPeerConnection.setRemoteDescription(answerSDP);
})

socket.on('getAnswererIceCandidates', async answererIceCandidates => {
    answererIceCandidates.forEach((iceCandidate)=> {
        localPeerConnection.addIceCandidate(iceCandidate)
    })
})

socket.on('gotHangup', () => {
    localPeerConnection.close();
    isRestartNeeded = true;
    callButton.disabled = false;
    hangupButton.disabled = true;
})
