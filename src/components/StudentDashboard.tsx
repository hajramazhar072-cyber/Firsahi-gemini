/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, Subject, Document, GroupMessage } from '../types';
import { api } from '../lib/api';
import { 
  BookOpen, 
  FileText, 
  MessageSquare, 
  Eye, 
  Sparkles, 
  Send, 
  GraduationCap, 
  FileCode2,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { motion } from 'motion/react';

interface StudentDashboardProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenDocumentChat: (doc: Document) => void;
}

export default function StudentDashboard({ user, activeTab, setActiveTab, onOpenDocumentChat }: StudentDashboardProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [chatMessages, setChatMessages] = useState<GroupMessage[]>([]);
  const [newMsgContent, setNewMsgContent] = useState<string>('');
  
  const [loadingSubjects, setLoadingSubjects] = useState<boolean>(true);
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);
  const [loadingChat, setLoadingChat] = useState<boolean>(false);
  const [chatSending, setChatSending] = useState<boolean>(false);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Load enrolled subjects
  useEffect(() => {
    const fetchSubjects = async () => {
      setLoadingSubjects(true);
      try {
        const data = await api.getSubjects();
        setSubjects(data);
        if (data.length > 0) {
          setSelectedSubject(data[0]);
        }
      } catch (err) {
        console.error('Failed to load subjects', err);
      } finally {
        setLoadingSubjects(false);
      }
    };
    fetchSubjects();
  }, []);

  // Load documents and chats when selectedSubject changes
  useEffect(() => {
    if (!selectedSubject) return;

    const fetchSubjectData = async () => {
      setLoadingDocs(true);
      setLoadingChat(true);
      try {
        const docs = await api.getDocuments(selectedSubject.id);
        setDocuments(docs);

        const msgs = await api.getGroupMessages(selectedSubject.id);
        setChatMessages(msgs);
      } catch (err) {
        console.error('Failed to load subject materials', err);
      } finally {
        setLoadingDocs(false);
        setLoadingChat(false);
      }
    };

    fetchSubjectData();

    // Set up real-time-like polling for chat updates
    const interval = setInterval(async () => {
      try {
        const msgs = await api.getGroupMessages(selectedSubject.id);
        setChatMessages(msgs);
      } catch (e) {
        // Silent error for polling
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [selectedSubject]);

  // Scroll group chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject || !newMsgContent.trim() || chatSending) return;

    setChatSending(true);
    const content = newMsgContent;
    setNewMsgContent('');

    try {
      const sentMsg = await api.sendGroupMessage(selectedSubject.id, content);
      setChatMessages(prev => [...prev, sentMsg]);
    } catch (err) {
      console.error('Failed to send message', err);
    } finally {
      setChatSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden font-sans text-neutral-300 bg-neutral-950" id="student-panel">
      
      {/* Subject Selector Bar */}
      <div className="bg-neutral-900 border-b-2 border-neutral-800 p-6 flex flex-col gap-4 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">
              <span className="text-outline mr-2">STUDENT</span>
              <span className="text-lime-400">PORTAL CORE</span>
            </h1>
            <p className="text-neutral-400 text-xs font-mono mt-1">// BROWSE COURSE MATERIALS AND INITIATE MULTIMODAL DOCUMENT CHATS</p>
          </div>
          <div className="flex items-center gap-3 bg-neutral-950 px-4 py-2 border-2 border-neutral-800 text-xs">
            <Calendar className="w-4 h-4 text-lime-400" />
            <span className="text-lime-400 font-bold font-mono uppercase tracking-widest">SESSION: 2026</span>
          </div>
        </div>

        {/* Subjects list as buttons */}
        <div className="flex gap-2.5 overflow-x-auto pb-1" id="subject-tab-selector">
          {loadingSubjects ? (
            <div className="text-neutral-500 text-xs font-mono">// Loading enrolled subject registry...</div>
          ) : subjects.length === 0 ? (
            <div className="text-neutral-500 text-xs italic font-mono">// No subject classes assigned. Contact administration.</div>
          ) : (
            subjects.map(subj => (
              <button
                key={subj.id}
                onClick={() => setSelectedSubject(subj)}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider cursor-pointer border-2 transition-all ${
                  selectedSubject?.id === subj.id
                    ? 'bg-lime-400 border-black text-black shadow-flat-sm'
                    : 'bg-neutral-950 border-neutral-850 text-neutral-400 hover:text-white hover:border-neutral-700'
                }`}
              >
                {subj.name}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Content Pane */}
      {selectedSubject && (
        <div className="flex-1 flex overflow-hidden">
          
          {/* Column 1: Document resources */}
          <div className="flex-1 flex flex-col p-6 overflow-y-auto bg-neutral-950">
            <h3 className="text-xs font-black uppercase tracking-widest text-white font-mono mb-4 flex items-center gap-2">
              <FileCode2 className="text-lime-400 w-4 h-4" />
              // ASSIGNED LECTURES & READING MATERIALS
            </h3>

            {loadingDocs ? (
              <div className="text-neutral-500 text-xs font-mono">// Fetching material records...</div>
            ) : documents.length === 0 ? (
              <div className="bg-neutral-900 border-2 border-neutral-800 p-8 text-center text-neutral-500 shadow-flat-sm">
                <FileText className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
                <p className="text-xs font-black uppercase tracking-widest text-white">// NO COURSE NOTES UPLOADED</p>
                <p className="text-[10px] mt-1 text-neutral-500 font-mono">Assigned Professor has not published notes to this directory yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5" id="materials-grid">
                {documents.map(doc => (
                  <div 
                    key={doc.id}
                    className="bg-neutral-900 border-2 border-neutral-800 p-5 flex flex-col justify-between transition-all group relative overflow-hidden shadow-flat-sm hover:shadow-flat-md"
                  >
                    <div className="absolute top-0 right-0 w-16 h-16 bg-lime-400/5 rounded-full blur-xl group-hover:bg-lime-400/10 transition-all" />
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[9px] font-mono font-black bg-neutral-950 text-lime-400 border-2 border-neutral-800 uppercase px-2 py-0.5">
                          {doc.fileType.split('/')[1] || 'DOC'}
                        </span>
                        <span className="text-[9px] text-neutral-500 font-mono uppercase font-bold">
                          {new Date(doc.uploadedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="text-white font-display font-black text-base leading-snug truncate" title={doc.fileName}>
                        {doc.fileName}
                      </h4>
                      <p className="text-neutral-400 text-[10px] font-mono mt-1 uppercase">
                        AI OCR PARSING:{' '}
                        <span className={`font-black ${doc.processingStatus === 'done' ? 'text-lime-400' : 'text-amber-500'}`}>
                          {doc.processingStatus === 'done' ? 'COMPLETED' : 'PROCESSING'}
                        </span>
                      </p>
                    </div>

                    <div className="mt-5 flex gap-2">
                      <button 
                        onClick={() => onOpenDocumentChat(doc)}
                        className="flex-1 bg-lime-400 hover:bg-lime-300 text-black font-black py-2.5 px-3 text-xs flex items-center justify-center gap-1.5 transition-all border-2 border-black shadow-flat-sm active:translate-x-[1px] active:translate-y-[1px] cursor-pointer uppercase tracking-wider"
                        id={`btn-chat-doc-${doc.id}`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Study Q&A
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Subject Group Chat (Real-time updates) */}
          <div className="w-80 border-l-2 border-neutral-800 flex flex-col bg-neutral-900 overflow-hidden shrink-0">
            {/* Header info */}
            <div className="p-4 border-b-2 border-neutral-800 flex items-center justify-between bg-black">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-lime-400" />
                <span className="text-xs font-black text-white uppercase tracking-wider font-mono">CLASSROOM FEED</span>
              </div>
              <span className="text-[9px] text-lime-400 bg-lime-400/10 px-2 py-0.5 border border-lime-400/20 font-black uppercase font-mono tracking-widest animate-pulse">
                LIVE
              </span>
            </div>

            {/* Message streams list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4" id="group-chat-scroller">
              {loadingChat ? (
                <div className="text-neutral-500 text-xs text-center py-10 font-mono">// SYNCING IN-MEMORY LOGS...</div>
              ) : chatMessages.length === 0 ? (
                <div className="text-neutral-500 text-xs text-center py-12 italic font-mono">// No bulletin board messages posted yet.</div>
              ) : (
                chatMessages.map(msg => (
                  <div key={msg.id} className="flex flex-col">
                    <div className="flex items-baseline justify-between mb-1">
                      <span className={`text-[10px] font-black uppercase tracking-wider ${
                        msg.senderRole === 'professor' ? 'text-indigo-400' :
                        msg.senderRole === 'admin' ? 'text-rose-400' : 'text-neutral-400'
                      }`}>
                        {msg.senderName}
                      </span>
                      <span className="text-[8px] text-neutral-500 font-mono">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className={`p-3 text-xs font-sans border-2 ${
                      msg.isDeleted 
                        ? 'bg-neutral-950/40 border-neutral-800 text-neutral-600 italic' 
                        : 'bg-neutral-950 border-neutral-800 text-neutral-200'
                    }`}>
                      {msg.isDeleted ? 'This broadcast was removed by a moderator.' : msg.content}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat message composer form */}
            <form onSubmit={handleSendMessage} className="p-3 border-t-2 border-neutral-800 bg-neutral-950 shrink-0" id="group-chat-compose-form">
              <div className="relative flex items-center">
                <input 
                  type="text"
                  value={newMsgContent}
                  onChange={(e) => setNewMsgContent(e.target.value)}
                  placeholder="COMPOSE BROADCAST..."
                  className="w-full bg-neutral-900 border-2 border-neutral-800 focus:border-lime-400 text-white text-xs py-2.5 pl-3 pr-10 outline-none transition-all placeholder:text-neutral-700 font-mono"
                  disabled={chatSending}
                  required
                  id="group-chat-composer-input"
                />
                <button 
                  type="submit"
                  disabled={!newMsgContent.trim() || chatSending}
                  className="absolute right-1.5 p-1.5 bg-lime-400 hover:bg-lime-300 text-black border-2 border-black transition-all disabled:opacity-30 cursor-pointer"
                  id="group-chat-composer-submit"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

        </div>
      )}
    </div>
  );
}
