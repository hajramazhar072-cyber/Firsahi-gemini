/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, Document, DocumentChatMessage } from '../types';
import { api } from '../lib/api';
import { 
  Bot, 
  User as UserIcon, 
  Send, 
  X, 
  FileText, 
  Eye, 
  Compass, 
  Sparkles, 
  ChevronRight,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DocumentChatProps {
  document: Document;
  user: User;
  onClose: () => void;
}

export default function DocumentChat({ document, user, onClose }: DocumentChatProps) {
  const [activeLeftTab, setActiveLeftTab] = useState<'preview' | 'ai-structured'>('ai-structured');
  const [messages, setMessages] = useState<DocumentChatMessage[]>([]);
  const [question, setQuestion] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [chatLoading, setChatLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Determine colors based on UserRole
  const getThemeColors = () => {
    switch (user.role) {
      case 'student':
        return { 
          textColor: 'text-lime-400', 
          borderColor: 'border-lime-500', 
          bg: 'bg-lime-500', 
          hoverBg: 'hover:bg-lime-400', 
          focusBorder: 'focus:border-lime-400', 
          userMsgBg: 'bg-neutral-900 border-2 border-lime-500/40 text-white' 
        };
      case 'professor':
        return { 
          textColor: 'text-indigo-400', 
          borderColor: 'border-indigo-500', 
          bg: 'bg-indigo-500', 
          hoverBg: 'hover:bg-indigo-400', 
          focusBorder: 'focus:border-indigo-400', 
          userMsgBg: 'bg-neutral-900 border-2 border-indigo-500/40 text-white' 
        };
      case 'admin':
        return { 
          textColor: 'text-rose-500', 
          borderColor: 'border-rose-500', 
          bg: 'bg-rose-500', 
          hoverBg: 'hover:bg-rose-400', 
          focusBorder: 'focus:border-rose-450', 
          userMsgBg: 'bg-neutral-900 border-2 border-rose-500/40 text-white' 
        };
    }
  };

  const theme = getThemeColors();

  // Load chat session history on mount
  useEffect(() => {
    let active = true;
    const fetchSession = async () => {
      setChatLoading(true);
      setError(null);
      try {
        const data = await api.getDocumentChatSession(document.id);
        if (active) {
          setMessages(data.history);
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Failed to load Q&A session.');
        }
      } finally {
        if (active) {
          setChatLoading(false);
        }
      }
    };
    fetchSession();
    return () => {
      active = false;
    };
  }, [document.id]);

  // Scroll to bottom when messages load/change
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;

    const userQuestion = question;
    setQuestion('');
    setLoading(true);

    // Optimistically insert user question
    const tempUserMsg: DocumentChatMessage = {
      id: `temp-usr-${Date.now()}`,
      sessionId: '',
      role: 'user',
      content: userQuestion,
      createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await api.sendDocumentQuestion(document.id, userQuestion);
      setMessages(prev => {
        // Filter out temp user message and replace with real server-authored messages
        const filtered = prev.filter(m => m.id !== tempUserMsg.id);
        return [...filtered, res.userMessage, res.assistantMessage];
      });
    } catch (err: any) {
      // Show assistant error message
      const tempErrorMsg: DocumentChatMessage = {
        id: `temp-err-${Date.now()}`,
        sessionId: '',
        role: 'assistant',
        content: `Error: ${err.message || 'Something went wrong.'}`,
        createdAt: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempErrorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/95 backdrop-blur-md flex flex-col z-40 overflow-hidden font-sans" id="document-chat-viewer">
      
      {/* Viewer Header */}
      <div className="h-16 border-b-2 border-neutral-800 px-6 flex items-center justify-between bg-neutral-900 shrink-0 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="p-2 border-2 border-neutral-800 bg-neutral-950 text-indigo-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-white font-display font-black text-sm uppercase leading-none max-w-md truncate" title={document.fileName}>
              {document.fileName}
            </h2>
            <div className="flex items-center gap-2 mt-1.5 font-mono text-[9px]">
              <span className="font-black text-indigo-400 uppercase">
                {document.fileType.split('/')[1] || 'PDF'}
              </span>
              <span className="text-neutral-650">•</span>
              <span className="text-neutral-400 uppercase font-bold">
                AI DOCUMENT CHAT ASSISTANT ACTIVE
              </span>
            </div>
          </div>
        </div>

        <button 
          onClick={onClose}
          className="p-2 border-2 border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:border-neutral-600 transition-all cursor-pointer"
          id="close-doc-viewer-btn"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main 2-Column Split View Layout */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* LEFT COLUMN: Document Reader */}
        <div className="flex-1 border-r-2 border-neutral-800 flex flex-col bg-neutral-950 overflow-hidden">
          {/* Tabs header */}
          <div className="h-12 border-b-2 border-neutral-800 bg-black px-6 flex items-center justify-between shrink-0">
            <div className="flex gap-2.5 text-[10px] uppercase font-mono font-bold">
              <button
                onClick={() => setActiveLeftTab('ai-structured')}
                className={`flex items-center gap-1.5 px-3 py-1.5 border-2 transition-all cursor-pointer ${
                  activeLeftTab === 'ai-structured'
                    ? `${theme.bg} border-black text-black font-black shadow-flat-sm`
                    : 'text-neutral-400 hover:text-white border-transparent'
                }`}
                id="doc-tab-ai-extracted"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Study Materials
              </button>
              <button
                onClick={() => setActiveLeftTab('preview')}
                className={`flex items-center gap-1.5 px-3 py-1.5 border-2 transition-all cursor-pointer ${
                  activeLeftTab === 'preview'
                    ? `${theme.bg} border-black text-black font-black shadow-flat-sm`
                    : 'text-neutral-400 hover:text-white border-transparent'
                }`}
                id="doc-tab-raw-preview"
              >
                <Eye className="w-3.5 h-3.5" />
                Source File View
              </button>
            </div>

            <div className="text-[9px] font-mono font-black text-neutral-500 uppercase tracking-widest">
              OCR: {' '}
              <span className={`font-black ${document.processingStatus === 'done' ? 'text-lime-400' : 'text-amber-500'}`}>
                {document.processingStatus === 'done' ? 'COMPLETE' : document.processingStatus?.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Reader Content Area */}
          <div className="flex-1 overflow-y-auto p-8 font-sans">
            <AnimatePresence mode="wait">
              {activeLeftTab === 'ai-structured' ? (
                <motion.div
                  key="structured"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="max-w-2xl mx-auto text-neutral-300"
                >
                  {document.processingStatus === 'pending' ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center" id="doc-processing-spinner">
                      <div className={`w-10 h-10 border-4 border-neutral-800 border-t-2 ${theme.textColor} animate-spin mb-4`} />
                      <h4 className="text-white font-mono font-black text-xs uppercase tracking-widest">// EXTRACTING DOCUMENT SCHEMATICS</h4>
                      <p className="text-neutral-500 text-[10px] mt-2 max-w-sm font-mono uppercase leading-relaxed">
                        multimodal neural network is performing ocr analysis and indexing formula variables sequentially...
                      </p>
                    </div>
                  ) : document.processingStatus === 'processing_failed' ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center text-rose-400 font-mono" id="doc-failed-banner">
                      <AlertCircle className="w-10 h-10 mb-4 text-rose-500" />
                      <h4 className="font-black text-xs uppercase tracking-widest">// OCR SYSTEM FAULT DETECTED</h4>
                      <p className="text-neutral-500 text-[10px] mt-2 max-w-xs uppercase leading-relaxed">
                        unreadable file structure. prompt the assistant with simulated definitions to run study tools.
                      </p>
                    </div>
                  ) : (
                    /* RENDER GEMINI EXTRACTED TXT CONTENT */
                    <div className="space-y-6 text-xs leading-relaxed whitespace-pre-wrap font-sans" id="ai-structured-doc-text">
                      {document.txtContent ? (
                        document.txtContent.split('\n\n').map((para, i) => {
                          const isVisualDescription = para.trim().startsWith('[') && para.trim().endsWith(']');
                          if (isVisualDescription) {
                            return (
                              <div 
                                key={i}
                                className="my-5 p-4 bg-neutral-900 border-2 border-neutral-800 text-amber-300 text-[11px] font-mono flex items-start gap-3 shadow-flat-sm"
                              >
                                <Compass className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                                <div>
                                  <span className="font-black uppercase tracking-widest block text-[9px] text-amber-500 mb-1">// VISUAL ELEMENT INDEX</span>
                                  {para}
                                </div>
                              </div>
                            );
                          }
                          return <p key={i} className="text-neutral-300">{para}</p>;
                        })
                      ) : (
                        <p className="text-neutral-500 italic font-mono">// No parsed materials logs found inside database.</p>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : (
                /* FILE PREVIEW (iframe) */
                <motion.div
                  key="raw"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full h-full flex flex-col items-center"
                  id="source-file-preview-panel"
                >
                  <iframe
                    src={document.fileUrl}
                    className="w-full h-full max-w-4xl border-2 border-neutral-800 bg-neutral-900 overflow-hidden shadow-flat-md"
                    title="Source Document File"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* RIGHT COLUMN: AI Chat Assistant Panel */}
        <div className="w-[450px] flex flex-col bg-neutral-900 overflow-hidden shrink-0">
          
          {/* Panel Chat Title */}
          <div className="h-12 border-b-2 border-neutral-800 px-6 flex items-center justify-between bg-black shrink-0">
            <div className="flex items-center gap-2">
              <Bot className={`w-4 h-4 ${theme.textColor}`} />
              <span className="text-xs font-black text-white uppercase tracking-wider font-mono">// DOCUMENT AI CONSOLE</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[9px] text-lime-400 font-mono font-black bg-lime-500/10 px-2.5 py-1 border border-lime-500/20 shadow-flat-sm">
              <span className="w-1.5 h-1.5 bg-lime-400 animate-pulse" />
              OSS120B ENGINE
            </span>
          </div>

          {/* Messages Stream list container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {chatLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-neutral-500 text-xs font-mono uppercase">
                <div className={`w-6 h-6 border-2 border-neutral-800 border-t-2 ${theme.textColor} animate-spin rounded-full mb-3`} />
                // RETRIEVING CONVERSATIONAL TIMELINE...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center p-6 text-neutral-500 font-mono">
                <div className={`p-4 bg-neutral-950 ${theme.textColor} border-2 border-neutral-800 mb-4 shadow-flat-sm`}>
                  <Bot className="w-6 h-6" />
                </div>
                <h5 className="text-white font-black uppercase text-xs tracking-wider">// SYSTEM IDLE: PROMPT ACTIVE</h5>
                <p className="text-[10px] mt-2 max-w-xs leading-relaxed uppercase text-neutral-600">
                  Ask questions about formula criteria, proof definitions, continuous graphs, or depicted schemas inside this calculus source document.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                return (
                  <div 
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex gap-3 max-w-[85%] ${isUser ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-8 h-8 border-2 flex items-center justify-center text-xs shrink-0 ${
                        isUser 
                          ? 'bg-neutral-950 text-indigo-400 border-black' 
                          : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                      }`}>
                        {isUser ? <UserIcon className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                      </div>

                      <div className={`p-3.5 border-2 text-xs font-mono shadow-flat-sm ${
                        isUser 
                          ? `${theme.userMsgBg}` 
                          : 'bg-neutral-950 border-neutral-800 text-neutral-300 font-sans'
                      }`}>
                        <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                        <span className="block text-[8px] text-neutral-500 mt-2 text-right font-mono font-bold">
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {loading && (
              /* Processing Animation Bubble */
              <div className="flex justify-start">
                <div className="flex gap-3 max-w-[85%]">
                  <div className="w-8 h-8 border-2 bg-neutral-950 border-neutral-800 text-neutral-400 flex items-center justify-center shrink-0">
                    <Bot className="w-3.5 h-3.5 animate-bounce" />
                  </div>
                  <div className="p-3 border-2 bg-neutral-950 border-neutral-800 text-neutral-500 text-[10px] flex gap-1 items-center font-mono uppercase">
                    Thinking
                    <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Error notice */}
          {error && (
            <div className="bg-rose-500/10 border-t-2 border-rose-550 text-rose-400 text-[9px] p-2.5 text-center flex items-center justify-center gap-1.5 font-mono uppercase">
              <AlertCircle className="w-3.5 h-3.5" />
              {error}
            </div>
          )}

          {/* Form chat input block */}
          <form 
            onSubmit={handleSend}
            className="p-4 border-t-2 border-neutral-800 bg-neutral-950 shrink-0"
            id="doc-chat-input-form"
          >
            <div className="relative flex items-center">
              <input 
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about formulas, proof steps..."
                className="w-full bg-neutral-900 border-2 border-neutral-800 focus:border-indigo-400 text-white text-xs py-3 pl-4 pr-10 outline-none transition-all placeholder:text-neutral-700 font-mono"
                disabled={loading || chatLoading}
                required
                id="doc-chat-text-input"
              />
              <button 
                type="submit"
                disabled={!question.trim() || loading || chatLoading}
                className={`absolute right-1.5 p-1.5 border-2 border-black text-black transition-all disabled:opacity-30 cursor-pointer ${theme.bg} ${theme.hoverBg}`}
                id="doc-chat-send-btn"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}
