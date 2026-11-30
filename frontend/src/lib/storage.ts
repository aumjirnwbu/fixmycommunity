import { createClient } from '@supabase/supabase-js'
import { apiRequest } from './api'

const issueImageBucket = 'issue-images'
let supabaseClient: ReturnType<typeof createClient> | undefined

function getSupabaseClient() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !publishableKey) throw new Error('ยังไม่ได้ตั้งค่า Supabase Storage สำหรับอัปโหลดรูป')
  if (!supabaseClient) {
    supabaseClient = createClient(url, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    })
  }
  return supabaseClient
}

export async function uploadIssueImage(file: File): Promise<{ path: string; publicUrl: string }> {
  const signedUpload = await apiRequest<{ path: string; token: string; publicUrl: string }>(
    '/issues/upload-url',
    {
      method: 'POST',
      body: JSON.stringify({ mimeType: file.type, size: file.size }),
    },
  )

  const { error } = await getSupabaseClient()
    .storage
    .from(issueImageBucket)
    .uploadToSignedUrl(signedUpload.path, signedUpload.token, file, {
      contentType: file.type,
      cacheControl: '3600',
    })
  if (error) throw new Error(error.message)

  return { path: signedUpload.path, publicUrl: signedUpload.publicUrl }
}

export async function removeIssueImages(paths: string[]): Promise<void> {
  await apiRequest('/issues/uploads', {
    method: 'DELETE',
    body: JSON.stringify({ paths }),
  })
}
