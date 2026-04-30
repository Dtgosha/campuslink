import {
  db, collection, doc, addDoc, updateDoc,
  query, where, getDocs, serverTimestamp,
} from './firebase';

const FLAG_THRESHOLD       = 3;   // reports to auto-flag content
const WHISPER_SUSPEND_LIMIT = 5;   // flagged whispers before account suspension

/** Suspend a user account (admin triggered or auto) */
export async function suspendUser(uid) {
  try {
    await updateDoc(doc(db, 'users', uid), { suspended: true });
  } catch (err) {
    console.error('[Moderation] suspendUser:', err);
  }
}

/**
 * Report a piece of content.
 * Auto-flags it if >= FLAG_THRESHOLD unique reporters.
 */
export async function reportContent({
  contentId,
  contentType,      // 'post' | 'listing' | 'comment'
  contentCollection, // Firestore collection path string e.g. 'feedPosts'
  reason,
  reportedBy,       // uid of reporter
}) {
  try {
    // Prevent duplicate reports from same user
    const existing = await getDocs(
      query(
        collection(db, 'reports'),
        where('contentId', '==', contentId),
        where('reportedBy', '==', reportedBy)
      )
    );
    if (!existing.empty) return { success: false, error: 'You have already reported this.' };

    await addDoc(collection(db, 'reports'), {
      contentId,
      contentType,
      contentCollection,
      reason,
      reportedBy,
      status: 'pending',
      createdAt: serverTimestamp(),
    });

    // Count total unique reporters for this content
    const allReports = await getDocs(
      query(collection(db, 'reports'), where('contentId', '==', contentId))
    );

    // Auto-flag at threshold
    if (allReports.size >= FLAG_THRESHOLD && contentCollection) {
      await updateDoc(doc(db, contentCollection, contentId), { flagged: true });
    }

    return { success: true };
  } catch (err) {
    console.error('[Moderation] Report error:', err);
    return { success: false, error: 'Failed to submit report.' };
  }
}

export const REPORT_REASONS = ['Spam', 'Inappropriate Content', 'Scam / Fraud', 'Harassment', 'Misinformation', 'Other'];
