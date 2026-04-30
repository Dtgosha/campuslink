import {
  db, collection, doc, addDoc, updateDoc, getDocs,
  query, where, serverTimestamp,
} from './firebase';

/** Send a connection request from fromUid → toUid */
export async function sendConnectionRequest(fromUid, toUid) {
  const snap = await getDocs(
    query(collection(db, 'connections'), where('users', 'array-contains', fromUid))
  );
  const exists = snap.docs.find((d) => d.data().users.includes(toUid));
  if (exists) return { success: false, error: 'Connection already exists.' };

  await addDoc(collection(db, 'connections'), {
    users:     [fromUid, toUid].sort(),
    initiator: fromUid,
    status:    'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { success: true };
}

/** Accept or decline a connection request */
export async function respondToRequest(connectionId, accept) {
  await updateDoc(doc(db, 'connections', connectionId), {
    status:    accept ? 'associate' : 'declined',
    updatedAt: serverTimestamp(),
  });
}

/** Upgrade an Associate to a Friend */
export async function upgradeFriendship(connectionId) {
  await updateDoc(doc(db, 'connections', connectionId), {
    status:    'friend',
    updatedAt: serverTimestamp(),
  });
}

/** Get the connection status between myUid and another user */
export async function getConnectionStatus(myUid, otherUid) {
  const snap = await getDocs(
    query(collection(db, 'connections'), where('users', 'array-contains', myUid))
  );
  const conn = snap.docs.find((d) => d.data().users.includes(otherUid));
  if (!conn) return null;
  return { id: conn.id, ...conn.data() };
}

/** Get all connections by status for a user */
export async function getMyConnections(myUid, statusFilter) {
  const snap = await getDocs(
    query(
      collection(db, 'connections'),
      where('users', 'array-contains', myUid),
      where('status', '==', statusFilter)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Get pending requests sent TO myUid (not by me) */
export async function getPendingRequests(myUid) {
  const snap = await getDocs(
    query(
      collection(db, 'connections'),
      where('users', 'array-contains', myUid),
      where('status', '==', 'pending')
    )
  );
  return snap.docs
    .filter((d) => d.data().initiator !== myUid)
    .map((d) => ({ id: d.id, ...d.data() }));
}

/** Get UIDs of all connected users (associates + friends, for feed filtering) */
export async function getNetworkUids(myUid) {
  const snap = await getDocs(
    query(collection(db, 'connections'), where('users', 'array-contains', myUid))
  );
  return snap.docs
    .filter((d) => ['associate', 'friend'].includes(d.data().status))
    .map((d) => d.data().users.find((u) => u !== myUid))
    .filter(Boolean)
    .slice(0, 30); // Firestore 'in' query limit
}
