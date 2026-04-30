import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  Image, ActivityIndicator, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  db, collection, addDoc, serverTimestamp,
} from '../../services/firebase';
import { uploadImage } from '../../services/cloudinary';
import { useAuth } from '../../context/AuthContext';
import { Colors } from '../../theme/colors';

const CATEGORIES = ['Accommodation', 'Stationery', 'Food', 'Clothes', 'Electronics', 'General', 'Services'];
const CONDITIONS = ['New', 'Like New', 'Good', 'Used'];
const CURRENCIES = ['USD', 'ZWG'];

export default function SellScreen({ navigation }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ title: '', description: '', price: '', currency: 'USD', category: 'General', condition: 'Good' });
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading]     = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const pickImage = async () => {
    if (images.length >= 3) { Alert.alert('Max 3 images allowed.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9 });
    if (!result.canceled) setImages((imgs) => [...imgs, result.assets[0].uri]);
  };

  const removeImage = (idx) => setImages((imgs) => imgs.filter((_, i) => i !== idx));

  const handlePost = async () => {
    if (!form.title.trim()) { Alert.alert('Please enter a title.'); return; }
    setLoading(true);
    try {
      // Upload images to Cloudinary
      setUploading(true);
      const uploadedUrls = [];
      for (const uri of images) {
        const res = await uploadImage(uri, 'CampusLink_media/market');
        if (res.success) uploadedUrls.push(res.url);
      }
      setUploading(false);

      await addDoc(collection(db, 'marketItems'), {
        sellerId:    user.uid,
        sellerName:  user.name,
        sellerUsername: user.username,
        title:       form.title.trim(),
        description: form.description.trim(),
        price:       parseFloat(form.price) || 0,
        currency:    form.currency,
        category:    form.category,
        condition:   form.condition,
        images:      uploadedUrls,
        flagged:     false,
        createdAtTs: Date.now(),
        createdAt:   serverTimestamp(),
      });

      Alert.alert('✓ Listed!', 'Your item is now live on Campus Market.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      console.error('[Sell]', err);
      Alert.alert('Error', 'Failed to post listing. Please try again.');
    } finally { setLoading(false); setUploading(false); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color={Colors.dark} /></TouchableOpacity>
        <Text style={styles.headerTitle}>Sell Item</Text>
        <TouchableOpacity onPress={handlePost} disabled={loading}>
          <Text style={[styles.postBtn, loading && { opacity: 0.5 }]}>Post</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Images */}
          <Text style={styles.label}>PHOTOS (max 3)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
            {images.map((uri, i) => (
              <View key={i} style={styles.imgThumb}>
                <Image source={{ uri }} style={styles.thumbImg} />
                <TouchableOpacity style={styles.removeImg} onPress={() => removeImage(i)}>
                  <Ionicons name="close-circle" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < 3 && (
              <TouchableOpacity style={styles.addImg} onPress={pickImage}>
                <Ionicons name="camera-outline" size={28} color={Colors.grey400} />
                <Text style={styles.addImgTxt}>Add Photo</Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          {uploading && <ActivityIndicator color={Colors.accent} style={{ marginBottom: 12 }} />}

          {/* Title */}
          <Text style={styles.label}>TITLE *</Text>
          <TextInput style={styles.input} placeholder="e.g. Engineering Textbook" placeholderTextColor={Colors.grey400} value={form.title} onChangeText={set('title')} />

          {/* Description */}
          <Text style={styles.label}>DESCRIPTION</Text>
          <TextInput style={[styles.input, styles.multiline]} placeholder="Describe your item…" placeholderTextColor={Colors.grey400} value={form.description} onChangeText={set('description')} multiline numberOfLines={4} textAlignVertical="top" />

          {/* Price + Currency */}
          <Text style={styles.label}>PRICE</Text>
          <View style={styles.priceRow}>
            <TextInput style={[styles.input, { flex: 1, marginRight: 8 }]} placeholder="0.00" placeholderTextColor={Colors.grey400} value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" />
            <View style={styles.pillGroup}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} style={[styles.pill, form.currency === c && styles.pillActive]} onPress={() => set('currency')(c)}>
                  <Text style={[styles.pillTxt, form.currency === c && styles.pillTxtActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Category */}
          <Text style={styles.label}>CATEGORY</Text>
          <View style={styles.pillWrap}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity key={c} style={[styles.pill, form.category === c && styles.pillActive]} onPress={() => set('category')(c)}>
                <Text style={[styles.pillTxt, form.category === c && styles.pillTxtActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Condition */}
          <Text style={styles.label}>CONDITION</Text>
          <View style={styles.pillWrap}>
            {CONDITIONS.map((c) => (
              <TouchableOpacity key={c} style={[styles.pill, form.condition === c && styles.pillActive]} onPress={() => set('condition')(c)}>
                <Text style={[styles.pillTxt, form.condition === c && styles.pillTxtActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {loading && <ActivityIndicator color={Colors.accent} size="large" style={{ marginTop: 16 }} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.grey100 },
  headerTitle: { fontSize: 17, fontFamily: 'Inter-Black', color: Colors.dark },
  postBtn:     { fontSize: 16, fontFamily: 'Inter-Bold', color: Colors.accent },
  scroll:      { padding: 16, paddingBottom: 40 },
  label:       { fontSize: 11, fontFamily: 'Inter-ExtraBold', color: Colors.grey500, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, marginTop: 4 },
  input:       { backgroundColor: Colors.grey50, borderWidth: 1.5, borderColor: Colors.grey200, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: 'Inter-Medium', color: Colors.dark, marginBottom: 20 },
  multiline:   { minHeight: 100, textAlignVertical: 'top' },
  priceRow:    { flexDirection: 'row', alignItems: 'flex-start' },
  pillWrap:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  pillGroup:   { flexDirection: 'row', gap: 8 },
  pill:        { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.grey200 },
  pillActive:  { backgroundColor: Colors.accent, borderColor: Colors.accent },
  pillTxt:     { fontSize: 13, fontFamily: 'Inter-Bold', color: Colors.grey500 },
  pillTxtActive: { color: '#fff' },
  imgThumb:    { width: 100, height: 100, borderRadius: 12, marginRight: 10, position: 'relative' },
  thumbImg:    { width: 100, height: 100, borderRadius: 12 },
  removeImg:   { position: 'absolute', top: -6, right: -6 },
  addImg:      { width: 100, height: 100, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.grey200, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  addImgTxt:   { fontSize: 11, fontFamily: 'Inter-SemiBold', color: Colors.grey400, marginTop: 4 },
});
