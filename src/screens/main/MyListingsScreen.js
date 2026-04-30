import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  db, collection, query, where, orderBy, onSnapshot,
  doc, deleteDoc, getCatEmoji, formatPrice,
} from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

export default function MyListingsScreen({ navigation }) {
  const { user } = useAuth();
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'marketItems'),
      where('sellerId', '==', user.uid),
      orderBy('createdAtTs', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [user.uid]);

  const handleDelete = (itemId) => {
    Alert.alert('Delete Listing', 'Remove this item from Campus Market?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try { await deleteDoc(doc(db, 'marketItems', itemId)); }
          catch (err) { Alert.alert('Error', 'Could not delete listing.'); }
        },
      },
    ]);
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      {item.images?.[0]
        ? <Image source={{ uri: item.images[0] }} style={styles.img} />
        : <View style={styles.imgPlaceholder}><Text style={{ fontSize: 28 }}>{getCatEmoji(item.category)}</Text></View>
      }
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.price}>{formatPrice(item.price, item.currency)}</Text>
        <Text style={styles.meta}>{item.category} · {item.condition}</Text>
      </View>
      <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id)}>
        <Ionicons name="trash-outline" size={20} color={Colors.red} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>My Listings</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Sell')}>
          <Ionicons name="add-circle" size={28} color={Colors.accent} />
        </TouchableOpacity>
      </View>

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>🛍️</Text>
                <Text style={styles.emptyText}>No listings yet.</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Sell')}>
                  <Text style={styles.emptyLink}>+ Post your first item</Text>
                </TouchableOpacity>
              </View>
            }
          />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: Colors.grey50 },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter-Black', color: Colors.dark },
  list:        { padding: 16, gap: 12, paddingBottom: 40 },
  card:        { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Colors.grey100 },
  img:         { width: 90, height: 90 },
  imgPlaceholder: { width: 90, height: 90, backgroundColor: Colors.grey100, alignItems: 'center', justifyContent: 'center' },
  info:        { flex: 1, padding: 12 },
  title:       { fontSize: 14, fontFamily: 'Inter-SemiBold', color: Colors.dark, marginBottom: 4 },
  price:       { fontSize: 16, fontFamily: 'Inter-Black', color: Colors.accent },
  meta:        { fontSize: 12, fontFamily: 'Inter-Medium', color: Colors.grey400, marginTop: 4 },
  deleteBtn:   { padding: 16, justifyContent: 'center' },
  empty:       { alignItems: 'center', paddingTop: 60 },
  emptyIcon:   { fontSize: 48, marginBottom: 12 },
  emptyText:   { fontSize: 15, fontFamily: 'Inter-Medium', color: Colors.grey500, marginBottom: 8 },
  emptyLink:   { fontSize: 14, fontFamily: 'Inter-Bold', color: Colors.accent },
});
