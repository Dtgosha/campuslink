import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, ActivityIndicator, TextInput, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  db, collection, query, orderBy, limit, startAfter, onSnapshot, getDocs,
  getCatEmoji, formatPrice,
} from '../../services/firebase';
import { reportContent, REPORT_REASONS } from '../../services/moderation';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';
import { Ionicons } from '@expo/vector-icons';

const CATEGORIES = ['All', 'Accommodation', 'Stationery', 'Food', 'Clothes', 'Electronics', 'General', 'Services'];
const PAGE_SIZE  = 15;

export default function MarketScreen({ navigation }) {
  const { user } = useAuth();
  const [items, setItems]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc]       = useState(null);
  const [hasMore, setHasMore]       = useState(true);
  const [activeCat, setActiveCat]   = useState('All');
  const [search, setSearch]         = useState('');

  useEffect(() => {
    let mounted = true;
    const q = query(collection(db, 'marketItems'), orderBy('createdAtTs', 'desc'), limit(PAGE_SIZE));
    const unsub = onSnapshot(q, (snap) => {
      if (!mounted) return;
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLastDoc(snap.docs[snap.docs.length - 1] || null);
      setHasMore(snap.docs.length === PAGE_SIZE);
      setLoading(false);
    }, () => setLoading(false));
    return () => { mounted = false; unsub(); };
  }, []);

  const loadMore = async () => {
    if (!hasMore || loadingMore || !lastDoc) return;
    setLoadingMore(true);
    const q = query(collection(db, 'marketItems'), orderBy('createdAtTs', 'desc'), startAfter(lastDoc), limit(PAGE_SIZE));
    const snap = await getDocs(q);
    setItems((prev) => [...prev, ...snap.docs.map((d) => ({ id: d.id, ...d.data() }))]);
    setLastDoc(snap.docs[snap.docs.length - 1] || null);
    setHasMore(snap.docs.length === PAGE_SIZE);
    setLoadingMore(false);
  };

  const filteredItems = items.filter((item) => {
    if (item.flagged) return false;
    const matchCat    = activeCat === 'All' || item.category === activeCat;
    const matchSearch = (item.title || '').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleReport = (itemId) => {
    Alert.alert('Report Listing', 'Why are you reporting this?',
      REPORT_REASONS.map((r) => ({
        text: r,
        onPress: async () => {
          const res = await reportContent({ contentId: itemId, contentType: 'listing', contentCollection: 'marketItems', reason: r, reportedBy: user.uid });
          Alert.alert(res.success ? '✓ Reported' : 'Note', res.success ? 'Thank you.' : res.error);
        },
      })).concat([{ text: 'Cancel', style: 'cancel' }])
    );
  };

  const renderItem = ({ item }) => {
    const isFree    = !item.price || Number(item.price) <= 0;
    const priceText = isFree ? 'Free' : formatPrice(item.price, item.currency);
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('MarketDetail', { item })}
        onLongPress={() => handleReport(item.id)}
      >
        <View style={styles.imgWrap}>
          {item.images?.length > 0
            ? <Image source={{ uri: item.images[0] }} style={styles.cardImage} resizeMode="cover" />
            : <View style={styles.placeholderImg}><Text style={styles.placeholderIcon}>{getCatEmoji(item.category)}</Text></View>
          }
          <View style={styles.badgeWrap}><Text style={styles.badgeText}>{getCatEmoji(item.category)} {item.category || 'General'}</Text></View>
          {item.condition && <View style={styles.conditionBadge}><Text style={styles.conditionText}>{item.condition}</Text></View>}
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.price}>{priceText}</Text>
          <Text style={styles.title} numberOfLines={2}>{item.title || 'Untitled'}</Text>
          <View style={styles.sellerRow}>
            <Ionicons name="person-outline" size={10} color={Colors.grey400} />
            <Text style={styles.meta}> {item.sellerName || 'Student'}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const Footer = loadingMore
    ? <ActivityIndicator color={Colors.accent} style={{ padding: 20 }} />
    : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Campus Market</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => navigation.navigate('MyListings')} style={styles.headerBtn}>
            <Ionicons name="list-outline" size={22} color={Colors.grey600} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Sell')} style={[styles.headerBtn, styles.sellBtn]}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.sellBtnTxt}>Sell</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={Colors.grey400} style={{ marginRight: 8 }} />
          <TextInput style={styles.searchInput} placeholder="Search items…" value={search} onChangeText={setSearch} placeholderTextColor={Colors.grey400} />
          {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={Colors.grey400} /></TouchableOpacity>}
        </View>
      </View>

      {/* Category pills */}
      <View style={styles.catWrap}>
        <FlatList
          horizontal showsHorizontalScrollIndicator={false}
          data={CATEGORIES} keyExtractor={(c) => c}
          contentContainerStyle={styles.catContent}
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.catPill, activeCat === item && styles.catPillActive]} onPress={() => setActiveCat(item)}>
              <Text style={[styles.catText, activeCat === item && styles.catTextActive]}>
                {item === 'All' ? '📦 All' : `${getCatEmoji(item)} ${item}`}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {!loading && <View style={styles.resultsRow}><Text style={styles.resultsText}>{filteredItems.length} item{filteredItems.length !== 1 && 's'}</Text></View>}

      {loading
        ? <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 40 }} />
        : <FlatList
            data={filteredItems} keyExtractor={(i) => i.id}
            renderItem={renderItem} numColumns={2}
            contentContainerStyle={styles.listContent} columnWrapperStyle={styles.row}
            ListFooterComponent={Footer}
            onEndReached={loadMore} onEndReachedThreshold={0.4}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>🛍️</Text>
                <Text style={styles.emptyText}>No items found.</Text>
                {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Text style={styles.clearSearch}>Clear search</Text></TouchableOpacity>}
              </View>
            }
          />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: Colors.grey50 },
  header:      { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 20, fontFamily: 'Inter-Black', color: Colors.dark },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerBtn:   { padding: 6 },
  sellBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.accent, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  sellBtnTxt:  { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 13 },
  searchWrap:  { padding: 12, backgroundColor: '#fff' },
  searchRow:   { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.grey100, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark },
  catWrap:     { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  catContent:  { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  catPill:     { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Colors.grey200 },
  catPillActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  catText:     { fontSize: 12, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  catTextActive: { color: '#fff' },
  resultsRow:  { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  resultsText: { fontSize: 11, fontFamily: 'Inter-SemiBold', color: Colors.grey400 },
  listContent: { padding: 12, paddingBottom: 80 },
  row:         { gap: 12, marginBottom: 12 },
  card:        { flex: 1, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Colors.grey100 },
  imgWrap:     { position: 'relative' },
  cardImage:   { width: '100%', height: 140, backgroundColor: Colors.grey100 },
  placeholderImg: { width: '100%', height: 140, backgroundColor: Colors.grey100, alignItems: 'center', justifyContent: 'center' },
  placeholderIcon: { fontSize: 40 },
  badgeWrap:   { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  badgeText:   { fontSize: 9, fontFamily: 'Inter-Bold', color: Colors.dark },
  conditionBadge: { position: 'absolute', bottom: 8, right: 8, backgroundColor: Colors.accentPale, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  conditionText: { fontSize: 9, fontFamily: 'Inter-Bold', color: Colors.accent },
  cardBody:    { padding: 12 },
  price:       { fontSize: 16, fontFamily: 'Inter-Black', color: Colors.accent, marginBottom: 4 },
  title:       { fontSize: 13, fontFamily: 'Inter-SemiBold', color: Colors.dark, marginBottom: 8, minHeight: 34 },
  sellerRow:   { flexDirection: 'row', alignItems: 'center' },
  meta:        { fontSize: 10, fontFamily: 'Inter-Medium', color: Colors.grey400 },
  empty:       { alignItems: 'center', marginTop: 60 },
  emptyIcon:   { fontSize: 48, marginBottom: 16 },
  emptyText:   { fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.grey500, marginBottom: 12 },
  clearSearch: { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.accent },
});
