import React, { useRef, useEffect } from 'react';
import { ChatMessage, Symbol, Tier } from '../types';
import '../styles/chat.css';

interface ChatAreaProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  mySymbol: Symbol;
  tier: Tier;
}

const ChatArea: React.FC<ChatAreaProps> = ({ messages, onSendMessage, mySymbol, tier }) => {
  const [inputText, setInputText] = React.useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (inputText.trim()) {
      onSendMessage(inputText);
      setInputText('');
    }
  };

  const getContainerClassName = () => {
    if (!tier) return "chat-container";
    return `chat-container tier-${tier}`;
  };

  return (
    <div className={getContainerClassName()}>
      <div className="chat-header">
        <span className="chat-header-title">
          <span className="chat-header-glow-dot" style={{
            backgroundColor: tier ? `var(--${tier}-color)` : 'var(--text-light)',
            boxShadow: tier ? `0 0 8px var(--${tier}-color)` : 'none'
          }} />
          chat 💬
        </span>
      </div>
      <div ref={chatRef} className="chat-messages-list">
        {messages.length === 0 && <div className="chat-empty-state">say something...</div>}
        {messages.map((m, i) => {
          const isMine = m.sender === mySymbol;
          const bubbleClass = `chat-message-bubble ${isMine ? 'message-mine' : 'message-theirs'} message-sender-${m.sender}`;

          return (
            <div key={i} className={bubbleClass}>
              <div className="message-meta">
                <span className={`sender-tag-${m.sender}`}>
                  Player {m.sender}
                </span>
                {isMine && <span className="sender-tag-you">(You)</span>}
              </div>
              <div className="message-body-text">{m.text}</div>
              <div className="message-time">
                {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="chat-input-bar">
        <input
          className="chat-input-text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="type something..."
        />
        <button
          onClick={handleSend}
          disabled={!inputText.trim()}
          className="chat-send-btn"
          style={{
            color: tier && inputText.trim() ? `var(--${tier}-color)` : inputText.trim() ? 'var(--text-light)' : 'var(--text-muted)'
          }}
        >
          →
        </button>
      </div>
    </div>
  );
};

export default ChatArea;
