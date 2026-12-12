import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from './supabase';

const BUCKET = 'avatars';
const SIZE = 512;

function pathFor(userId: string) {
  return `${userId}/avatar.jpg`;
}

/** 사진 보관함에서 정사각형으로 골라 → 512px JPEG 로 줄인 파일 주소 (취소하면 null) */
export async function pickAvatar() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { uri: null, denied: true };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return { uri: null, denied: false };
  const rendered = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: SIZE, height: SIZE }).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, denied: false };
}

/** 저장 공간에 올리고 공개 주소를 돌려줌. 같은 파일을 덮어쓰므로 주소 끝에 시각을 붙여 새로 불러오게 함 */
export async function uploadAvatar(userId: string, localUri: string) {
  const body = await (await fetch(localUri)).arrayBuffer();
  const path = pathFor(userId);
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) return { url: null, error };
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: `${data.publicUrl}?v=${Date.now()}`, error: null };
}

/** 사진 지우기 (계정 삭제 때도 사용) */
export async function removeAvatar(userId: string) {
  return supabase.storage.from(BUCKET).remove([pathFor(userId)]);
}
