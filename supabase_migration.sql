-- Firsahi Learning Management System (LMS) - Supabase Setup Migration SQL
-- Run this script in your Supabase SQL Editor to initialize the database schema, RLS policies, and triggers.

-- Enable UUID extension if not already present
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- 1. DATABASE TABLES
-- ==========================================

-- 1.1 Users Table
CREATE TABLE IF NOT EXISTS public.users (
  id            UUID PRIMARY KEY,         -- Linked to Supabase Auth user ID
  email         TEXT UNIQUE NOT NULL,     -- Used for login
  full_name     TEXT NOT NULL,            -- First + last name
  gender        TEXT,                     -- 'Male' | 'Female' | 'Prefer not to say'
  role          TEXT NOT NULL,            -- 'student' | 'professor' | 'admin'
  roll_number   TEXT UNIQUE,              -- Students only; university roll number
  created_at    TIMESTAMPTZ DEFAULT now(),
  is_active     BOOLEAN DEFAULT true      -- Admin can deactivate; false = cannot login
);

-- 1.2 Subjects Table
CREATE TABLE IF NOT EXISTS public.subjects (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          TEXT NOT NULL,            -- e.g., 'Advanced Calculus'
  created_by    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- 1.3 Subject Professors Junction Table
CREATE TABLE IF NOT EXISTS public.subject_professors (
  subject_id    UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  professor_id  UUID REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_at   TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (subject_id, professor_id)
);

-- 1.4 Subject Students Junction Table
CREATE TABLE IF NOT EXISTS public.subject_students (
  subject_id    UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  student_id    UUID REFERENCES public.users(id) ON DELETE CASCADE,
  enrolled_at   TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (subject_id, student_id)
);

-- 1.5 Documents Table
CREATE TABLE IF NOT EXISTS public.documents (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id         UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  uploaded_by        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  file_name          TEXT NOT NULL,
  file_type          TEXT NOT NULL,           -- MIME type, e.g., 'application/pdf'
  file_url           TEXT NOT NULL,           -- Storage public / signed URL
  txt_content        TEXT,                    -- Structured plain text from Gemini OCR
  processing_status  TEXT DEFAULT 'pending',  -- 'pending' | 'done' | 'processing_failed'
  uploaded_at        TIMESTAMPTZ DEFAULT now()
);

-- 1.6 Group Messages Table
CREATE TABLE IF NOT EXISTS public.group_messages (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id    UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  sender_id     UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content       TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now(),
  is_deleted    BOOLEAN DEFAULT false    -- Soft delete
);

-- 1.7 Private Messages Table
CREATE TABLE IF NOT EXISTS public.private_messages (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id     UUID REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id  UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content       TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now(),
  is_read       BOOLEAN DEFAULT false
);

-- 1.8 Document Chat Sessions Table
CREATE TABLE IF NOT EXISTS public.document_chat_sessions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID REFERENCES public.users(id) ON DELETE CASCADE,
  document_id   UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, document_id)           -- One session per user per document
);

-- 1.9 Document Chat Messages Table
CREATE TABLE IF NOT EXISTS public.document_chat_messages (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id    UUID REFERENCES public.document_chat_sessions(id) ON DELETE CASCADE,
  role          TEXT NOT NULL,            -- 'user' | 'assistant'
  content       TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- ==========================================
-- 2. DATABASE VIEWS
-- ==========================================

-- 2.1 Masked Users View
-- Mask other students' first names (e.g. Abdullah -> Abd#####), hiding last names or formatting them.
CREATE OR REPLACE VIEW public.masked_users AS
SELECT
  id,
  role,
  CASE 
    WHEN role = 'student' THEN 
      CONCAT(
        LEFT(SPLIT_PART(full_name, ' ', 1), 3),
        REPEAT('#', GREATEST(LENGTH(SPLIT_PART(full_name, ' ', 1)) - 3, 0)),
        CASE 
          WHEN SPLIT_PART(full_name, ' ', 2) <> '' THEN ' #####'
          ELSE ''
        END
      )
    ELSE full_name
  END AS display_name,
  email,
  roll_number,
  gender,
  is_active,
  created_at
FROM public.users;

-- ==========================================
-- 3. AUTOMATIC PROFILE SYNCHRONIZATION
-- ==========================================

-- Trigger to automatically create or update public.users whenever an Auth user is created/updated.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, gender, role, roll_number, is_active, created_at)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'fullName', 'New User'),
    COALESCE(new.raw_user_meta_data->>'gender', 'Prefer not to say'),
    COALESCE(new.raw_user_meta_data->>'role', 'student'),
    new.raw_user_meta_data->>'roll_number',
    true,
    COALESCE(new.created_at, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    gender = EXCLUDED.gender,
    role = EXCLUDED.role,
    roll_number = EXCLUDED.roll_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==========================================
-- 4. ROW-LEVEL SECURITY (RLS) POLICIES
-- ==========================================

-- Enable Row-Level Security on all base tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_professors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chat_messages ENABLE ROW LEVEL SECURITY;

-- 4.1 Users table RLS
CREATE POLICY "Allow individual user to read their own profile" ON public.users
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "Allow professors and admins to read all profiles" ON public.users
  FOR SELECT TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) IN ('professor', 'admin')
  );

CREATE POLICY "Allow admins full operations on users" ON public.users
  FOR ALL TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
  );

-- 4.2 Subjects table RLS
CREATE POLICY "Allow anyone authenticated to view subjects" ON public.subjects
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow admins full operations on subjects" ON public.subjects
  FOR ALL TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
  );

-- 4.3 Subject Professors RLS
CREATE POLICY "Allow anyone authenticated to view subject_professors" ON public.subject_professors
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow admins full operations on subject_professors" ON public.subject_professors
  FOR ALL TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
  );

-- 4.4 Subject Students RLS
CREATE POLICY "Allow anyone authenticated to view subject_students" ON public.subject_students
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow professors and admins full operations on subject_students" ON public.subject_students
  FOR ALL TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) IN ('professor', 'admin')
  );

-- 4.5 Documents table RLS
CREATE POLICY "Allow authenticated students to select documents from enrolled subjects" ON public.documents
  FOR SELECT TO authenticated USING (
    subject_id IN (
      SELECT subject_id FROM public.subject_students WHERE student_id = auth.uid()
    ) OR (SELECT role FROM public.users WHERE id = auth.uid()) IN ('professor', 'admin')
  );

CREATE POLICY "Allow professors and admins full document management" ON public.documents
  FOR ALL TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) IN ('professor', 'admin')
  );

-- 4.6 Group Messages table RLS
CREATE POLICY "Allow members of subjects to read group messages" ON public.group_messages
  FOR SELECT TO authenticated USING (
    subject_id IN (
      SELECT subject_id FROM public.subject_students WHERE student_id = auth.uid()
    ) OR 
    subject_id IN (
      SELECT subject_id FROM public.subject_professors WHERE professor_id = auth.uid()
    ) OR
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Allow members of subjects to insert group messages" ON public.group_messages
  FOR INSERT TO authenticated WITH CHECK (
    sender_id = auth.uid() AND (
      subject_id IN (
        SELECT subject_id FROM public.subject_students WHERE student_id = auth.uid()
      ) OR 
      subject_id IN (
        SELECT subject_id FROM public.subject_professors WHERE professor_id = auth.uid()
      ) OR
      (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
    )
  );

CREATE POLICY "Allow professors and admins to update/delete group messages" ON public.group_messages
  FOR UPDATE TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin' OR (
      (SELECT role FROM public.users WHERE id = auth.uid()) = 'professor' AND 
      subject_id IN (
        SELECT subject_id FROM public.subject_professors WHERE professor_id = auth.uid()
      )
    )
  );

-- 4.7 Private Messages table RLS
CREATE POLICY "Allow sender or recipient to access private messages" ON public.private_messages
  FOR SELECT TO authenticated USING (
    sender_id = auth.uid() OR recipient_id = auth.uid()
  );

CREATE POLICY "Allow sender to write private messages" ON public.private_messages
  FOR INSERT TO authenticated WITH CHECK (
    sender_id = auth.uid() AND (
      (SELECT role FROM public.users WHERE id = auth.uid()) IN ('professor', 'admin') OR
      (SELECT role FROM public.users WHERE id = recipient_id) IN ('professor', 'admin')
    )
  );

CREATE POLICY "Allow recipient or sender to update private messages" ON public.private_messages
  FOR UPDATE TO authenticated USING (
    sender_id = auth.uid() OR recipient_id = auth.uid()
  );

-- 4.8 Document Chat Sessions table RLS
CREATE POLICY "Allow users to manage their own document chat sessions" ON public.document_chat_sessions
  FOR ALL TO authenticated USING (user_id = auth.uid());

-- 4.9 Document Chat Messages table RLS
CREATE POLICY "Allow users to read their own document chat messages" ON public.document_chat_messages
  FOR SELECT TO authenticated USING (
    session_id IN (
      SELECT id FROM public.document_chat_sessions WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Allow users to write their own document chat messages" ON public.document_chat_messages
  FOR INSERT TO authenticated WITH CHECK (
    session_id IN (
      SELECT id FROM public.document_chat_sessions WHERE user_id = auth.uid()
    )
  );

-- ==========================================
-- 5. OPTIONAL SEED DATA (For initialization)
-- ==========================================

-- Seed default system subjects if they do not exist
-- NOTE: Admins and professors should be created via Supabase Auth signup flow first.
-- These subjects will be accessible as soon as professors and students are enrolled.
INSERT INTO public.subjects (id, name) VALUES 
  ('d1f608bf-8ef4-4f05-b778-d5e82103328e', 'Advanced Calculus'),
  ('a82a0b81-a960-40e1-a08b-b8df05307bc1', 'English Literature')
ON CONFLICT (id) DO NOTHING;
