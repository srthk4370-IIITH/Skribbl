//This takes the Game Room logic implemented through websocket.
import {WebSocket, WebSocketServer} from "ws";
import {RoomController} from "../utils/roomController";
import {Player} from "../utils/player";

export function roomWebsocket(wss: WebSocketServer) : void
{
    wss.on("connection", (ws: WebSocket, req) => { // /ws/:username/:roomId
        const username = req.url?.split("/")[2];
        const roomid = req.url?.split("/")[3];
        if(!username)
        {
            ws.close(1008, JSON.stringify({error: "No Username"}));
        }
        if(!roomid)
        {
            ws.close(1008, JSON.stringify({error: "No RoomID"}));
        }
        if(RoomController.rooms.has(roomid as string))
        {
            const pl: Player = new Player(username as string, ws as WebSocket, roomid as string);
            const success = RoomController.connectPlayer(roomid as string, pl);
            if(!success)
            {
                ws.close(1008, JSON.stringify({error: "Failed to connect player to room"}));
            }
        }
        else
        {
            ws.close(1008, JSON.stringify({error: "Room not found"}));
        }
    });
    wss.on("message", (message: string, ws: WebSocket) => {
        // Handle incoming messages from clients
        const data = JSON.parse(message);
        if(data.type == "answer")
        {
            const room = RoomController.rooms.get(data.roomid);
            if(room)
            {
                if(room.currentWord == "")
                {
                    ws.send(JSON.stringify({type: "error", message: "No current word set."}));
                }
                else if(room.answeredAlready.includes(data.username))
                {
                    ws.send(JSON.stringify({type: "error", message: "You have already answered this round."}));
                }
                else if(data.answer == room.currentWord)
                {
                    room.answeredAlready.push(data.username);
                    RoomController.broadcastMessage(data.roomid, JSON.stringify({type: "correct_answer", username: data.username, message: `${data.username} has answered correctly!`}));
                }
                else
                {
                    ws.send(JSON.stringify({type: "error", message: "Incorrect answer."}))
                }
            }
            //Check if everyone has answered and end round.
        }
        // else if(data.type == "message") This if we wanna be like skribbl and show all guesses. We can even tab for chat and guesses.
        else if(data.type == "start_game")
        {
            if(data.username != "decoreAdmin")
            {
                ws.send(JSON.stringify({type: "error", message: "You are not authorized to start the game."}));
            }
            //Do we want automatic rounds or should the admin (Decore person) satrt each round?
            //Start Function
            //setTimeout(endround, 60*1000); 
        }
        
    })
}
