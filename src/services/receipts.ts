import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { storage } from './firebase';

/** Camera or photo library → local uri, or null if the user cancelled. */
export async function pickReceiptImage(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera permission denied');
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    return result.canceled ? null : result.assets[0].uri;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
  });
  return result.canceled ? null : result.assets[0].uri;
}

/**
 * Resize to ≤1600px wide + JPEG-compress (trip Wi-Fi is flaky; keep uploads
 * in the ~200-400KB range), then upload. Returns the storage path saved on
 * the expense doc.
 */
export async function uploadReceipt(tripId: string, expenseId: string, localUri: string): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1600 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
  );
  const response = await fetch(manipulated.uri);
  const blob = await response.blob();
  const path = `receipts/${tripId}/${expenseId}.jpg`;
  await uploadBytes(ref(storage, path), blob, { contentType: 'image/jpeg' });
  return path;
}

export function getReceiptUrl(path: string): Promise<string> {
  return getDownloadURL(ref(storage, path));
}

export async function deleteReceipt(path: string) {
  await deleteObject(ref(storage, path));
}
