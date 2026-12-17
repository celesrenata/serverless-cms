/// <reference types="vite/client" />
import axios, { AxiosInstance, AxiosError } from 'axios';
import { AuthService } from './auth';
import {
  Content,
  ContentCreate,
  ContentUpdate,
  ContentFilters,
  ContentListResponse,
  Media,
  MediaUpdate,
  MediaListResponse,
  User,
  UserUpdate,
  Plugin,
  PluginSettings,
  SiteSettings,
  SettingsUpdate,
} from '../types';
import type { BackupJob, BackupSchedule } from '../types/backup';

const MEDIA_CDN_URL = import.meta.env.VITE_MEDIA_CDN_URL || '';

/**
 * Recursively rewrite S3 media URLs to CloudFront CDN URLs.
 * Handles the case where the backend returns raw S3 URLs instead of CDN URLs.
 *
 * Backup download URLs are EXCLUDED: they point at the private backup bucket
 * and must stay as presigned S3 URLs (the media CDN does not serve /backups/*).
 */
function rewriteMediaUrls(data: unknown): unknown {
  if (!MEDIA_CDN_URL) return data;

  if (typeof data === 'string') {
    const s3Pattern = /https:\/\/[a-z0-9-]+\.s3(\.[a-z0-9-]+)?\.amazonaws\.com\//;
    if (s3Pattern.test(data)) {
      // Backup downloads use presigned URLs against the private backup bucket;
      // rewriting them to the media CDN would break the download.
      if (data.includes('/backups/')) return data;
      const key = data.replace(/https:\/\/[a-z0-9-]+\.s3(\.[a-z0-9-]+)?\.amazonaws\.com\//, '');
      return `${MEDIA_CDN_URL}/${key}`;
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(rewriteMediaUrls);
  }

  if (data !== null && typeof data === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      result[key] = rewriteMediaUrls(value);
    }
    return result;
  }

  return data;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public data?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_ENDPOINT || '/api/v1',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      (config) => {
        const token = AuthService.getIdToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor to rewrite S3 media URLs to CloudFront CDN
    this.client.interceptors.response.use(
      (response) => {
        if (response.data) {
          response.data = rewriteMediaUrls(response.data);
        }
        return response;
      }
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response) {
          const { status, data } = error.response;
          
          // Handle token expiration
          if (status === 401) {
            // Check if this is a retry attempt to prevent infinite loops
            const config = error.config as typeof error.config & { _retry?: boolean };
            
            if (!config._retry) {
              config._retry = true;
              
              try {
                console.log('API 401: Attempting token refresh...');
                const refreshed = await AuthService.refreshToken();
                if (refreshed) {
                  console.log('API 401: Token refreshed successfully, retrying request');
                  // Retry the original request with new token
                  return this.client.request(config);
                } else {
                  console.log('API 401: Token refresh returned null, logging out');
                  // Refresh returned null, session is invalid
                  AuthService.logout();
                  if (!window.location.pathname.includes('/login')) {
                    window.location.href = '/login';
                  }
                  throw new ApiError('Session expired', 401);
                }
              } catch (refreshError) {
                // Refresh failed, logout and redirect
                console.error('API 401: Token refresh failed with error:', refreshError);
                AuthService.logout();
                if (!window.location.pathname.includes('/login')) {
                  window.location.href = '/login';
                }
                throw new ApiError('Session expired', 401);
              }
            }
            
            // If this was already a retry, just throw the error without logging out
            // The user might still be authenticated, just this particular request failed
            throw new ApiError('Authentication required', 401);
          }
          
          throw new ApiError(
            (data as { error?: string })?.error || 'An error occurred',
            status,
            data as Record<string, unknown>
          );
        }
        
        throw new ApiError('Network error', 0);
      }
    );
  }

  // Content API methods
  async createContent(data: ContentCreate): Promise<Content> {
    const response = await this.client.post<Content>('/content', data);
    return response.data;
  }

  async getContent(id: string): Promise<Content> {
    const response = await this.client.get<Content>(`/content/${id}`);
    return response.data;
  }

  async getContentBySlug(slug: string): Promise<Content> {
    const response = await this.client.get<Content>(`/content/slug/${slug}`);
    return response.data;
  }

  async updateContent(id: string, data: ContentUpdate): Promise<Content> {
    const response = await this.client.put<Content>(`/content/${id}`, data);
    return response.data;
  }

  async deleteContent(id: string): Promise<void> {
    await this.client.delete(`/content/${id}`);
  }

  async listContent(filters?: ContentFilters): Promise<ContentListResponse> {
    const response = await this.client.get<ContentListResponse>('/content', {
      params: filters,
    });
    return response.data;
  }

  // Media API methods
  async uploadMedia(file: File, metadata?: Record<string, string>): Promise<Media> {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }

    const response = await this.client.post<Media>('/media/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async getMedia(id: string): Promise<Media> {
    const response = await this.client.get<Media>(`/media/${id}`);
    return response.data;
  }

  async updateMedia(id: string, data: MediaUpdate): Promise<Media> {
    const response = await this.client.put<Media>(`/media/${id}`, data);
    return response.data;
  }

  async deleteMedia(id: string): Promise<void> {
    await this.client.delete(`/media/${id}`);
  }

  async listMedia(params?: { limit?: number; last_key?: string; search?: string; type?: string }): Promise<MediaListResponse> {
    const response = await this.client.get<MediaListResponse>('/media', { params });
    return response.data;
  }

  // User API methods
  async getCurrentUser(): Promise<User> {
    const response = await this.client.get<User>('/users/me');
    return response.data;
  }

  async updateCurrentUser(data: UserUpdate): Promise<User> {
    const response = await this.client.put<User>('/users/me', data);
    return response.data;
  }

  async listUsers(): Promise<User[]> {
    const response = await this.client.get<{ items: User[]; last_key: string | null }>('/users');
    return response.data.items;
  }

  async createUser(data: {
    email: string;
    name: string;
    role: string;
    password: string;
  }): Promise<User> {
    const response = await this.client.post<User>('/users', data);
    return response.data;
  }

  async updateUser(id: string, data: {
    name: string;
    role: string;
  }): Promise<User> {
    const response = await this.client.put<User>(`/users/${id}`, data);
    return response.data;
  }

  async deleteUser(id: string): Promise<void> {
    await this.client.delete(`/users/${id}`);
  }

  async resetUserPassword(id: string): Promise<void> {
    await this.client.post(`/users/${id}/reset-password`);
  }

  // Settings API methods
  async getSettings(): Promise<SiteSettings> {
    const response = await this.client.get<SiteSettings>('/settings');
    return response.data;
  }

  async updateSettings(data: SettingsUpdate): Promise<SiteSettings> {
    const response = await this.client.put<SiteSettings>('/settings', data);
    return response.data;
  }

  // Plugin API methods
  async installPlugin(file: File): Promise<Plugin> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.client.post<Plugin>('/plugins/install', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async activatePlugin(id: string): Promise<Plugin> {
    const response = await this.client.post<Plugin>(`/plugins/${id}/activate`);
    return response.data;
  }

  async deactivatePlugin(id: string): Promise<Plugin> {
    const response = await this.client.post<Plugin>(`/plugins/${id}/deactivate`);
    return response.data;
  }

  async deletePlugin(id: string): Promise<void> {
    await this.client.delete(`/plugins/${id}`);
  }

  async listPlugins(): Promise<Plugin[]> {
    const response = await this.client.get<{plugins: Plugin[], count: number}>('/plugins');
    return response.data.plugins;
  }

  async getPluginSettings(id: string): Promise<PluginSettings> {
    const response = await this.client.get<PluginSettings>(`/plugins/${id}/settings`);
    return response.data;
  }

  async updatePluginSettings(id: string, settings: PluginSettings): Promise<PluginSettings> {
    const response = await this.client.put<PluginSettings>(
      `/plugins/${id}/settings`,
      settings
    );
    return response.data;
  }

  // Comment moderation API methods
  async getCommentsForModeration(status?: string): Promise<{ comments: Array<{
    id: string;
    content_id: string;
    author_name: string;
    comment_text: string;
    status: string;
    created_at: number;
    parent_id?: string;
  }> }> {
    const response = await this.client.get('/comments', {
      params: status ? { status } : undefined,
    });
    return response.data;
  }

  async updateCommentStatus(id: string, status: string): Promise<void> {
    await this.client.put(`/comments/${id}`, { status });
  }

  async deleteComment(id: string): Promise<void> {
    await this.client.delete(`/comments/${id}`);
  }

  // Backup API methods
  async createBackup(components: string[]): Promise<BackupJob> {
    const response = await this.client.post<BackupJob>('/backup', { components });
    return response.data;
  }

  async restoreBackup(archiveId: string, components: string[]): Promise<BackupJob> {
    const response = await this.client.post<BackupJob>(`/backup/${archiveId}/restore`, { components });
    return response.data;
  }

  async listBackupJobs(): Promise<{ jobs: BackupJob[] }> {
    const response = await this.client.get<{ jobs: BackupJob[] }>('/backup/jobs');
    return response.data;
  }

  async getBackupJob(id: string): Promise<BackupJob> {
    const response = await this.client.get<BackupJob>(`/backup/jobs/${id}`);
    return response.data;
  }

  async deleteBackup(id: string): Promise<void> {
    await this.client.delete(`/backup/${id}`);
  }

  async getDownloadUrl(archiveId: string, file: string): Promise<{ url: string }> {
    const response = await this.client.get<{ url: string }>(`/backup/${archiveId}/download/${file}`);
    return response.data;
  }

  async uploadBackupFile(archiveId: string, fileName: string, data: Blob): Promise<{ success: boolean }> {
    // First get a presigned PUT URL from the backend
    const response = await this.client.post<{ url: string }>(`/backup/${archiveId}/upload`, { fileName });
    const { url } = response.data;

    // Upload directly to S3 via presigned URL
    await fetch(url, {
      method: 'PUT',
      body: data,
      headers: { 'Content-Type': 'application/octet-stream' },
    });

    return { success: true };
  }

  async getBackupSchedule(): Promise<{ schedule: BackupSchedule }> {
    const response = await this.client.get<{ schedule: BackupSchedule }>('/backup/schedule');
    return response.data;
  }

  async updateBackupSchedule(schedule: BackupSchedule): Promise<{ schedule: BackupSchedule }> {
    const response = await this.client.put<{ schedule: BackupSchedule }>('/backup/schedule', schedule);
    return response.data;
  }
}

// Export singleton instance
export const api = new ApiClient();
