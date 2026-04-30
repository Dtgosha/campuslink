import * as ImageManipulator from 'expo-image-manipulator';

const CLOUD_NAME = 'dnqsqbu1d';
const UPLOAD_PRESET = 'campusLink';
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

/**
 * Compress an image to max width 1200px, 80% quality (JPEG).
 */
export async function compressImage(uri, maxWidth = 1200) {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: maxWidth } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch {
    return uri; // fallback to original
  }
}

/**
 * Upload a local image URI to Cloudinary.
 * Returns { success, url, publicId } or { success: false, error }.
 */
export async function uploadImage(localUri, folder = 'CampusLink_media') {
  try {
    const compressed = await compressImage(localUri);

    const formData = new FormData();
    formData.append('file', {
      uri: compressed,
      type: 'image/jpeg',
      name: `campuslink_${Date.now()}.jpg`,
    });
    formData.append('upload_preset', UPLOAD_PRESET);
    formData.append('folder', folder);

    const response = await fetch(UPLOAD_URL, { method: 'POST', body: formData });
    const data = await response.json();

    if (data.secure_url) {
      return { success: true, url: data.secure_url, publicId: data.public_id };
    }
    return { success: false, error: data.error?.message || 'Upload failed.' };
  } catch (err) {
    console.error('[Cloudinary] Upload error:', err);
    return { success: false, error: 'Upload failed. Check your connection.' };
  }
}
