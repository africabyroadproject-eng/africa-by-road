import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadApiResponse, v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'crypto';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/x-m4a',
]);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

export type StoryMediaKind = 'image' | 'voiceNote' | 'video';

@Injectable()
export class SupabaseStorageService {
  private readonly logger = new Logger(SupabaseStorageService.name);
  private readonly supabaseUrl: string;
  private readonly supabaseServiceKey: string;
  private readonly bucket: string;
  private readonly cloudinaryConfigured: boolean;

  constructor(private readonly configService: ConfigService) {
    this.supabaseUrl = (configService.get<string>('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
    this.supabaseServiceKey = (configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    this.bucket = (configService.get<string>('SUPABASE_STORAGE_BUCKET') || 'abra-stories').trim();

    const cloudName = configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = configService.get<string>('CLOUDINARY_API_SECRET');
    this.cloudinaryConfigured = Boolean(cloudName && apiKey && apiSecret);
    if (this.cloudinaryConfigured) {
      cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    }
  }

  public isSupabaseConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseServiceKey && this.bucket);
  }

  private validateMime(file: Express.Multer.File, kind: StoryMediaKind) {
    const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    if (kind === 'image' && !ALLOWED_IMAGE_TYPES.has(mime)) {
      throw new BadRequestException('Image must be JPEG, PNG, or WebP');
    }
    if (kind === 'voiceNote' && !ALLOWED_AUDIO_TYPES.has(mime)) {
      throw new BadRequestException('Voice note must be WebM, MP3, M4A, OGG, or WAV');
    }
    if (kind === 'video' && !ALLOWED_VIDEO_TYPES.has(mime)) {
      throw new BadRequestException('Video clip must be MP4, WebM, or MOV');
    }
    return mime;
  }

  async uploadStoryMedia(
    file: Express.Multer.File,
    userId: string,
    kind: StoryMediaKind,
  ): Promise<string> {
    const mime = this.validateMime(file, kind);
    const ext = (file.originalname?.split('.').pop() || mime.split('/')[1] || 'bin').replace(/[^a-zA-Z0-9]/g, '');
    const objectPath = `stories/${userId}/${kind}-${randomUUID()}.${ext}`;

    if (this.isSupabaseConfigured()) {
      const uploadUrl = `${this.supabaseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}/${objectPath}`;
      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.supabaseServiceKey}`,
          apikey: this.supabaseServiceKey,
          'Content-Type': mime,
          'x-upsert': 'true',
        },
        body: new Uint8Array(file.buffer),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.logger.error(`Supabase upload failed (${response.status}): ${errText}`);
        throw new ServiceUnavailableException('Failed to upload media to Supabase Storage');
      }

      return `${this.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(this.bucket)}/${objectPath}`;
    }

    if (this.cloudinaryConfigured) {
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type: 'auto',
            folder: `africa-by-road/stories/${userId}`,
            public_id: `${kind}-${randomUUID()}`,
            use_filename: false,
          },
          (error, uploadResult) => {
            if (error || !uploadResult) reject(error || new Error('Upload failed'));
            else resolve(uploadResult);
          },
        );
        stream.end(file.buffer);
      });
      return result.secure_url;
    }

    throw new ServiceUnavailableException(
      'Media storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.',
    );
  }
}
