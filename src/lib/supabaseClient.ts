import { createClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';

// ============================================================================
// Supabase Connection Configuration (Replace these variables anytime)
// ============================================================================
const SUPABASE_URL_INPUT =
  import.meta.env.VITE_SUPABASE_URL || 'https://ozjpdyrzppfqkgvivgzi.supabase.co/rest/v1/';

// Normalize in case a REST base path (/rest/v1/) was pasted instead of project origin
export const SUPABASE_URL = SUPABASE_URL_INPUT.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');

export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_lVOZsFPLuZorwwamzuNvlw_JjGU-mPn';

// Default storage bucket name created in Supabase Dashboard
export const SUPABASE_STORAGE_BUCKET =
  import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'app-files';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

export type SupabaseStorageFolder =
  | 'avatars'
  | 'covers'
  | 'attachments'
  | 'studio'
  | 'seller-thumbnails'
  | 'seller-assets';

export interface UploadedStorageResult {
  bucket: string;
  path: string;
  folder: SupabaseStorageFolder;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  signedUrl: string | null;
  publicUrl: string;
}

export interface SupabaseUserFileRecord {
  id: string;
  user_id: string;
  bucket_name: string;
  folder: string;
  file_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  public_url: string | null;
  created_at: string;
}

export interface SupabaseDashboardCounts {
  ordersCount: number | null;
  downloadsCount: number | null;
  studioProjectsCount: number | null;
  wishlistCount: number | null;
  uploadedFilesCount: number | null;
  notesCount: number | null;
}

/**
 * Trigger Google OAuth login using Supabase Auth and return user to redirectPath.
 */
export async function signInWithGoogle(redirectPath = '/account') {
  const safePath = redirectPath.startsWith('/') ? redirectPath : '/account';
  const redirectTo = `${window.location.origin}${safePath}`;
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
}

function sanitizeStorageFilename(originalName: string): string {
  const parts = originalName.split('.');
  const ext = parts.length > 1 ? parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  const base = parts
    .join('.')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'file';
  return ext ? `${base}.${ext}` : base;
}

/**
 * Upload a file strictly into the authenticated user's own folder (`${user.id}/${folder}/...`)
 * inside the configured Supabase Storage bucket (`app-files`).
 */
export async function uploadUserFileToStorage(
  folder: SupabaseStorageFolder,
  file: File,
  options?: { upsert?: boolean }
): Promise<UploadedStorageResult> {
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  const currentUser = userData?.user;
  if (userErr || !currentUser) {
    throw new Error('Please sign in with your account to upload files to cloud storage.');
  }

  const safeName = sanitizeStorageFilename(file.name);
  const objectPath = `${currentUser.id}/${folder}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      contentType: file.type || 'application/octet-stream',
      upsert: options?.upsert ?? false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload file to Supabase storage.');
  }

  const { data: signedData } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .createSignedUrl(objectPath, 60 * 60 * 24 * 7);

  const { data: publicData } = supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .getPublicUrl(objectPath);

  const resolvedUrl = signedData?.signedUrl || publicData?.publicUrl || '';

  // Record metadata in user_files table if schema.sql has been applied (non-blocking)
  try {
    await supabase.from('user_files').insert({
      user_id: currentUser.id,
      bucket_name: SUPABASE_STORAGE_BUCKET,
      folder,
      file_path: objectPath,
      file_name: file.name,
      mime_type: file.type || 'application/octet-stream',
      file_size_bytes: file.size,
      public_url: resolvedUrl,
    });
  } catch {
    // Non-fatal if SQL tables have not been created yet
  }

  return {
    bucket: SUPABASE_STORAGE_BUCKET,
    path: objectPath,
    folder,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    signedUrl: signedData?.signedUrl ?? null,
    publicUrl: publicData?.publicUrl ?? '',
  };
}

/**
 * List files stored exclusively inside the current authenticated user's folder (`${user.id}/...`).
 */
const ALL_STORAGE_FOLDERS: SupabaseStorageFolder[] = [
  'avatars',
  'covers',
  'attachments',
  'studio',
  'seller-thumbnails',
  'seller-assets',
];

export async function listUserStorageFiles(folder?: SupabaseStorageFolder): Promise<SupabaseUserFileRecord[]> {
  const { data: userData } = await supabase.auth.getUser();
  const currentUser = userData?.user;
  if (!currentUser) return [];

  // Prefer structured metadata table first if available
  let query = supabase
    .from('user_files')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (folder) {
    query = query.eq('folder', folder);
  }

  const { data: rows, error } = await query;
  if (!error && rows) {
    const withFreshUrls = await Promise.all(
      (rows as SupabaseUserFileRecord[]).map(async (row) => {
        const { data: signed } = await supabase.storage
          .from(row.bucket_name || SUPABASE_STORAGE_BUCKET)
          .createSignedUrl(row.file_path, 3600);
        return {
          ...row,
          public_url: signed?.signedUrl || row.public_url,
        };
      })
    );
    return withFreshUrls;
  }

  // Fallback: list directly across user's private Supabase Storage subfolders
  const targetFolders: SupabaseStorageFolder[] = folder ? [folder] : ALL_STORAGE_FOLDERS;
  const folderLists = await Promise.all(
    targetFolders.map(async (f) => {
      const prefix = `${currentUser.id}/${f}`;
      const { data: objects } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).list(prefix, {
        limit: 50,
        sortBy: { column: 'created_at', order: 'desc' },
      });
      if (!objects) return [];
      const fileItems = objects.filter((obj) => obj.id !== null && !obj.name.startsWith('.empty'));
      return Promise.all(
        fileItems.map(async (obj) => {
          const fullPath = `${prefix}/${obj.name}`;
          const { data: signed } = await supabase.storage
            .from(SUPABASE_STORAGE_BUCKET)
            .createSignedUrl(fullPath, 3600);
          return {
            id: obj.id || fullPath,
            user_id: currentUser.id,
            bucket_name: SUPABASE_STORAGE_BUCKET,
            folder: f,
            file_path: fullPath,
            file_name: obj.name,
            mime_type: (obj.metadata as { mimetype?: string } | undefined)?.mimetype || 'application/octet-stream',
            file_size_bytes: Number((obj.metadata as { size?: number } | undefined)?.size || 0),
            public_url: signed?.signedUrl || null,
            created_at: obj.created_at || new Date().toISOString(),
          };
        })
      );
    })
  );

  return folderLists
    .flat()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/**
 * Delete a file inside the current user's own storage folder.
 */
export async function deleteUserStorageFile(filePath: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const currentUser = userData?.user;
  if (!currentUser) throw new Error('Authentication required.');
  if (!filePath.startsWith(`${currentUser.id}/`)) {
    throw new Error('Access denied: you may only delete files in your own folder.');
  }

  const { error } = await supabase.storage.from(SUPABASE_STORAGE_BUCKET).remove([filePath]);
  if (error) throw new Error(error.message);

  try {
    await supabase
      .from('user_files')
      .delete()
      .eq('user_id', currentUser.id)
      .eq('file_path', filePath);
  } catch {
    // ignore if table not created yet
  }
}

/**
 * Fetch real database counts from Supabase filtered strictly by authenticated user's ID.
 */
export async function getDashboardCountsFromSupabase(
  explicitUserId?: string
): Promise<SupabaseDashboardCounts> {
  let userId = explicitUserId;
  if (!userId) {
    const { data } = await supabase.auth.getUser();
    userId = data?.user?.id;
  }
  if (!userId) {
    return {
      ordersCount: 0,
      downloadsCount: 0,
      studioProjectsCount: 0,
      wishlistCount: 0,
      uploadedFilesCount: 0,
      notesCount: 0,
    };
  }

  const countTable = async (table: string): Promise<number | null> => {
    try {
      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      if (error) return null;
      return count ?? 0;
    } catch {
      return null;
    }
  };

  const [ordersCount, downloadsCount, studioProjectsCount, wishlistCount, userFilesCount, notesCount] =
    await Promise.all([
      countTable('orders'),
      countTable('order_items'),
      countTable('studio_projects'),
      countTable('wishlist_items'),
      countTable('user_files'),
      countTable('user_notes'),
    ]);

  let uploadedFilesCount = userFilesCount;
  if (uploadedFilesCount === null) {
    try {
      const files = await listUserStorageFiles();
      uploadedFilesCount = files.length;
    } catch {
      uploadedFilesCount = null;
    }
  }

  return {
    ordersCount,
    downloadsCount,
    studioProjectsCount,
    wishlistCount,
    uploadedFilesCount,
    notesCount,
  };
}

/**
 * Sync profile fields cleanly to Supabase `profiles` table (non-blocking if table not yet migrated).
 */
export async function upsertProfileToSupabase(
  authUser: SupabaseAuthUser,
  updates?: { full_name?: string; avatar_url?: string; cover_url?: string; marketing_consent?: boolean }
): Promise<void> {
  try {
    const metaName =
      updates?.full_name ||
      (authUser.user_metadata?.full_name as string | undefined) ||
      (authUser.user_metadata?.name as string | undefined) ||
      authUser.email?.split('@')[0] ||
      'Member';

    await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        email: authUser.email || '',
        full_name: metaName,
        ...(updates?.avatar_url !== undefined ? { avatar_url: updates.avatar_url } : {}),
        ...(updates?.cover_url !== undefined ? { cover_url: updates.cover_url } : {}),
        ...(updates?.marketing_consent !== undefined ? { marketing_consent: updates.marketing_consent } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-fatal if profiles table hasn't been created yet
  }
}

/**
 * Mirror user notes/workspace items in Supabase `user_notes` table.
 */
export async function syncStudioProjectToSupabase(payload: {
  localProjectId?: number;
  productId?: number | null;
  title: string;
  canvasJson?: string;
  previewUrl?: string;
  previewStoragePath?: string;
  width: number;
  height: number;
  backgroundColor?: string;
}) {
  try {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;
    if (!user) return;
    await supabase.from('studio_projects').upsert(
      {
        user_id: user.id,
        local_project_id: payload.localProjectId ?? null,
        product_id: payload.productId ?? null,
        title: payload.title,
        canvas_json: payload.canvasJson ?? '{}',
        preview_url: payload.previewUrl ?? '',
        preview_storage_path: payload.previewStoragePath ?? '',
        width: payload.width,
        height: payload.height,
        background_color: payload.backgroundColor ?? '#FFFFFF',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,local_project_id' }
    );
  } catch {
    // Non-fatal if schema not yet applied
  }
}
