/// <reference types="vite/client" />
import axios, { AxiosInstance } from 'axios';
import { Content, ContentFilters, PaginatedResponse, SiteSettings } from '../types';

const MEDIA_CDN_URL = import.meta.env.VITE_MEDIA_CDN_URL || '';

// Matches legacy migrated-WordPress image URLs (www subdomain is down and
// http:// URLs trigger mixed-content blocks on the https site).
const LEGACY_WP_PATTERN =
  /^https?:\/\/(www\.)?celestium\.life\/wp-content\//i;

/**
 * Recursively rewrite S3 media URLs to CloudFront CDN URLs, and repair
 * legacy WordPress URLs from the old site.
 * Handles the case where the backend doesn't convert URLs
 * (e.g., MEDIA_CDN_URL env var not set in Lambda).
 */
function rewriteMediaUrls(data: unknown): unknown {
  if (typeof data === 'string') {
    // Legacy wp-content URLs: the www subdomain no longer serves them and
    // http:// links are blocked as mixed content. The same paths are
    // served from the apex domain over https.
    if (LEGACY_WP_PATTERN.test(data)) {
      const key = data.replace(/^https?:\/\/(www\.)?celestium\.life/i, '');
      return `https://celestium.life${key}`;
    }

    // Match S3 URL patterns: bucket.s3.region.amazonaws.com/key or bucket.s3.amazonaws.com/key
    if (MEDIA_CDN_URL) {
      const s3Pattern = /https:\/\/[a-z0-9-]+\.s3(\.[a-z0-9-]+)?\.amazonaws\.com\//;
      if (s3Pattern.test(data)) {
        // Extract the key (everything after the bucket domain)
        const key = data.replace(/https:\/\/[a-z0-9-]+\.s3(\.[a-z0-9-]+)?\.amazonaws\.com\//, '');
        return `${MEDIA_CDN_URL}/${key}`;
      }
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

// Matches legacy WordPress image URLs embedded in HTML strings
const LEGACY_WP_SRC_PATTERN =
  /(https?:)?\/\/(www\.)?celestium\.life\/wp-content\//gi;

/**
 * Rewrite legacy WordPress image URLs embedded inside HTML strings
 * (e.g. post `content`). The www subdomain no longer serves these and
 * http:// URLs are blocked as mixed content; the apex domain over https
 * serves the same paths.
 */
function rewriteHtmlImageUrls(data: unknown): unknown {
  if (typeof data === 'string') {
    if (LEGACY_WP_SRC_PATTERN.test(data)) {
      LEGACY_WP_SRC_PATTERN.lastIndex = 0;
      return data.replace(
        /(https?:)?\/\/(www\.)?celestium\.life/i,
        'https://celestium.life',
      );
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(rewriteHtmlImageUrls);
  }

  if (data !== null && typeof data === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      result[key] = rewriteHtmlImageUrls(value);
    }
    return result;
  }

  return data;
}

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_URL || '/api/v1',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response: any) => response,
      (error: any) => {
        console.error('API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );

    // Response interceptor to rewrite S3 media URLs to CloudFront CDN
    // and repair legacy WordPress image URLs (www subdomain is dead and
    // http:// URLs are blocked as mixed content).
    this.client.interceptors.response.use(
      (response: any) => {
        if (response.data) {
          response.data = rewriteMediaUrls(response.data);
        }
        return response;
      }
    );

    // Also fix URLs embedded in HTML strings inside response objects,
    // which the structural walker above cannot reach (they are just text).
    this.client.interceptors.response.use(
      (response: any) => {
        if (response.data && typeof response.data === 'object') {
          response.data = rewriteHtmlImageUrls(response.data);
        }
        return response;
      }
    );
  }

  // Content endpoints
  async getContent(id: string): Promise<Content> {
    const response = await this.client.get(`/content/${id}`);
    return response.data;
  }

  async getContentBySlug(slug: string): Promise<Content> {
    const response = await this.client.get(`/content/slug/${slug}`);
    return response.data;
  }

  async listContent(filters: ContentFilters = {}): Promise<PaginatedResponse<Content>> {
    const params = new URLSearchParams();
    
    if (filters.type) params.append('type', filters.type);
    if (filters.status) params.append('status', filters.status);
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.last_key) params.append('last_key', filters.last_key);

    const response = await this.client.get('/content', { params });
    return response.data;
  }

  // Settings endpoints
  async getSettings(): Promise<SiteSettings> {
    const response = await this.client.get('/settings');
    return response.data;
  }

  async getPublicSettings(): Promise<SiteSettings> {
    const response = await this.client.get('/settings/public');
    return response.data;
  }

  // Comments endpoints
  async getComments(contentId: string) {
    const response = await this.client.get(`/content/${contentId}/comments`);
    return response.data.comments || [];
  }

  async createComment(contentId: string, data: {
    author_name: string;
    author_email: string;
    comment_text: string;
    parent_id?: string;
  }) {
    try {
      const response = await this.client.post(`/content/${contentId}/comments`, data);
      return response.data;
    } catch (error: any) {
      // Extract error message from API response
      const message = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to submit comment';
      throw new Error(message);
    }
  }

  // Registration endpoints
  async register(data: {
    email: string;
    password: string;
    name: string;
  }) {
    const response = await this.client.post('/auth/register', data);
    return response.data;
  }

  async verifyEmail(email: string, code: string) {
    const response = await this.client.post('/auth/verify-email', { email, code });
    return response.data;
  }

  async resendVerification(email: string) {
    const response = await this.client.post('/auth/resend-verification', { email });
    return response.data;
  }
}

export const api = new ApiClient();
