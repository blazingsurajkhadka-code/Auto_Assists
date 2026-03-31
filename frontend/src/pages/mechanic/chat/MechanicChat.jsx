import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ImagePlus, Mic, Send, Square, Wrench, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useSocket } from '../../../context/SocketContext';
import api from '../../../api/axios';
import './MechanicChat.css';
import { buildChatMediaMessage, parseChatMessage } from '../../../features/chat/chatMessage';

const MechanicChat = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const { socket, sendMessage } = useSocket();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [activeChat, setActiveChat] = useState(location.state?.customerId || null);
    const [activeChatUser, setActiveChatUser] = useState(null);
    const [recentChats, setRecentChats] = useState([]);
    const [pendingMedia, setPendingMedia] = useState(null);
    const fileInputRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const mediaChunksRef = useRef([]);
    const [isRecording, setIsRecording] = useState(false);

    useEffect(() => {
        if (activeChat && recentChats.length > 0) {
            const chat = recentChats.find((c) => c.user.id === activeChat);
            if (chat) setActiveChatUser(chat.user);
        }
    }, [activeChat, recentChats]);

    useEffect(() => {
        if (location.state?.customerId) {
            fetchMessages(location.state.customerId);
        }
    }, [location.state]);

    useEffect(() => {
        const loadRecentChats = async () => {
            try {
                const res = await api.get('/messages/recent');
                const chats = [];
                const seen = new Set();
                res.data.forEach((msg) => {
                    const otherUser = msg.senderId === user.id ? msg.receiver : msg.sender;
                    if (!seen.has(otherUser.id)) {
                        seen.add(otherUser.id);
                        chats.push({
                            user: otherUser,
                            lastMsg: parseChatMessage(msg.content).preview,
                            time: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        });
                    }
                });
                setRecentChats(chats);
            } catch (error) {
                console.error('Error loading recent chats:', error);
            }
        };

        if (user) loadRecentChats();
    }, [user, messages]);

    useEffect(() => {
        if (socket) {
            socket.on('receive_message', (message) => {
                setMessages((prev) => [...prev, message]);
            });

            return () => {
                socket.off('receive_message');
            };
        }
    }, [socket]);

    const fetchMessages = async (otherUserId) => {
        try {
            await api.patch('/messages/read', { otherUserId });
            const res = await api.get(`/messages?otherUserId=${otherUserId}`);
            setMessages(res.data);
            setActiveChat(otherUserId);

            if (res.data.length > 0) {
                const firstMsg = res.data[0];
                const otherUser = firstMsg.senderId === user.id ? firstMsg.receiver : firstMsg.sender;
                setActiveChatUser(otherUser);
            } else if (otherUserId) {
                const userRes = await api.get(`/auth/user/${otherUserId}`);
                setActiveChatUser(userRes.data);
            }
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const sendMsg = () => {
        if ((!input.trim() && !pendingMedia) || !activeChat) return;

        const currentInput = input.trim();
        const contentToSend = pendingMedia
            ? buildChatMediaMessage({
                type: pendingMedia.kind,
                dataUrl: pendingMedia.dataUrl,
                fileName: pendingMedia.fileName,
                mimeType: pendingMedia.mimeType,
                text: currentInput
            })
            : currentInput;

        const messageData = {
            senderId: user.id,
            receiverId: activeChat,
            content: contentToSend,
        };

        sendMessage(messageData);
        setMessages((prev) => ([
            ...prev,
            {
                id: Date.now(),
                senderId: user.id,
                content: contentToSend,
                createdAt: new Date().toISOString(),
                sender: { id: user.id, name: user.name }
            }
        ]));
        setInput('');
        setPendingMedia(null);
    };

    const handleImageSelect = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            setPendingMedia({
                kind: 'image',
                dataUrl: reader.result,
                fileName: file.name,
                mimeType: file.type
            });
        };
        reader.readAsDataURL(file);
        event.target.value = '';
    };

    const toggleVoiceRecording = async () => {
        if (isRecording && mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            mediaChunksRef.current = [];

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) mediaChunksRef.current.push(event.data);
            };

            recorder.onstop = () => {
                const audioBlob = new Blob(mediaChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
                const reader = new FileReader();
                reader.onload = () => {
                    setPendingMedia({
                        kind: 'audio',
                        dataUrl: reader.result,
                        fileName: `voice-${Date.now()}.webm`,
                        mimeType: audioBlob.type
                    });
                };
                reader.readAsDataURL(audioBlob);
                stream.getTracks().forEach((track) => track.stop());
            };

            recorder.start();
            setIsRecording(true);
        } catch (error) {
            console.error('Voice recording failed:', error);
        }
    };

    return (
        <div className="mechanic-chat">
            <div className="mechanic-chat__sidebar">
                <div className="mechanic-chat__sidebar-title">
                    Recent Messages
                </div>
                <div className="mechanic-chat__threads">
                    {recentChats.map((chat) => (
                        <div key={chat.user.id} onClick={() => fetchMessages(chat.user.id)}>
                            <ChatThread
                                av={chat.user.name.charAt(0)}
                                name={chat.user.name}
                                msg={chat.lastMsg}
                                time={chat.time}
                                active={activeChat === chat.user.id}
                            />
                        </div>
                    ))}
                    {recentChats.length === 0 && (
                        <div className="mechanic-chat__empty">No recent messages</div>
                    )}
                </div>
            </div>

            <div className="mechanic-chat__main">
                <div className="mechanic-chat__topbar">
                    <div className="mechanic-chat__active-user">
                        <div className="mechanic-chat__active-avatar">
                            {activeChatUser?.name?.charAt(0) || '?'}
                        </div>
                        <div>
                            <div className="mechanic-chat__active-name">{activeChatUser?.name || 'Select a chat'}</div>
                            <div className="mechanic-chat__active-subtitle">
                                {activeChatUser ? 'Active Conversation' : 'Pick someone to start chatting'}
                            </div>
                        </div>
                    </div>
                    <button className="mechanic-chat__job-btn" onClick={() => navigate('/mechanic')}>
                        <Wrench size={14} /> View Job
                    </button>
                </div>

                <div className="mechanic-chat__messages">
                    <div className="mechanic-chat__day-wrap">
                        <span className="mechanic-chat__day-pill">Today</span>
                    </div>

                    {messages.map((m) => (
                        <div key={m.id} className={`mechanic-chat__msg-wrap ${m.senderId === user.id ? 'mechanic-chat__msg-wrap--mine' : 'mechanic-chat__msg-wrap--other'}`}>
                            <div className={`mechanic-chat__msg-bubble ${m.senderId === user.id ? 'mechanic-chat__msg-bubble--mine' : 'mechanic-chat__msg-bubble--other'}`}>
                                {(() => {
                                    const parsed = parseChatMessage(m.content);
                                    return (
                                        <>
                                            {parsed.kind === 'image' && parsed.dataUrl && (
                                                <img src={parsed.dataUrl} alt="Chat upload" className="mechanic-chat__media-image" />
                                            )}
                                            {parsed.kind === 'audio' && parsed.dataUrl && (
                                                <audio controls src={parsed.dataUrl} className="mechanic-chat__media-audio" />
                                            )}
                                            {parsed.text || (parsed.kind === 'text' ? parsed.text : '')}
                                        </>
                                    );
                                })()}
                            </div>
                            <div className="mechanic-chat__msg-time">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                    ))}
                </div>

                <div className="mechanic-chat__composer-wrap">
                    {pendingMedia && (
                        <div className="mechanic-chat__pending">
                            <div className="mechanic-chat__pending-top">
                                <span>{pendingMedia.kind === 'image' ? 'Selected image' : 'Recorded voice note'}</span>
                                <button type="button" className="mechanic-chat__pending-remove" onClick={() => setPendingMedia(null)}>
                                    <X size={14} />
                                </button>
                            </div>
                            {pendingMedia.kind === 'image' ? (
                                <img src={pendingMedia.dataUrl} alt="Pending upload" className="mechanic-chat__pending-image" />
                            ) : (
                                <audio controls src={pendingMedia.dataUrl} className="mechanic-chat__pending-audio" />
                            )}
                        </div>
                    )}

                    <div className="mechanic-chat__composer">
                        <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageSelect} />
                        <button type="button" className="mechanic-chat__media-btn" onClick={() => fileInputRef.current?.click()} disabled={!activeChat}>
                            <ImagePlus size={18} />
                        </button>
                        <button type="button" className={`mechanic-chat__media-btn ${isRecording ? 'mechanic-chat__media-btn--recording' : ''}`} onClick={toggleVoiceRecording} disabled={!activeChat}>
                            {isRecording ? <Square size={16} /> : <Mic size={18} />}
                        </button>
                        <input
                            className="mechanic-chat__input"
                            placeholder={activeChatUser ? `Reply to ${activeChatUser.name}...` : 'Select a chat to reply...'}
                            value={input}
                            disabled={!activeChat}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && sendMsg()}
                        />
                        <button className={`mechanic-chat__send-btn ${input.trim() || pendingMedia ? 'mechanic-chat__send-btn--active' : ''}`} onClick={sendMsg}>
                            <Send size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ChatThread = ({ av, name, msg, time, badge, active = false }) => (
    <div className={`mechanic-chat__thread ${active ? 'mechanic-chat__thread--active' : ''}`}>
        <div className="mechanic-chat__thread-avatar mechanic-chat__thread-avatar--default">{av}</div>
        <div className="mechanic-chat__thread-main">
            <div className="mechanic-chat__thread-top">
                <span className="mechanic-chat__thread-name">{name}</span>
                <span className="mechanic-chat__thread-time">{time}</span>
            </div>
            <div className="mechanic-chat__thread-bottom">
                <span className={`mechanic-chat__thread-msg ${active ? 'mechanic-chat__thread-msg--active' : ''}`}>{msg}</span>
                {badge && <div className="mechanic-chat__thread-badge">{badge}</div>}
            </div>
        </div>
    </div>
);

export default MechanicChat;
