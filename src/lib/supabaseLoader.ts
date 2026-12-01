import { supabase, isSupabaseConfigured, withSupabaseTimeout } from './supabaseClient';
import { Question, Note, Byte } from './dataLoader';

function mapQuestionPayload(question: Partial<Question> & { id: string }) {
  return {
    id: question.id,
    question: question.question,
    options: question.options,
    answer: question.answer,
    explanation: question.explanation || '',
    topic: question.topic,
    difficulty: question.difficulty || 'medium',
    source: question.source || 'Manual',
    major: question.major ?? null,
    sub_type: question.sub_type ?? null,
    year: question.year !== undefined ? String(question.year) : null,
    course: question.course ?? null,
    chapter: question.chapter ?? null,
    image_url: question.imageUrl ?? null,
  };
}

/**
 * Saves a question to Supabase (insert or update).
 */
export async function saveQuestionToSupabase(
  question: Partial<Question> & { id: string },
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('questions').upsert(mapQuestionPayload(question), { onConflict: 'id' }),
      6000,
    );
    if (error) {
      console.error('Error saving question to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error saving question to Supabase:', err);
    return false;
  }
}

/**
 * Batch-upserts questions to Supabase in chunks of 100.
 */
export async function saveQuestionsBatchToSupabase(
  questions: Array<Partial<Question> & { id: string }>,
): Promise<{ imported: number; failed: number }> {
  if (!isSupabaseConfigured() || questions.length === 0) {
    return { imported: 0, failed: questions.length };
  }

  let imported = 0;
  let failed = 0;
  const chunkSize = 100;

  for (let i = 0; i < questions.length; i += chunkSize) {
    const chunk = questions.slice(i, i + chunkSize).map(mapQuestionPayload);
    try {
      const { error } = await withSupabaseTimeout(
        supabase.from('questions').upsert(chunk, { onConflict: 'id' }),
        8000,
      );
      if (error) {
        failed += chunk.length;
      } else {
        imported += chunk.length;
      }
    } catch {
      failed += chunk.length;
    }
  }

  return { imported, failed };
}

/**
 * Updates a question in Supabase.
 */
export async function updateQuestionInSupabase(
  id: string,
  data: Partial<Question>,
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const updateData: Record<string, unknown> = {};
  if (data.question !== undefined) updateData.question = data.question;
  if (data.options !== undefined) updateData.options = data.options;
  if (data.answer !== undefined) updateData.answer = data.answer;
  if (data.explanation !== undefined) updateData.explanation = data.explanation;
  if (data.topic !== undefined) updateData.topic = data.topic;
  if (data.difficulty !== undefined) updateData.difficulty = data.difficulty;
  if (data.source !== undefined) updateData.source = data.source;
  if (data.major !== undefined) updateData.major = data.major;
  if (data.sub_type !== undefined) updateData.sub_type = data.sub_type;
  if (data.year !== undefined) updateData.year = String(data.year);
  if (data.course !== undefined) updateData.course = data.course;
  if (data.chapter !== undefined) updateData.chapter = data.chapter;
  if (data.imageUrl !== undefined) updateData.image_url = data.imageUrl;

  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('questions').update(updateData).eq('id', id),
      6000,
    );
    if (error) {
      console.error('Error updating question:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error updating question:', err);
    return false;
  }
}

/**
 * Deletes a single question from Supabase.
 */
export async function deleteQuestionFromSupabase(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('questions').delete().eq('id', id),
      5000,
    );
    if (error) {
      console.error('Error deleting question:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error deleting question:', err);
    return false;
  }
}

/**
 * Deletes all questions for a specific source from Supabase.
 */
export async function deleteTopicQuestions(source: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('questions').delete().eq('source', source),
      6000,
    );
    if (error) {
      console.error('Error deleting topic questions:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error deleting topic questions:', err);
    return false;
  }
}

export async function saveNoteToSupabase(note: Note, userId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('notes').upsert({
        id: note.id,
        user_id: userId,
        topic: note.topic,
        course: note.course,
        title: note.title,
        summary: note.summary,
        key_points: note.key_points || [],
        body: note.body,
        images: note.images || [],
        source: note.source,
        links: note.links || [],
        label: note.label,
        major: note.major || 'Both',
        date: note.date,
        github_url: note.githubUrl,
        video_url: note.videoUrl,
        video_urls: note.videoUrls || [],
      }),
      6000,
    );
    if (error) {
      console.error('Error saving note to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error saving note to Supabase:', err);
    return false;
  }
}

export async function deleteNoteFromSupabase(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('notes').delete().eq('id', id),
      5000,
    );
    if (error) {
      console.error('Error deleting note from Supabase:', error);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function saveByteToSupabase(byte: Byte, userId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const baseData = {
    id: byte.id,
    user_id: userId,
    topic: byte.topic,
    sub_topic: byte.sub_topic || '',
    title: byte.title,
    content: byte.content,
    images: byte.images,
    video_url: byte.videoUrl,
    related_question_ids: byte.relatedQuestionIds,
    source: byte.source,
    major: byte.major || 'Both',
    date: byte.date,
    github_url: byte.githubUrl,
  };

  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('bytes').upsert({
        ...baseData,
        video_urls: byte.videoUrls || [],
      }),
      6000,
    );

    if (error) {
      console.warn('Upsert with video_urls failed, retrying without video_urls:', error.message);
      const { error: retryError } = await withSupabaseTimeout(
        supabase.from('bytes').upsert(baseData),
        6000,
      );
      if (retryError) {
        console.error('Error saving byte to Supabase (retry):', retryError);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.error('Error saving byte to Supabase:', err);
    return false;
  }
}

export async function deleteByteFromSupabase(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('bytes').delete().eq('id', id),
      5000,
    );
    if (error) {
      console.error('Error deleting byte from Supabase:', error);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function saveCourseToSupabase(courseName: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('courses').upsert({ name: courseName }, { onConflict: 'name' }),
      5000,
    );
    if (error) {
      console.error('Error saving course to Supabase:', error);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserAccount(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('profiles').delete().eq('id', userId),
      5000,
    );
    if (error) {
      console.error('Error deleting user profile:', error);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
