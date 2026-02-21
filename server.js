const fs = require('fs');
const https = require('https')
const express = require('express');
const app = express();
const socketio = require('socket.io');
app.use(express.static(__dirname))

const key = fs.readFileSync('cert.key');
const cert = fs.readFileSync('cert.crt');

const expressServer = https.createServer({key, cert}, app);

const io = socketio(expressServer,{
    cors: {
        origin: [
            'https://127.0.0.0' // указать адресс своей сети
        ],
        methods: ["GET", "POST"]
    }
});

expressServer.listen(8181);

let connectedSocket = {
    socketId: "",
    userName: "",
    iceCandidates: [],
};

io.on('connection',(socket)=> {

    connectedSocket.socketId = socket.id;
    connectedSocket.userName = socket.handshake.auth.userName;

    console.log('somebody connected: ', connectedSocket.userName)

    socket.on('onIceCandidate', socketInfo => {
        connectedSocket.iceCandidates.push(socketInfo.iceCandidate);
        console.log('onIceCandidate', connectedSocket.iceCandidates.length);
    })

    socket.on('offerCreated', callerSDP => {
        console.log('offerCreated', connectedSocket.userName)
        // переслать всем сокетам кроме звонящего
        socket.broadcast.emit('offerReceived', callerSDP)
    })

    socket.on('answerCreated', (answerSDP,ackFunction)=>{
        console.log('answerCreated', connectedSocket.userName);
        // console.log((answerSDP))
        socket.broadcast.emit('answerReceived', answerSDP);
        ackFunction(connectedSocket.iceCandidates);

    })

    socket.on('callerIceCandidatesReceived', () => {
        socket.broadcast.emit('getAnswererIceCandidates', connectedSocket.iceCandidates);
    })

    socket.on('hangup', () => {
        socket.broadcast.emit('gotHangup')
    })

})