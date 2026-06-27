/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User } from '../types';
import { authState } from '../lib/api';
import { 
  GraduationCap, 
  BookOpen, 
  MessageSquare, 
  Users, 
  Settings, 
  LogOut, 
  ShieldCheck, 
  UserSquare2,
  MailQuestion
} from 'lucide-react';

interface SidebarProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
}

export default function Sidebar({ user, activeTab, setActiveTab, onLogout }: SidebarProps) {
  // Select theme accent colors based on UserRole
  const getRoleAccent = () => {
    switch (user.role) {
      case 'student':
        return {
          border: 'border-lime-500/30',
          text: 'text-lime-400',
          bg: 'bg-lime-400/10',
          hoverBg: 'hover:bg-lime-400/5',
          activeBg: 'bg-lime-400 text-black font-black uppercase tracking-wider border-2 border-black shadow-flat-sm',
          badge: 'bg-lime-400/10 text-lime-400 border-lime-400/20'
        };
      case 'professor':
        return {
          border: 'border-indigo-500/30',
          text: 'text-indigo-400',
          bg: 'bg-indigo-400/10',
          hoverBg: 'hover:bg-indigo-400/5',
          activeBg: 'bg-indigo-500 text-black font-black uppercase tracking-wider border-2 border-black shadow-flat-sm',
          badge: 'bg-indigo-400/10 text-indigo-400 border-indigo-400/20'
        };
      case 'admin':
        return {
          border: 'border-rose-500/30',
          text: 'text-rose-400',
          bg: 'bg-rose-400/10',
          hoverBg: 'hover:bg-rose-400/5',
          activeBg: 'bg-rose-500 text-black font-black uppercase tracking-wider border-2 border-black shadow-flat-sm',
          badge: 'bg-rose-400/10 text-rose-400 border-rose-500/20'
        };
    }
  };

  const accent = getRoleAccent();

  const handleLogoutClick = () => {
    authState.logout();
    onLogout();
  };

  return (
    <div className="w-64 bg-neutral-950 border-r-2 border-neutral-800 flex flex-col h-full shrink-0" id="app-sidebar">
      {/* Sidebar Brand Header */}
      <div className="p-6 border-b-2 border-neutral-800 flex items-center gap-3 bg-black">
        <div className={`p-2 border-2 border-neutral-800 ${accent.bg} ${accent.text}`}>
          <GraduationCap className="w-6 h-6" />
        </div>
        <div>
          <span className="font-display font-black text-white text-2xl tracking-tighter uppercase block leading-none">
            FIRSAHI
          </span>
          <span className="text-[9px] uppercase tracking-widest font-mono font-bold text-neutral-500 block mt-1">
            // LMS PLATFORM
          </span>
        </div>
      </div>

      {/* User Information Card */}
      <div className="p-4 mx-4 my-4 bg-neutral-900 border-2 border-neutral-800 flex items-center gap-3 relative overflow-hidden shadow-flat-sm">
        <div className="absolute top-0 right-0 w-12 h-12 bg-white/5 rounded-full blur-xl" />
        <div className={`w-10 h-10 border-2 border-neutral-800 ${accent.bg} flex items-center justify-center font-display font-black ${accent.text} text-sm uppercase shrink-0`}>
          {user.fullName.substring(0, 2)}
        </div>
        <div className="min-w-0">
          <span className="font-sans font-black text-white text-sm block truncate" title={user.fullName}>{user.fullName}</span>
          <span className={`inline-flex items-center text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 mt-1.5 border rounded-none ${accent.badge}`}>
            {user.role}
          </span>
        </div>
      </div>

      {/* Navigation Options List */}
      <nav className="flex-1 px-4 space-y-2.5 overflow-y-auto">
        {user.role === 'admin' && (
          <button
            onClick={() => setActiveTab('admin-dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider transition-all duration-200 ${
              activeTab === 'admin-dashboard' 
                ? 'bg-rose-500 text-black border-2 border-black shadow-flat-sm' 
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900 border-2 border-transparent'
            }`}
            id="nav-admin-dashboard"
          >
            <ShieldCheck className="w-5 h-5 shrink-0" />
            Admin Console
          </button>
        )}

        {/* Subjects list nav option */}
        <button
          onClick={() => setActiveTab('subjects')}
          className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider transition-all duration-200 ${
            activeTab === 'subjects' || activeTab.startsWith('subject-detail')
              ? accent.activeBg 
              : 'text-neutral-400 hover:text-white hover:bg-neutral-900 border-2 border-transparent'
          }`}
          id="nav-subjects"
        >
          <BookOpen className="w-5 h-5 shrink-0" />
          {user.role === 'student' ? 'Enrolled Subjects' : 'Assigned Subjects'}
        </button>

        {/* Private Messaging option (Professors and Admins only) */}
        {user.role !== 'student' && (
          <button
            onClick={() => setActiveTab('private-messages')}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider transition-all duration-200 ${
              activeTab === 'private-messages' 
                ? accent.activeBg 
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900 border-2 border-transparent'
            }`}
            id="nav-private-messages"
          >
            <MessageSquare className="w-5 h-5 shrink-0" />
            Private Chats
          </button>
        )}

        {/* User Management view (Admin only) */}
        {user.role === 'admin' && (
          <button
            onClick={() => setActiveTab('user-management')}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider transition-all duration-200 ${
              activeTab === 'user-management' 
                ? 'bg-rose-500 text-black border-2 border-black shadow-flat-sm' 
                : 'text-neutral-400 hover:text-white hover:bg-neutral-900 border-2 border-transparent'
            }`}
            id="nav-user-management"
          >
            <Users className="w-5 h-5 shrink-0" />
            LMS Users Setup
          </button>
        )}

        <button
          onClick={() => setActiveTab('profile')}
          className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider transition-all duration-200 ${
            activeTab === 'profile' 
              ? accent.activeBg 
              : 'text-neutral-400 hover:text-white hover:bg-neutral-900 border-2 border-transparent'
          }`}
          id="nav-profile"
        >
          <UserSquare2 className="w-5 h-5 shrink-0" />
          My Profile
        </button>
      </nav>

      {/* Logout Action area */}
      <div className="p-4 border-t-2 border-neutral-800">
        <button
          onClick={handleLogoutClick}
          className="w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all duration-200 border-2 border-transparent hover:border-rose-500/20"
          id="sidebar-logout-btn"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          Sign Out System
        </button>
      </div>
    </div>
  );
}
