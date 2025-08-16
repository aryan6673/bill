import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import { ChatIcon, SendIcon } from './icons';
import Spinner from './Spinner';

interface ChatInterfaceProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  isLoading: boolean;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, onSendMessage, isLoading }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  return (
  <div className="panel flex flex-col h-full min-h-0 p-0 overflow-hidden">
      <div className="flex items-center px-5 py-4 border-b border-slate-200 bg-slate-50 rounded-t-xl flex-shrink-0">
        <ChatIcon />
        <h2 className="text-xl font-semibold text-brand-blue ml-3 select-none">Chat with your Data</h2>
      </div>
  <div className="flex-1 p-4 overflow-y-auto bg-slate-100 custom-scroll">
        {messages.length === 0 && !isLoading && (
            <div className="text-center text-slate-500 pt-10">
                <p className="font-semibold select-none">Ask questions about your data.</p>
                <p className="text-sm mt-1 select-none">e.g., "How much did I spend in total?" or "List all purchases from vendor X."</p>
            </div>
        )}
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-3`}>
            <div className={`rounded-lg px-4 py-2 max-w-xs lg:max-w-md shadow-sm ${msg.role === 'user' ? 'bg-gradient-to-r from-indigo-600 to-sky-600 text-white' : 'bg-white text-slate-800'}`}>
              <p className="whitespace-pre-wrap">{msg.text}</p>
            </div>
          </div>
        ))}
        {isLoading && (
             <div className="flex justify-start mb-3">
                 <div className="rounded-lg px-4 py-2 max-w-xs lg:max-w-md bg-white text-slate-800 flex items-center shadow-sm">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s] mx-1"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                 </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>
  <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-xl flex-shrink-0">
        <form onSubmit={handleSubmit} className="flex items-center space-x-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-accent focus:outline-none transition-shadow bg-white text-slate-800 placeholder:text-slate-400"
            disabled={isLoading}
            aria-label="Chat input"
          />
          <button type="submit" disabled={isLoading || !input.trim()} className="bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white p-2.5 rounded-lg disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center aspect-square focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent">
            {isLoading ? <Spinner/> : <SendIcon />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;